import { IDBFactory } from 'fake-indexeddb';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppState } from '../../types/reports';
import { createDocumentByType, createInitialAppState } from '../documentFactory';
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_ZIP_ENTRIES,
  MAX_ZIP_ENTRY_BYTES,
  MAX_ZIP_TOTAL_BYTES,
  evaluateZipBackupExport,
  validateImportFileMetadata,
} from '../importLimits';
import {
  getBackupReminderMeta,
  loadAppState,
  readIndexedDbStateOnly,
  resetStorageRuntimeForTests,
  saveAppStateImmediate,
  validateAndParseImportedJson,
} from '../storage';
import {
  FULL_BACKUP_ZIP_ENTRY,
  buildBackupZipBytes,
  buildBackupZipWithStats,
  exportStateAsZip,
  exportStateAsZipWithSummary,
  extractBackupJsonFromZip,
  readValidatedBackupFileForImport,
} from '../zipBackup';

function createRichTestState(): AppState {
  const base = createInitialAppState();
  const extraDoc = createDocumentByType('karta_informacyjna', base.profile);
  extraDoc.title = 'Karta informacyjna · Informatyka';
  return {
    ...base,
    profile: {
      ...base.profile,
      fullName: 'Anna Kowalska',
      schoolName: 'SP nr 5 w Łodzi',
    },
    documents: [...base.documents, extraDoc],
    customWnioski: [
      {
        id: 'wniosek-1',
        categoryId: 'wlasne',
        text: 'Kontynuować ćwiczenia rachunkowe.',
        createdAt: '2026-11-26T10:00:00.000Z',
      },
    ],
    customTemplates: [
      {
        id: 'tpl-1',
        title: 'Mój szablon',
        category: 'ogolne',
        content: 'Przykładowa treść szablonu.',
        createdAt: '2026-11-26T10:00:00.000Z',
      },
    ],
    supervisionClassNotes: {
      '2026/2027::I::4A': 'Uwagi klasy 4A',
    },
  };
}

function readU16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) |
      ((bytes[offset + 1] ?? 0) << 8) |
      ((bytes[offset + 2] ?? 0) << 16) |
      ((bytes[offset + 3] ?? 0) << 24)) >>>
    0
  );
}

function writeU16(bytes: Uint8Array, offset: number, val: number): void {
  bytes[offset] = val & 0xff;
  bytes[offset + 1] = (val >>> 8) & 0xff;
}

function writeU32(bytes: Uint8Array, offset: number, val: number): void {
  bytes[offset] = val & 0xff;
  bytes[offset + 1] = (val >>> 8) & 0xff;
  bytes[offset + 2] = (val >>> 16) & 0xff;
  bytes[offset + 3] = (val >>> 24) & 0xff;
}

function buildZipWithDuplicateEntries(entryName: string, content1: string, content2: string): Uint8Array {
  const z1 = zipSync({ [entryName]: strToU8(content1) }, { level: 0 });
  const z2 = zipSync({ [entryName]: strToU8(content2) }, { level: 0 });

  const eocd1 = z1.length - 22;
  const cdOff1 = readU32(z1, eocd1 + 16);
  const cdSize1 = readU32(z1, eocd1 + 12);

  const eocd2 = z2.length - 22;
  const cdOff2 = readU32(z2, eocd2 + 16);
  const cdSize2 = readU32(z2, eocd2 + 12);

  const local1 = z1.subarray(0, cdOff1);
  const local2 = z2.subarray(0, cdOff2);
  const cd1 = z1.subarray(cdOff1, cdOff1 + cdSize1);
  const cd2 = z2.slice(cdOff2, cdOff2 + cdSize2);
  // Adjust local header offset for second entry in CD
  writeU32(cd2, 42, local1.length);

  const combinedCdOffset = local1.length + local2.length;
  const combinedCdSize = cd1.length + cd2.length;
  const eocd = z1.slice(eocd1, z1.length);
  writeU16(eocd, 8, 2);
  writeU16(eocd, 10, 2);
  writeU32(eocd, 12, combinedCdSize);
  writeU32(eocd, 16, combinedCdOffset);

  const out = new Uint8Array(combinedCdOffset + combinedCdSize + 22);
  let pos = 0;
  for (const part of [local1, local2, cd1, cd2, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

describe('ZIP backup export & secure restore', () => {
  beforeEach(() => {
    resetStorageRuntimeForTests();
    Object.defineProperty(globalThis, 'indexedDB', {
      value: new IDBFactory(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    resetStorageRuntimeForTests();
    vi.restoreAllMocks();
  });

  it('pakuje pełną kopię, profil, wszystkie dokumenty oraz bazy danych do jednego archiwum .zip', () => {
    const state = createRichTestState();
    const zipBytes = buildBackupZipBytes(state);
    const unzipped = unzipSync(zipBytes);
    const entryNames = Object.keys(unzipped);

    expect(entryNames).toContain(FULL_BACKUP_ZIP_ENTRY);
    expect(entryNames).toContain('profil-nauczyciela.json');
    expect(entryNames).toContain('bazy-danych/wlasne-wnioski.json');
    expect(entryNames).toContain('bazy-danych/szablony-wlasne.json');
    expect(entryNames).toContain('bazy-danych/paczki-nadzoru.json');
    expect(entryNames).toContain('bazy-danych/notatki-klasowe-nadzoru.json');
    expect(entryNames).toContain('README-archiwum.txt');

    const docEntries = entryNames.filter((name) => name.startsWith('dokumenty/') && name.endsWith('.json'));
    expect(docEntries).toHaveLength(state.documents.length);

    const parsedWnioski = JSON.parse(strFromU8(unzipped['bazy-danych/wlasne-wnioski.json']!));
    expect(parsedWnioski).toHaveLength(1);
    expect(parsedWnioski[0].text).toBe('Kontynuować ćwiczenia rachunkowe.');
  });

  it('odtwarza pełny stan aplikacji z wygenerowanego archiwum .zip i zapisuje do IndexedDB', async () => {
    await loadAppState();
    const state = createRichTestState();
    state.documents[1]!.isLocked = true;
    const zipBytes = buildBackupZipBytes(state);
    const buffer = zipBytes.slice().buffer;

    const extracted = await extractBackupJsonFromZip(buffer);
    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;

    const validated = validateAndParseImportedJson(extracted.jsonText);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const saved = await saveAppStateImmediate(validated.state, {
      replaceAll: true,
      forceOverwriteRevision: true,
    });
    expect(saved.ok).toBe(true);

    const persisted = await readIndexedDbStateOnly();
    expect(persisted.state?.profile.fullName).toBe('Anna Kowalska');
    expect(persisted.state?.documents).toHaveLength(2);
    expect(persisted.state?.documents[0]?.isLocked).toBe(false);
    expect(persisted.state?.documents[1]?.isLocked).toBe(true);
    expect(persisted.state?.customWnioski).toHaveLength(1);
    expect(persisted.state?.customTemplates).toHaveLength(1);
    expect(persisted.state?.supervisionClassNotes['2026/2027::I::4A']).toBe('Uwagi klasy 4A');
  });

  it('odrzuca pusty plik ZIP, ucięty ZIP oraz archiwum ZIP bez pełnego pliku kopii bez zmian w IndexedDB', async () => {
    const { state: initial } = await loadAppState();
    await saveAppStateImmediate({
      ...initial,
      profile: { ...initial.profile, fullName: 'Stan Nienaruszony' },
    });

    const emptyBuf = new ArrayBuffer(0);
    const resEmpty = await extractBackupJsonFromZip(emptyBuf);
    expect(resEmpty.ok).toBe(false);

    const zeroEntryZip = zipSync({});
    const resZeroEntries = await extractBackupJsonFromZip(zeroEntryZip.slice().buffer);
    expect(resZeroEntries.ok).toBe(false);

    const emptyZip = zipSync({ 'inny.txt': strToU8('hello') });
    const resMissing = await extractBackupJsonFromZip(emptyZip.slice().buffer);
    expect(resMissing.ok).toBe(false);

    const validZip = buildBackupZipBytes(createRichTestState());
    const truncated = validZip.slice(0, Math.floor(validZip.length / 2));
    const resTruncated = await extractBackupJsonFromZip(truncated.buffer);
    expect(resTruncated.ok).toBe(false);

    const brokenBytes = new Uint8Array([1, 2, 3, 4, 5]);
    const resCorrupt = await extractBackupJsonFromZip(brokenBytes.buffer);
    expect(resCorrupt.ok).toBe(false);

    const inDb = await readIndexedDbStateOnly();
    expect(inDb.state?.profile.fullName).toBe('Stan Nienaruszony');
  });

  it('odrzuca plik przekraczający limit rozmiaru przed wywołaniem arrayBuffer() i text()', async () => {
    const arrayBufferSpy = vi.fn(async () => new ArrayBuffer(0));
    const textSpy = vi.fn(async () => '');

    const oversizedZipFile = {
      name: 'gigant-kopia.zip',
      size: MAX_IMPORT_FILE_BYTES + 1,
      arrayBuffer: arrayBufferSpy,
      text: textSpy,
    };
    const resZip = await readValidatedBackupFileForImport(oversizedZipFile);
    expect(resZip.ok).toBe(false);
    if (!resZip.ok) {
      expect(resZip.error).toContain('25 MiB');
      expect(resZip.error).toContain('roku szkolnego');
    }
    expect(arrayBufferSpy).not.toHaveBeenCalled();
    expect(textSpy).not.toHaveBeenCalled();

    const oversizedJsonFile = {
      name: 'gigant-kopia.json',
      size: MAX_IMPORT_FILE_BYTES + 1024,
      arrayBuffer: arrayBufferSpy,
      text: textSpy,
    };
    const resJson = await readValidatedBackupFileForImport(oversizedJsonFile);
    expect(resJson.ok).toBe(false);
    expect(arrayBufferSpy).not.toHaveBeenCalled();
    expect(textSpy).not.toHaveBeenCalled();

    const emptyFile = {
      name: 'pusty.json',
      size: 0,
      arrayBuffer: arrayBufferSpy,
      text: textSpy,
    };
    const resEmpty = await readValidatedBackupFileForImport(emptyFile);
    expect(resEmpty.ok).toBe(false);
    expect(arrayBufferSpy).not.toHaveBeenCalled();
    expect(textSpy).not.toHaveBeenCalled();

    const precheckTooBig = validateImportFileMetadata(
      { name: 'nadzor.json', size: MAX_IMPORT_FILE_BYTES + 1 },
      { allowZip: false }
    );
    expect(precheckTooBig.ok).toBe(false);
  });

  it('odrzuca archiwum ZIP z nadmierną liczbą wpisów', async () => {
    const { state: initial } = await loadAppState();
    await saveAppStateImmediate({
      ...initial,
      profile: { ...initial.profile, fullName: 'Bezpieczna Sesja' },
    });

    const tooMany: Record<string, Uint8Array> = {
      [FULL_BACKUP_ZIP_ENTRY]: strToU8('{}'),
    };
    for (let i = 0; i <= MAX_ZIP_ENTRIES; i += 1) {
      tooMany[`d/${i}.txt`] = new Uint8Array([65]);
    }
    const zipBytes = zipSync(tooMany, { level: 0 });
    const res = await extractBackupJsonFromZip(zipBytes.slice().buffer);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain(String(MAX_ZIP_ENTRIES));
    }

    const inDb = await readIndexedDbStateOnly();
    expect(inDb.state?.profile.fullName).toBe('Bezpieczna Sesja');
  });

  it('przerywa dekompresję ZIP bomby (zarówno przy deklarowanym, jak i sfałszowanym nagłówku CD) bez przekroczenia budżetu pamięci', async () => {
    const { state: initial } = await loadAppState();
    await saveAppStateImmediate({
      ...initial,
      profile: { ...initial.profile, fullName: 'Przed Bombą ZIP' },
    });

    // 4 MiB zer skompresuje się do kilku KiB -> współczynnik >> 200:1
    const fourMiBZeroes = new Uint8Array(4 * 1024 * 1024);
    const bombZip = zipSync({ [FULL_BACKUP_ZIP_ENTRY]: fourMiBZeroes }, { level: 9 });
    expect(bombZip.byteLength).toBeLessThan(32 * 1024);

    // 1) Kontrola na etapie katalogu centralnego
    const resCd = await extractBackupJsonFromZip(bombZip.slice().buffer);
    expect(resCd.ok).toBe(false);

    // 2) Sfałszowane nagłówki CD (udaje mały plik 500 B i wielki compSize), aby wymusić wykrycie w trakcie strumieniowania DEFLATE
    const spoofedBomb = bombZip.slice();
    const eocdOffset = spoofedBomb.length - 22;
    const cdOffset = readU32(spoofedBomb, eocdOffset + 16);
    writeU32(spoofedBomb, cdOffset + 20, 999_999_999);
    writeU32(spoofedBomb, cdOffset + 24, 500);

    const resStream = await extractBackupJsonFromZip(spoofedBomb.buffer);
    expect(resStream.ok).toBe(false);

    const inDb = await readIndexedDbStateOnly();
    expect(inDb.state?.profile.fullName).toBe('Przed Bombą ZIP');
  });

  it('odrzuca archiwum ZIP z pojedynczym wpisem przekraczającym limit rozmiaru po dekompresji', async () => {
    const validZip = zipSync({ [FULL_BACKUP_ZIP_ENTRY]: strToU8('{"a":1}') }, { level: 0 });
    const patched = validZip.slice();
    const eocdOffset = patched.length - 22;
    const cdOffset = readU32(patched, eocdOffset + 16);
    // Zadeklaruj w katalogu centralnym rozmiar wpisu > 25 MiB (np. 26 MiB)
    writeU32(patched, cdOffset + 24, 26 * 1024 * 1024);

    const res = await extractBackupJsonFromZip(patched.buffer);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('25 MiB');
    }
  });

  it('odrzuca archiwum ZIP zawierające zduplikowane nazwy wpisów oraz niebezpieczne ścieżki', async () => {
    const dupZip = buildZipWithDuplicateEntries(
      FULL_BACKUP_ZIP_ENTRY,
      '{"app":"E-Sprawozdania","first":true}',
      '{"app":"E-Sprawozdania","second":true}'
    );
    const resDup = await extractBackupJsonFromZip(dupZip.buffer as ArrayBuffer);
    expect(resDup.ok).toBe(false);
    if (!resDup.ok) {
      expect(resDup.error).toContain('zduplikowaną nazwę');
    }

    const traversalZip = zipSync({
      '../pelna-kopia-esprawozdania.json': strToU8('{}'),
    });
    const resTraversal = await extractBackupJsonFromZip(traversalZip.slice().buffer);
    expect(resTraversal.ok).toBe(false);
  });

  it('exportStateAsZip pobiera plik .zip i aktualizuje znacznik czasu ostatniej kopii zapasowej', () => {
    const state = createRichTestState();
    const origDoc = globalThis.document;
    const origUrl = globalThis.URL;

    let downloadedName = '';
    let downloadedType = '';
    Object.defineProperty(globalThis, 'document', {
      value: {
        createElement: () => {
          const anchor = {
            href: '',
            download: '',
            style: {},
            click: () => {
              downloadedName = anchor.download;
            },
            remove: () => {},
          };
          return anchor;
        },
        body: { appendChild: () => {} },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'URL', {
      value: {
        createObjectURL: (blob: Blob) => {
          downloadedType = blob.type;
          return 'blob:zip-test';
        },
        revokeObjectURL: () => {},
      },
      configurable: true,
      writable: true,
    });

    try {
      const ok = exportStateAsZip(state);
      expect(ok).toBe(true);
      expect(downloadedName).toMatch(/^sprawozdania-archiwum-\d{4}-\d{2}-\d{2}\.zip$/);
      expect(downloadedType).toBe('application/zip');
      expect(getBackupReminderMeta().lastBackupExportAt).not.toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'document', {
        value: origDoc,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'URL', {
        value: origUrl,
        configurable: true,
        writable: true,
      });
    }
  });

  it('odrzuca archiwum ZIP z nieobsługiwaną metodą kompresji z komunikatem kierującym do kopii z aplikacji lub pliku .json', async () => {
    const validZip = zipSync({ [FULL_BACKUP_ZIP_ENTRY]: strToU8('{"a":1}') }, { level: 0 });
    const patched = validZip.slice();
    const eocdOffset = patched.length - 22;
    const cdOffset = readU32(patched, eocdOffset + 16);
    // Ustaw metodę kompresji na nieobsługiwaną (9 = Deflate64) w katalogu centralnym
    writeU16(patched, cdOffset + 10, 9);

    const res = await extractBackupJsonFromZip(patched.buffer);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('Użyj archiwum pobranego z aplikacji lub wskaż rozpakowany plik .json.');
    }
  });

  it('buduje i odtwarza archiwum .zip zawężone do wybranego roku szkolnego', async () => {
    const state = createRichTestState();
    state.documents[0]!.schoolYear = '2025/2026';
    state.documents[1]!.schoolYear = '2026/2027';

    const scopedZip = buildBackupZipWithStats(state, {
      schoolYear: '2026/2027',
      includeRelatedBases: false,
    });
    expect(scopedZip.filename).toContain('2026-2027');
    expect(scopedZip.evaluation.overLimit).toBe(false);

    const extracted = await extractBackupJsonFromZip(scopedZip.bytes.slice().buffer);
    expect(extracted.ok).toBe(true);
    if (!extracted.ok) return;

    const validated = validateAndParseImportedJson(extracted.jsonText);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    expect(validated.state.documents).toHaveLength(1);
    expect(validated.state.documents[0]?.schoolYear).toBe('2026/2027');
    expect(validated.state.customWnioski).toEqual([]);
  });

  it('rozpakowuje strumieniowo duży (~20 MiB) wpis JSON w archiwum ZIP bez przekroczenia limitu czasu', async () => {
    const targetPayload = `${'{"payload":"'}${'x'.repeat(20 * 1024 * 1024)}${'"}'}`;
    const storedZip = zipSync({ [FULL_BACKUP_ZIP_ENTRY]: strToU8(targetPayload) }, { level: 0 });

    const start = performance.now();
    const res = await extractBackupJsonFromZip(storedZip.slice().buffer);
    const elapsedMs = performance.now() - start;

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.jsonText.length).toBe(targetPayload.length);
    }
    expect(elapsedMs).toBeLessThan(10_000);
  });

  it('F-03: częściowy eksport .zip (zawężony do roku) zapisuje lastPartialBackupExportAt bez wyciszania przypomnienia o pełnej kopii', () => {
    const state = createRichTestState();
    const origDoc = globalThis.document;
    const origUrl = globalThis.URL;

    Object.defineProperty(globalThis, 'document', {
      value: {
        createElement: () => ({
          href: '',
          download: '',
          style: {},
          click: () => {},
          remove: () => {},
        }),
        body: { appendChild: () => {} },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'URL', {
      value: {
        createObjectURL: () => 'blob:partial-zip',
        revokeObjectURL: () => {},
      },
      configurable: true,
      writable: true,
    });

    try {
      const summary = exportStateAsZipWithSummary(state, {
        schoolYear: '2026/2027',
        includeRelatedBases: false,
      });
      expect(summary.ok).toBe(true);
      expect(summary.isFullBackup).toBe(false);

      const meta = getBackupReminderMeta();
      expect(meta.lastBackupExportAt).toBeNull();
      expect(meta.lastPartialBackupExportAt).not.toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'document', {
        value: origDoc,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'URL', {
        value: origUrl,
        configurable: true,
        writable: true,
      });
    }
  });

  it('A-01 (eksport -> import): wysoce kompresowalny stan > 25 MiB po rozpakowaniu daje overLimit === true i zostaje odrzucony przy imporcie', async () => {
    const base = createRichTestState();
    const repeatingChunk = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(200_000); // ~11,4 MiB każdy dokument
    const bigDocs = [0, 1, 2].map((idx) => {
      const doc = createDocumentByType('karta_informacyjna', base.profile);
      doc.title = `Duża karta ${idx + 1}`;
      if (doc.type === 'karta_informacyjna') {
        doc.studentAchievements = repeatingChunk;
      }
      return doc;
    });

    const largeState: AppState = {
      ...base,
      documents: bigDocs,
      activeDocumentId: bigDocs[0]!.id,
    };

    const stats = buildBackupZipWithStats(largeState);
    expect(stats.bytes.byteLength).toBeLessThan(1024 * 1024);
    expect(stats.fullEntryBytes).toBeGreaterThan(MAX_ZIP_ENTRY_BYTES);
    expect(stats.evaluation.overLimit).toBe(true);

    const extracted = await extractBackupJsonFromZip(stats.bytes.slice().buffer);
    expect(extracted.ok).toBe(false);
  }, 15_000);

  it('A-01: mały stan daje overLimit === false, nearLimit === false i odtwarza tożsamy jsonText', async () => {
    const state = createRichTestState();
    const stats = buildBackupZipWithStats(state);

    expect(stats.evaluation.overLimit).toBe(false);
    expect(stats.evaluation.nearLimit).toBe(false);
    expect(stats.fullEntryBytes).toBeGreaterThan(0);
    expect(stats.totalUncompressedBytes).toBeGreaterThanOrEqual(stats.fullEntryBytes);

    const unzipped = unzipSync(stats.bytes);
    const expectedJsonText = strFromU8(unzipped[FULL_BACKUP_ZIP_ENTRY]!);

    const extracted = await extractBackupJsonFromZip(stats.bytes.slice().buffer);
    expect(extracted.ok).toBe(true);
    if (extracted.ok) {
      expect(extracted.jsonText).toBe(expectedJsonText);
    }
  });

  it('A-01: evaluateZipBackupExport poprawnie wylicza progi 25 MiB (wpis), 60 MiB (suma) i 80% nearLimit', () => {
    const mib = 1024 * 1024;
    expect(evaluateZipBackupExport(10 * mib, 20 * mib)).toMatchObject({
      overLimit: false,
      nearLimit: false,
    });

    // Próg 80% dla pojedynczego wpisu (20 MiB z 25 MiB)
    expect(evaluateZipBackupExport(20 * mib, 25 * mib)).toMatchObject({
      overLimit: false,
      nearLimit: true,
      limitBytes: MAX_ZIP_ENTRY_BYTES,
    });

    // Próg 80% dla sumy rozpakowanych wpisów (48 MiB z 60 MiB)
    expect(evaluateZipBackupExport(15 * mib, 48 * mib)).toMatchObject({
      overLimit: false,
      nearLimit: true,
      limitBytes: MAX_ZIP_TOTAL_BYTES,
    });

    // Tuż poniżej i powyżej limitu pojedynczego wpisu (25 MiB)
    expect(evaluateZipBackupExport(MAX_ZIP_ENTRY_BYTES, MAX_ZIP_ENTRY_BYTES + 1000).overLimit).toBe(
      false
    );
    expect(evaluateZipBackupExport(MAX_ZIP_ENTRY_BYTES + 1, MAX_ZIP_ENTRY_BYTES + 1).overLimit).toBe(
      true
    );

    // Tuż poniżej i powyżej limitu sumy wpisów (60 MiB)
    expect(evaluateZipBackupExport(10 * mib, MAX_ZIP_TOTAL_BYTES).overLimit).toBe(false);
    expect(evaluateZipBackupExport(10 * mib, MAX_ZIP_TOTAL_BYTES + 1)).toMatchObject({
      overLimit: true,
      nearLimit: false,
      limitBytes: MAX_ZIP_TOTAL_BYTES,
    });
  });

  describe('ZIP64 regression & security checks', () => {
    function writeU64(bytes: Uint8Array, offset: number, val: number): void {
      const low = val >>> 0;
      const high = Math.floor(val / 4294967296) >>> 0;
      writeU32(bytes, offset, low);
      writeU32(bytes, offset + 4, high);
    }

    function buildSyntheticZip64Archive(payloadJson: string): Uint8Array {
      const base = zipSync({ [FULL_BACKUP_ZIP_ENTRY]: strToU8(payloadJson) }, { level: 6 });
      const baseEocd = base.length - 22;
      const baseCdOffset = readU32(base, baseEocd + 16);
      const baseCdSize = readU32(base, baseEocd + 12);

      // Rozszerzamy istniejący LFH o blok extra 0x0001 (16 bajtów: uncompSize + compSize)
      const baseLfhFnLen = readU16(base, 26);
      const baseLfhExLen = readU16(base, 28);
      const baseCompSize = readU32(base, 18);
      const baseUncompSize = readU32(base, 22);
      const baseDataStart = 30 + baseLfhFnLen + baseLfhExLen;
      const compData = base.subarray(baseDataStart, baseCdOffset);

      const lfhZip64BlockLen = 20; // 4B header + 16B (uncompSize + compSize)
      const newLfh = new Uint8Array(baseDataStart + lfhZip64BlockLen);
      newLfh.set(base.subarray(0, baseDataStart), 0);
      writeU16(newLfh, 4, 45); // version needed: 4.5 (ZIP64)
      writeU32(newLfh, 18, 0xffffffff);
      writeU32(newLfh, 22, 0xffffffff);
      writeU16(newLfh, 28, baseLfhExLen + lfhZip64BlockLen);
      writeU16(newLfh, baseDataStart, 0x0001);
      writeU16(newLfh, baseDataStart + 2, 16);
      writeU64(newLfh, baseDataStart + 4, baseUncompSize);
      writeU64(newLfh, baseDataStart + 12, baseCompSize);

      // Rozszerzamy wpis CD o blok extra 0x0001 (24 bajty: uncompSize + compSize + localOffset)
      const baseCd = base.subarray(baseCdOffset, baseCdOffset + baseCdSize);
      const baseCdFnLen = readU16(baseCd, 28);
      const baseCdExLen = readU16(baseCd, 30);
      const baseCdCmtLen = readU16(baseCd, 32);
      const cdZip64BlockLen = 28; // 4B header + 24B
      const newCd = new Uint8Array(baseCd.length + cdZip64BlockLen);
      const cdExtraEnd = 46 + baseCdFnLen + baseCdExLen;
      newCd.set(baseCd.subarray(0, cdExtraEnd), 0);
      newCd.set(baseCd.subarray(cdExtraEnd, cdExtraEnd + baseCdCmtLen), cdExtraEnd + cdZip64BlockLen);
      writeU16(newCd, 6, 45); // version needed: 4.5 (ZIP64)
      writeU32(newCd, 20, 0xffffffff);
      writeU32(newCd, 24, 0xffffffff);
      writeU16(newCd, 30, baseCdExLen + cdZip64BlockLen);
      writeU32(newCd, 42, 0xffffffff);
      writeU16(newCd, cdExtraEnd, 0x0001);
      writeU16(newCd, cdExtraEnd + 2, 24);
      writeU64(newCd, cdExtraEnd + 4, baseUncompSize);
      writeU64(newCd, cdExtraEnd + 12, baseCompSize);
      writeU64(newCd, cdExtraEnd + 20, 0);

      const newCdOffset = newLfh.length + compData.length;
      const zip64EocdOffset = newCdOffset + newCd.length;

      // ZIP64 End of Central Directory Record (56 bajtów)
      const zip64Eocd = new Uint8Array(56);
      writeU32(zip64Eocd, 0, 0x06064b50);
      writeU64(zip64Eocd, 4, 44);
      writeU16(zip64Eocd, 12, 45);
      writeU16(zip64Eocd, 14, 45);
      writeU32(zip64Eocd, 16, 0);
      writeU32(zip64Eocd, 20, 0);
      writeU64(zip64Eocd, 24, 1);
      writeU64(zip64Eocd, 32, 1);
      writeU64(zip64Eocd, 40, newCd.length);
      writeU64(zip64Eocd, 48, newCdOffset);

      // ZIP64 End of Central Directory Locator (20 bajtów)
      const zip64Locator = new Uint8Array(20);
      writeU32(zip64Locator, 0, 0x07064b50);
      writeU32(zip64Locator, 4, 0);
      writeU64(zip64Locator, 8, zip64EocdOffset);
      writeU32(zip64Locator, 16, 1);

      // Klasyczny EOCD ze znacznikami ZIP64
      const eocd = new Uint8Array(22);
      writeU32(eocd, 0, 0x06054b50);
      writeU16(eocd, 4, 0);
      writeU16(eocd, 6, 0);
      writeU16(eocd, 8, 0xffff);
      writeU16(eocd, 10, 0xffff);
      writeU32(eocd, 12, 0xffffffff);
      writeU32(eocd, 16, 0xffffffff);
      writeU16(eocd, 20, 0);

      const totalSize =
        newLfh.length + compData.length + newCd.length + zip64Eocd.length + zip64Locator.length + eocd.length;
      const out = new Uint8Array(totalSize);
      let cursor = 0;
      for (const part of [newLfh, compData, newCd, zip64Eocd, zip64Locator, eocd]) {
        out.set(part, cursor);
        cursor += part.length;
      }
      return out;
    }

    it('rozpakowuje poprawne archiwum ZIP64 mieszczące się w limitach bezpieczeństwa', async () => {
      const payload = JSON.stringify({
        app: 'E-Sprawozdania',
        kind: 'full_backup',
        ...createRichTestState(),
      });
      const zip64Bytes = buildSyntheticZip64Archive(payload);

      const res = await extractBackupJsonFromZip(zip64Bytes.slice().buffer);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.jsonText).toBe(payload);
      }
    });

    it('odrzuca archiwum ZIP64 z deklarowaną liczbą wpisów przekraczającą MAX_ZIP_ENTRIES bez zawieszania', async () => {
      const zip64Bytes = buildSyntheticZip64Archive('{"app":"E-Sprawozdania"}');
      const eocdPos = zip64Bytes.length - 22;
      const zip64EocdOffset = readU32(zip64Bytes, eocdPos - 12);

      // Zadeklaruj w rekordzie ZIP64 liczbę wpisów > MAX_ZIP_ENTRIES
      writeU64(zip64Bytes, zip64EocdOffset + 24, MAX_ZIP_ENTRIES + 1);
      writeU64(zip64Bytes, zip64EocdOffset + 32, MAX_ZIP_ENTRIES + 1);

      const start = performance.now();
      const res = await extractBackupJsonFromZip(zip64Bytes.slice().buffer);
      const elapsedMs = performance.now() - start;

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toContain(String(MAX_ZIP_ENTRIES));
      }
      expect(elapsedMs).toBeLessThan(1000);
    });

    it('odrzuca archiwa z niespójnymi lub nieprawidłowymi polami ZIP64 z kontrolowanym błędem', async () => {
      const { state: initial } = await loadAppState();
      await saveAppStateImmediate({
        ...initial,
        profile: { ...initial.profile, fullName: 'Bezpieczny Stan ZIP64' },
      });

      const baseZip64 = buildSyntheticZip64Archive('{"app":"E-Sprawozdania"}');
      const eocdPos = baseZip64.length - 22;
      const zip64EocdOffset = readU32(baseZip64, eocdPos - 12);

      // 1) Znacznik 0xffff w EOCD przy uszkodzonej sygnaturze lokalizatora ZIP64
      const missingLocator = baseZip64.slice();
      writeU32(missingLocator, eocdPos - 20, 0x00000000);
      const resMissingLocator = await extractBackupJsonFromZip(missingLocator.buffer);
      expect(resMissingLocator.ok).toBe(false);

      // 2) Lokalizator ZIP64 wskazujący poza dopuszczalny obszar (nachodzi na lokalizator)
      const badLocatorOffset = baseZip64.slice();
      writeU64(badLocatorOffset, eocdPos - 12, eocdPos - 40);
      const resBadOffset = await extractBackupJsonFromZip(badLocatorOffset.buffer);
      expect(resBadOffset.ok).toBe(false);

      // 3) Sprzeczność między EOCD a rekordem ZIP64 (EOCD podaje 1 wpis, ZIP64 podaje 2 wpisy)
      const mismatchedCounts = baseZip64.slice();
      writeU16(mismatchedCounts, eocdPos + 8, 1);
      writeU16(mismatchedCounts, eocdPos + 10, 1);
      writeU64(mismatchedCounts, zip64EocdOffset + 24, 2);
      writeU64(mismatchedCounts, zip64EocdOffset + 32, 2);
      const resMismatch = await extractBackupJsonFromZip(mismatchedCounts.buffer);
      expect(resMismatch.ok).toBe(false);

      // 4) Wieloczęściowe archiwum ZIP64 (totalDisks = 2 w lokalizatorze)
      const multiDisk = baseZip64.slice();
      writeU32(multiDisk, eocdPos - 4, 2);
      const resMultiDisk = await extractBackupJsonFromZip(multiDisk.buffer);
      expect(resMultiDisk.ok).toBe(false);

      // 5) Ucięty / uszkodzony blok extra 0x0001 w katalogu centralnym
      const cdOffset = readU32(baseZip64, zip64EocdOffset + 48);
      const cdFnLen = readU16(baseZip64, cdOffset + 28);
      const cdExLen = readU16(baseZip64, cdOffset + 30);
      const truncatedExtra = baseZip64.slice();
      const extraBlockHeaderOffset = cdOffset + 46 + cdFnLen + (cdExLen - 28);
      // Ustaw długość danych podpola 0x0001 na 8 zamiast wymaganych 24 bajtów
      writeU16(truncatedExtra, extraBlockHeaderOffset + 2, 8);
      const resTruncExtra = await extractBackupJsonFromZip(truncatedExtra.buffer);
      expect(resTruncExtra.ok).toBe(false);

      const inDb = await readIndexedDbStateOnly();
      expect(inDb.state?.profile.fullName).toBe('Bezpieczny Stan ZIP64');
    });

    it('natychmiast przerywa próby wymuszenia nadmiernej pracy parsera lub gigantycznej alokacji ZIP64', async () => {
      const baseZip64 = buildSyntheticZip64Archive('{"app":"E-Sprawozdania"}');
      const eocdPos = baseZip64.length - 22;
      const zip64EocdOffset = readU32(baseZip64, eocdPos - 12);
      const cdOffset = readU32(baseZip64, zip64EocdOffset + 48);
      const cdFnLen = readU16(baseZip64, cdOffset + 28);
      const cdExLen = readU16(baseZip64, cdOffset + 30);
      const cdExtraDataOffset = cdOffset + 46 + cdFnLen + (cdExLen - 28) + 4;

      // 1) Próba zadeklarowania ogromnej liczby wpisów (1 mld) w nagłówku ZIP64
      const billionEntries = baseZip64.slice();
      writeU64(billionEntries, zip64EocdOffset + 24, 1_000_000_000);
      writeU64(billionEntries, zip64EocdOffset + 32, 1_000_000_000);
      const t1 = performance.now();
      const resEntries = await extractBackupJsonFromZip(billionEntries.buffer);
      expect(resEntries.ok).toBe(false);
      expect(performance.now() - t1).toBeLessThan(500);

      // 2) Próba wymuszenia ogromnej alokacji poprzez 64-bitowy uncompSize (10 GiB oraz > MAX_SAFE_INTEGER)
      const hugeUncomp = baseZip64.slice();
      writeU64(hugeUncomp, cdExtraDataOffset, 10 * 1024 * 1024 * 1024);
      const t2 = performance.now();
      const resHuge = await extractBackupJsonFromZip(hugeUncomp.buffer);
      expect(resHuge.ok).toBe(false);
      expect(performance.now() - t2).toBeLessThan(500);

      const unsafeIntUncomp = baseZip64.slice();
      writeU32(unsafeIntUncomp, cdExtraDataOffset, 0xffffffff);
      writeU32(unsafeIntUncomp, cdExtraDataOffset + 4, 0x7fffffff);
      const t3 = performance.now();
      const resUnsafe = await extractBackupJsonFromZip(unsafeIntUncomp.buffer);
      expect(resUnsafe.ok).toBe(false);
      expect(performance.now() - t3).toBeLessThan(500);

      // 3) Próba zadeklarowania ogromnego cdSize (1 GiB) w rekordzie ZIP64
      const hugeCdSize = baseZip64.slice();
      writeU64(hugeCdSize, zip64EocdOffset + 40, 1024 * 1024 * 1024);
      const t4 = performance.now();
      const resHugeCd = await extractBackupJsonFromZip(hugeCdSize.buffer);
      expect(resHugeCd.ok).toBe(false);
      expect(performance.now() - t4).toBeLessThan(500);

      // 4) Próba wstrzyknięcia podpola extra 0x0001 o rozmiarze 0 w LFH z wyzerowanym/sfałszowanym rozmiarem
      const lfhFnLen = readU16(baseZip64, 26);
      const lfhExLen = readU16(baseZip64, 28);
      const malformedLfhExtra = baseZip64.slice();
      const lfhExtraOffset = 30 + lfhFnLen + (lfhExLen - 20);
      writeU16(malformedLfhExtra, lfhExtraOffset + 2, 0);
      const t5 = performance.now();
      const resLfhZeroExtra = await extractBackupJsonFromZip(malformedLfhExtra.buffer);
      expect(resLfhZeroExtra.ok).toBe(false);
      expect(performance.now() - t5).toBeLessThan(500);
    });
  });
});
