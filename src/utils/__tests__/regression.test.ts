import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TermsOnboardingModal } from '../../components/TermsOnboardingModal';
import {
  RegulaminContent,
  TERMS_EFFECTIVE_DATE,
  WldeLicenseContent,
} from '../../components/legal/LegalDocumentsContent';
import { ClassCollectivePrintSheet } from '../../components/print/ClassCollectivePrintSheet';
import { PrintDocumentRenderer } from '../../components/print/PrintDocumentRenderer';
import { APP_VERSION } from '../../data/changelog';
import { DocumentType } from '../../types/reports';
import {
  sortClassNames,
  sortDocumentsByClass,
} from '../classSorting';
import {
  aggregateIntoCoordinatorDoc,
  aggregateIntoCoordinatorDocWithStats,
  clearDocumentFields,
  cloneDocumentsForNewSchoolYear,
  createDefaultProfile,
  createDocumentByType,
  duplicateDocument,
  findSubjectAssignment,
  getDefaultSchoolYearInfo,
  getSemesterPeriodTexts,
} from '../documentFactory';
import { triggerJsonDownload } from '../download';
import {
  LEGAL_DOCUMENTS_VERSION,
  validateAndParseSupervisionPackageJson,
} from '../storage';
import {
  aggregateClassCollectiveReports,
  applySupervisionDiffDecisions,
  buildClassNotesKey,
  buildSupervisionPackagePayload,
  compareDocumentFields,
  diffSupervisionPackage,
  exportSupervisionPackageAsJson,
  findNameOnlySupervisionMatchIndex,
  inferKartaInformacyjnaSemester,
  mergeSupervisionBatch,
} from '../supervision';
import {
  applyCoordinatorBatchDecisions,
  buildCoordinatorPackagePayload,
  classifyCoordinatorCardBatch,
} from '../coordinatorSync';
import { validateAndParseCoordinatorPackageJson } from '../storage';
import {
  getPersistentStorageStatus,
  requestPersistentStorage,
} from '../persistentStorage';

const ALL_DOC_TYPES: DocumentType[] = [
  'efekty_nauczania',
  'zbiorcze_efekty',
  'karta_informacyjna',
  'podsumowanie_specjalisty',
  'uzasadnienie_nieklasyfikowania',
  'uzasadnienie_ndst',
  'protokol_rady_pedagogicznej',
  'opinia_funkcjonowania_ucznia',
];

describe('Group E: Regresja funkcjonalna, pobieranie i wydruki A4', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('wylicza poprawnie rok szkolny i półrocze na granicach miesięcy', () => {
    const aug31 = getDefaultSchoolYearInfo(new Date(2026, 7, 31)); // sierpień
    expect(aug31.schoolYear).toBe('2025/2026');
    expect(aug31.defaultSemester).toBe('II');

    const sep01 = getDefaultSchoolYearInfo(new Date(2026, 8, 1)); // wrzesień
    expect(sep01.schoolYear).toBe('2026/2027');
    expect(sep01.defaultSemester).toBe('I');

    const jan15 = getDefaultSchoolYearInfo(new Date(2027, 0, 15)); // styczeń
    expect(jan15.schoolYear).toBe('2026/2027');
    expect(jan15.defaultSemester).toBe('I');

    const feb02 = getDefaultSchoolYearInfo(new Date(2027, 1, 2)); // luty
    expect(feb02.schoolYear).toBe('2026/2027');
    expect(feb02.defaultSemester).toBe('II');

    const derived = getSemesterPeriodTexts(' 2027 / 2028 ');
    expect(derived.schoolYear).toBe('2027/2028');
    expect(derived.sem1).toBe('01.09.2027 – 31.01.2028');
    expect(derived.sem2).toBe('01.02.2028 – 30.06.2028');

    const fallback = getSemesterPeriodTexts('', new Date(2026, 8, 1));
    expect(fallback.schoolYear).toBe('2026/2027');
    expect(fallback.sem2).toBe('01.02.2027 – 30.06.2027');
  });

  it('tworzy wszystkie typy dokumentów, dopasowuje program i podręcznik do klasy oraz duplikuje niezależnie', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Katarzyna Zielińska';
    profile.schoolName = 'SP nr 3 w Krakowie';
    profile.classesList = ['4A', '7B'];
    profile.subjectAssignments = [
      {
        id: 'a1',
        subject: 'Matematyka',
        classScope: '4-6',
        programNumber: 'PROG-4-6',
        textbookNumber: '111/2023',
        textbookTitle: 'Matematyka kl. 4-6',
      },
      {
        id: 'a2',
        subject: 'Matematyka',
        classScope: '7B',
        programNumber: 'PROG-7B',
        textbookNumber: '222/2024',
        textbookTitle: 'Matematyka kl. 7B',
      },
    ];

    expect(findSubjectAssignment(profile, 'Matematyka', '5A')?.programNumber).toBe('PROG-4-6');
    expect(findSubjectAssignment(profile, 'Matematyka', '7B')?.programNumber).toBe('PROG-7B');

    const created = ALL_DOC_TYPES.map((type) => createDocumentByType(type, profile));
    expect(created).toHaveLength(8);

    const source = created[0]!;
    source.isLocked = true;
    const copy = duplicateDocument(source);
    expect(copy.id).not.toBe(source.id);
    expect(copy.title).toContain('(kopia)');
    expect(copy.isLocked).toBe(false);
    expect(source.isLocked).toBe(true);
    if (copy.type === 'efekty_nauczania' && source.type === 'efekty_nauczania') {
      copy.className = '8C';
      expect(source.className).toBe('4A');
    }
  });

  it('agreguje karty przedmiotowe do sprawozdania koordynatora i przenosi karty na kolejny rok szkolny', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Tomasz Wójcik';
    profile.schoolYear = '2026/2027';

    const e1 = createDocumentByType('efekty_nauczania', profile);
    e1.isLocked = true;
    if (e1.type === 'efekty_nauczania') {
      e1.className = '5A';
      e1.failingGradesCount = '2';
      e1.excellentGradesCount = '5';
      e1.futureConclusions = 'Więcej ćwiczeń rachunkowych.';
    }
    const coord = createDocumentByType('zbiorcze_efekty', profile);
    if (coord.type === 'zbiorcze_efekty') {
      const aggregated = aggregateIntoCoordinatorDoc([e1, coord], coord);
      expect(aggregated.rows).toHaveLength(1);
      expect(aggregated.rows[0]?.className).toBe('5A');
      expect(aggregated.rows[0]?.failingCount).toBe('2');
      expect(aggregated.futureConclusions).toBe('• Kl. 5A: Więcej ćwiczeń rachunkowych.');
    }

    const rolled = cloneDocumentsForNewSchoolYear(
      [e1],
      {
        targetYear: '2027/2028',
        targetSemester: 'I',
        mode: 'clean_base',
        carryOverConclusions: true,
      },
      profile
    );
    expect(rolled).toHaveLength(1);
    const nextDoc = rolled[0];
    expect(nextDoc?.schoolYear).toBe('2027/2028');
    expect(nextDoc?.isLocked).toBe(false);
    expect(e1.isLocked).toBe(true);
    if (nextDoc?.type === 'efekty_nauczania') {
      expect(nextDoc.failingGradesCount).toBe('0');
      expect(nextDoc.previousConclusionsStatus).toBe('Więcej ćwiczeń rachunkowych.');
      expect(nextDoc.futureConclusions).toBe('');
    }

    const karta = createDocumentByType('karta_informacyjna', profile);
    const rolledKarta = cloneDocumentsForNewSchoolYear(
      [karta],
      {
        targetYear: '2027/2028',
        targetSemester: 'II',
        mode: 'clean_base',
        carryOverConclusions: false,
      },
      profile
    );
    expect(rolledKarta).toHaveLength(1);
    const nextKarta = rolledKarta[0];
    if (nextKarta?.type === 'karta_informacyjna') {
      expect(nextKarta.period).toBe('01.02.2028 – 30.06.2028');
      expect(nextKarta.title).toBe('Karta informacyjna · 01.02.2028 – 30.06.2028');
    }
  });

  it('tworzy paczkę nadzoru, wykrywa różnice wersji i agreguje zbiorcze sprawozdanie klasy', () => {
    const p1 = createDefaultProfile();
    p1.senderId = 'teacher-1';
    p1.fullName = 'Jan Kowalski';
    p1.schoolName = 'SP nr 2';
    p1.homeroomClass = '5A';
    p1.schoolYear = '2026/2027';

    const d1 = createDocumentByType('efekty_nauczania', p1);
    if (d1.type === 'efekty_nauczania') {
      d1.subject = 'Matematyka';
      d1.className = '5A';
      d1.failingGradesCount = '1';
      d1.excellentGradesCount = '4';
    }
    const homeroom = createDocumentByType('karta_informacyjna', p1);
    if (homeroom.type === 'karta_informacyjna') {
      homeroom.homeroomClass = '5A';
      homeroom.studentAchievements = 'Laureat konkursu.';
    }
    const nkl = createDocumentByType('uzasadnienie_nieklasyfikowania', p1);
    if (nkl.type === 'uzasadnienie_nieklasyfikowania') {
      nkl.className = '5A';
      nkl.studentName = 'Uczeń Testowy';
      nkl.subject = 'Matematyka';
      nkl.absencePercent = '58%';
    }

    const payloadV1 = buildSupervisionPackagePayload(p1, [d1, homeroom, nkl], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const parsedV1 = validateAndParseSupervisionPackageJson(JSON.stringify(payloadV1));
    expect(parsedV1.ok).toBe(true);
    if (!parsedV1.ok) return;

    // Druga wersja paczki z poprawioną liczbą ocen celujących
    const d1Updated = { ...d1 };
    if (d1Updated.type === 'efekty_nauczania') {
      d1Updated.excellentGradesCount = '6';
    }
    const payloadV2 = buildSupervisionPackagePayload(p1, [d1Updated, homeroom, nkl], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const parsedV2 = validateAndParseSupervisionPackageJson(JSON.stringify(payloadV2));
    expect(parsedV2.ok).toBe(true);
    if (!parsedV2.ok) return;

    const diff = diffSupervisionPackage(parsedV1.pkg, parsedV2.pkg);
    expect(diff.hasAnyChanges).toBe(true);
    expect(diff.counts.modified).toBe(1);

    const decisions: Record<string, 'incoming' | 'existing'> = {};
    for (const d of diff.documentDiffs) {
      if (d.status !== 'unchanged') decisions[d.key] = 'incoming';
    }
    const mergedPkg = applySupervisionDiffDecisions(diff, decisions);

    const notesKey = buildClassNotesKey('2026/2027', 'all', '5A');
    const collective = aggregateClassCollectiveReports(
      [mergedPkg],
      { [notesKey]: 'Uwagi dyrektora po radzie.' },
      { schoolYear: '2026/2027', semester: 'all' }
    );
    expect(collective).toHaveLength(1);
    const report5A = collective[0]!;
    expect(report5A.className).toBe('5A');
    expect(report5A.totals.totalExcellentGrades).toBe(6);
    expect(report5A.totals.nklCount).toBe(1);
    expect(report5A.homeroomEntries).toHaveLength(1);
    expect(report5A.directorNotes).toBe('Uwagi dyrektora po radzie.');

    // Fallback nazwy szkoły z paczki nauczyciela dla NKL/Karty z pustym polem schoolName
    const pFallback = createDefaultProfile();
    pFallback.senderId = 'teacher-fallback';
    pFallback.fullName = 'Maria Nowak';
    pFallback.schoolName = 'SP nr 7 w Poznaniu';
    pFallback.schoolYear = '2026/2027';

    const nklNoSchool = createDocumentByType('uzasadnienie_nieklasyfikowania', pFallback);
    nklNoSchool.schoolName = '';
    if (nklNoSchool.type === 'uzasadnienie_nieklasyfikowania') {
      nklNoSchool.className = '6B';
      nklNoSchool.studentName = 'Jan B.';
      nklNoSchool.subject = 'Fizyka';
    }
    const pkgFallback = buildSupervisionPackagePayload(pFallback, [nklNoSchool], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const parsedFallback = validateAndParseSupervisionPackageJson(JSON.stringify(pkgFallback));
    expect(parsedFallback.ok).toBe(true);
    if (parsedFallback.ok) {
      const fallbackReports = aggregateClassCollectiveReports([parsedFallback.pkg], {}, {
        schoolYear: '2026/2027',
        semester: 'all',
      });
      expect(fallbackReports).toHaveLength(1);
      expect(fallbackReports[0]?.schoolName).toBe('SP nr 7 w Poznaniu');
    }
  });

  it('opóźnia revokeObjectURL przy bezpiecznym pobieraniu JSON i sprząta element DOM', () => {
    vi.useFakeTimers();

    const origUrl = globalThis.URL;
    const origDocument = globalThis.document;
    const revokeSpy = vi.fn();
    const clickSpy = vi.fn();
    const removeChildSpy = vi.fn();
    const appendSpy = vi.fn();

    Object.defineProperty(globalThis, 'URL', {
      value: {
        createObjectURL: vi.fn(() => 'blob:mock-json'),
        revokeObjectURL: revokeSpy,
      },
      configurable: true,
      writable: true,
    });
    const mockParent = { removeChild: removeChildSpy };
    Object.defineProperty(globalThis, 'document', {
      value: {
        createElement: () => ({
          href: '',
          download: '',
          rel: '',
          style: {},
          parentNode: mockParent,
          click: clickSpy,
          remove: vi.fn(),
        }),
        body: { appendChild: appendSpy },
      },
      configurable: true,
      writable: true,
    });

    const ok = triggerJsonDownload({ hello: 'świat' }, 'test.json');
    expect(ok).toBe(true);
    expect(appendSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(removeChildSpy).toHaveBeenCalledTimes(1);
    // Nie wolno zwalniać URL synchronicznie zaraz po kliknięciu
    expect(revokeSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(10_000);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-json');

    // Eksport paczki nadzoru również zwraca payload przy sukcesie
    const prof = createDefaultProfile();
    const doc = createDocumentByType('efekty_nauczania', prof);
    const exportedPkg = exportSupervisionPackageAsJson(prof, [doc], {
      schoolYearFilter: 'all',
      semesterFilter: 'all',
    });
    expect(exportedPkg).not.toBeNull();

    Object.defineProperty(globalThis, 'URL', {
      value: origUrl,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'document', {
      value: origDocument,
      configurable: true,
      writable: true,
    });
  });

  it('renderuje wydruki A4 wszystkich dokumentów i arkusza zbiorczego z polskimi znakami oraz bezpiecznym escapowaniem HTML', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Zażółć Gęślą Jaźń <script>alert(1)</script>';
    profile.schoolName = 'Szkoła Podstawowa nr 1 w Łodzi';

    for (const type of ALL_DOC_TYPES) {
      const doc = createDocumentByType(type, profile);
      const html = renderToStaticMarkup(
        React.createElement(PrintDocumentRenderer, { doc, isLast: true })
      );
      expect(html).toContain('Szkoła Podstawowa nr 1 w\u00A0Łodzi');
      expect(html).toContain('Zażółć Gęślą Jaźń');
      // Skrypty muszą zostać bezpiecznie wyescapowane przez Reacta
      expect(html).not.toContain('<script>alert(1)</script>');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    }

    const pkg = buildSupervisionPackagePayload(
      profile,
      [createDocumentByType('efekty_nauczania', profile)],
      { schoolYearFilter: 'all', semesterFilter: 'all' }
    );
    const parsedPkg = validateAndParseSupervisionPackageJson(JSON.stringify(pkg));
    expect(parsedPkg.ok).toBe(true);
    if (parsedPkg.ok) {
      const reports = aggregateClassCollectiveReports([parsedPkg.pkg], {}, {
        schoolYear: 'all',
        semester: 'all',
      });
      if (reports[0]) {
        const collectiveHtml = renderToStaticMarkup(
          React.createElement(ClassCollectivePrintSheet, {
            report: reports[0],
            isLast: true,
          })
        );
        expect(collectiveHtml).toContain('ZBIORCZE SPRAWOZDANIE');
        expect(collectiveHtml).toContain('Szkoła Podstawowa nr 1 w\u00A0Łodzi');
        expect(collectiveHtml).not.toContain('<script>alert(1)</script>');
      }
    }
  });

  it('wykrywa kolizję po samym imieniu i nazwisku przy imporcie partii paczek nadzoru oraz respektuje wybór użytkownika', () => {
    const pExisting = createDefaultProfile();
    pExisting.senderId = 'sender-old';
    pExisting.fullName = 'Anna Nowak';
    pExisting.schoolName = 'SP nr 1';
    const dExisting = createDocumentByType('efekty_nauczania', pExisting);
    const rawExisting = buildSupervisionPackagePayload(pExisting, [dExisting], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const parsedExisting = validateAndParseSupervisionPackageJson(JSON.stringify(rawExisting));
    expect(parsedExisting.ok).toBe(true);
    if (!parsedExisting.ok) return;

    const pIncomingSameName = createDefaultProfile();
    pIncomingSameName.senderId = 'sender-new-device';
    pIncomingSameName.fullName = 'Anna Nowak';
    pIncomingSameName.schoolName = 'SP nr 1';
    const dIncoming = createDocumentByType('efekty_nauczania', pIncomingSameName);
    if (dIncoming.type === 'efekty_nauczania') {
      dIncoming.excellentGradesCount = '9';
    }
    const rawIncoming = buildSupervisionPackagePayload(pIncomingSameName, [dIncoming], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const parsedIncoming = validateAndParseSupervisionPackageJson(JSON.stringify(rawIncoming));
    expect(parsedIncoming.ok).toBe(true);
    if (!parsedIncoming.ok) return;

    const matchIdx = findNameOnlySupervisionMatchIndex(
      [parsedExisting.pkg],
      parsedIncoming.pkg
    );
    expect(matchIdx).toBe(0);

    // Wybór 'new_teacher' dodaje jako osobną paczkę z wspólnym batchImportedAt
    const batchTs = '2026-11-27T15:00:00.000Z';
    const resAsNew = mergeSupervisionBatch(
      [parsedExisting.pkg],
      [{ fileName: 'anna.json', ok: true, pkg: parsedIncoming.pkg }],
      { [parsedIncoming.pkg.id]: 'new_teacher' },
      batchTs
    );
    expect(resAsNew.added).toBe(1);
    expect(resAsNew.diffs).toHaveLength(0);
    expect(resAsNew.working).toHaveLength(2);
    expect(resAsNew.working[1]?.importedAt).toBe(batchTs);

    // Wybór 'same_teacher' wykrywa różnice względem istniejącej paczki
    const resAsSame = mergeSupervisionBatch(
      [parsedExisting.pkg],
      [{ fileName: 'anna.json', ok: true, pkg: parsedIncoming.pkg }],
      { [parsedIncoming.pkg.id]: 'same_teacher' },
      batchTs
    );
    expect(resAsSame.added).toBe(0);
    expect(resAsSame.diffs).toHaveLength(1);
  });

  it('scala powtarzające się wpisy z kilku klas punkt po punkcie w pkt 03 i 04 sprawozdania zbiorczego', () => {
    const profile = createDefaultProfile();
    profile.schoolYear = '2026/2027';
    profile.defaultSemester = 'I';

    const c1a = createDocumentByType('efekty_nauczania', profile);
    const c1b = createDocumentByType('efekty_nauczania', profile);
    const c1aDuplicateClass = createDocumentByType('efekty_nauczania', profile);
    const cNoClass = createDocumentByType('efekty_nauczania', profile);

    if (
      c1a.type !== 'efekty_nauczania' ||
      c1b.type !== 'efekty_nauczania' ||
      c1aDuplicateClass.type !== 'efekty_nauczania' ||
      cNoClass.type !== 'efekty_nauczania'
    ) {
      throw new Error('Nieoczekiwany typ dokumentu');
    }

    c1a.className = '1A';
    c1a.competitionsNone = false;
    c1a.competitionsDetails = '• Konkurs  Czytelniczy\n- Kangurek Matematyczny';
    c1a.educationalTrips = 'Wyjście do teatru\nWizyta w muzeum';
    c1a.preventiveProgram = '• Dzień Bezpiecznego Internetu';
    c1a.previousConclusionsStatus = 'Wdrożono głośne czytanie';
    c1a.futureConclusions = '• Utrwalać tabliczkę mnożenia\n• Ćwiczyć czytanie ze zrozumieniem';

    c1b.className = '1B';
    c1b.competitionsNone = false;
    c1b.competitionsDetails = 'konkurs czytelniczy\n* Konkurs plastyczny';
    c1b.educationalTrips = '- wyjście  do teatru';
    c1b.preventiveProgram = '- dzień bezpiecznego internetu\n• Warsztaty o emocjach';
    c1b.previousConclusionsStatus = '• wdrożono głośne  czytanie';
    c1b.futureConclusions = '- Utrwalać tabliczkę  mnożenia\n• Praca nad ortografią';

    c1aDuplicateClass.className = '1a';
    c1aDuplicateClass.competitionsNone = true;
    c1aDuplicateClass.competitionsDetails = 'Ignorowane bo brak';
    c1aDuplicateClass.educationalTrips = 'Wyjście do teatru';
    c1aDuplicateClass.preventiveProgram = '';
    c1aDuplicateClass.previousConclusionsStatus = '';
    c1aDuplicateClass.futureConclusions = '';

    cNoClass.className = '';
    cNoClass.educationalTrips = 'Wyjazd integracyjny';
    cNoClass.futureConclusions = '• Wspólny wniosek bez klasy';

    const coordEarly = createDocumentByType('zbiorcze_efekty', profile);
    if (coordEarly.type !== 'zbiorcze_efekty') throw new Error('Nieoczekiwany typ');
    coordEarly.mode = 'wczesnoszkolna';

    const resEarly = aggregateIntoCoordinatorDocWithStats(
      [c1a, c1b, c1aDuplicateClass, cNoClass, coordEarly],
      coordEarly
    );

    expect(resEarly.cardsCount).toBe(4);
    expect(resEarly.mergedDuplicatesCount).toBe(6);

    expect(resEarly.doc.achievements).toBe(
      'Kl. 1A, 1B: Konkurs Czytelniczy\nKl. 1A: Kangurek Matematyczny\nKl. 1B: Konkurs plastyczny'
    );
    expect(resEarly.doc.educationalTrips).toBe(
      'Kl. 1A, 1B: Wyjście do teatru\nKl. 1A: Wizyta w muzeum\nWyjazd integracyjny'
    );
    expect(resEarly.doc.preventiveProgram).toBe(
      'Kl. 1A, 1B: Dzień Bezpiecznego Internetu\nKl. 1B: Warsztaty o emocjach'
    );
    expect(resEarly.doc.previousConclusionsStatus).toBe('Kl. 1A, 1B: Wdrożono głośne czytanie');
    expect(resEarly.doc.futureConclusions).toBe(
      '• Kl. 1A, 1B: Utrwalać tabliczkę mnożenia\n• Kl. 1A: Ćwiczyć czytanie ze zrozumieniem\n• Kl. 1B: Praca nad ortografią\n• Wspólny wniosek bez klasy'
    );

    // Wariant przedmiotowy działa analogicznie
    const coordSubject = createDocumentByType('zbiorcze_efekty', profile);
    if (coordSubject.type === 'zbiorcze_efekty') {
      coordSubject.mode = 'przedmiotowy';
      const resSubject = aggregateIntoCoordinatorDocWithStats([c1a, c1b], coordSubject);
      expect(resSubject.doc.educationalTrips).toBe(
        'Kl. 1A, 1B: Wyjście do teatru\nKl. 1A: Wizyta w muzeum'
      );
      expect(resSubject.mergedDuplicatesCount).toBe(5);
    }
  });

  it('sortuje klasy alfabetycznie (liczby arabskie i rzymskie) w zestawieniach zbiorczych, na wydruku i w kompletach dokumentów', () => {
    expect(sortClassNames(['10A', '2B', '1A', '2A'])).toEqual(['1A', '2A', '2B', '10A']);
    expect(sortClassNames(['IV A', 'II B', 'I A', 'III A', 'II A', 'VIII C'])).toEqual([
      'I A',
      'II A',
      'II B',
      'III A',
      'IV A',
      'VIII C',
    ]);
    expect(sortClassNames(['Integracyjna', 'kl. 3B', '1A', 'II B', ''])).toEqual([
      '1A',
      'II B',
      'kl. 3B',
      'Integracyjna',
      '',
    ]);

    const profile = createDefaultProfile();
    profile.schoolYear = '2026/2027';
    profile.defaultSemester = 'I';

    const c10 = createDocumentByType('efekty_nauczania', profile);
    const cIv = createDocumentByType('efekty_nauczania', profile);
    const cIi = createDocumentByType('efekty_nauczania', profile);
    const c2a = createDocumentByType('efekty_nauczania', profile);
    const homeroom1a = createDocumentByType('karta_informacyjna', profile);
    const specialist = createDocumentByType('podsumowanie_specjalisty', profile);

    if (
      c10.type !== 'efekty_nauczania' ||
      cIv.type !== 'efekty_nauczania' ||
      cIi.type !== 'efekty_nauczania' ||
      c2a.type !== 'efekty_nauczania' ||
      homeroom1a.type !== 'karta_informacyjna'
    ) {
      throw new Error('Nieoczekiwany typ dokumentu');
    }

    c10.className = '10A';
    c10.educationalTrips = 'Wyjazd zimowy';
    cIv.className = 'IV A';
    cIv.educationalTrips = 'Wyjazd zimowy';
    cIi.className = 'II B';
    cIi.educationalTrips = 'Wyjazd zimowy';
    c2a.className = '2A';
    c2a.educationalTrips = 'Wyjazd zimowy';
    homeroom1a.homeroomClass = '1A';

    // Komplet dokumentów: najpierw karty z klasą (arabskie i rzymskie po poziomie), potem bez klasy
    const sortedBatch = sortDocumentsByClass([specialist, c10, cIv, c2a, cIi, homeroom1a]);
    expect(sortedBatch.map((d) => d.id)).toEqual([
      homeroom1a.id,
      c2a.id,
      cIi.id,
      cIv.id,
      c10.id,
      specialist.id,
    ]);

    // Sprawozdanie zbiorcze koordynatora: posortowana tabela oraz prefiks Kl. przy scalaniu
    const coord = createDocumentByType('zbiorcze_efekty', profile);
    if (coord.type !== 'zbiorcze_efekty') throw new Error('Nieoczekiwany typ');
    const aggregated = aggregateIntoCoordinatorDocWithStats([c10, cIv, cIi, c2a, coord], coord);
    expect(aggregated.doc.rows.map((r) => r.className)).toEqual(['2A', 'II B', 'IV A', '10A']);
    expect(aggregated.doc.educationalTrips).toBe('Kl. 2A, II B, IV A, 10A: Wyjazd zimowy');

    // Wydruk A4 sprawozdania zbiorczego sortuje także wiersze dopisane ręcznie w dowolnej kolejności
    const manualCoord = {
      ...coord,
      rows: [
        { ...coord.rows[0]!, id: 'r1', className: '10A' },
        { ...coord.rows[0]!, id: 'r2', className: 'IV A' },
        { ...coord.rows[0]!, id: 'r3', className: '—' },
        { ...coord.rows[0]!, id: 'r4', className: 'II A' },
        { ...coord.rows[0]!, id: 'r5', className: '2B' },
      ],
    };
    const printHtml = renderToStaticMarkup(
      React.createElement(PrintDocumentRenderer, { doc: manualCoord, isLast: true })
    );
    const idxIi = printHtml.indexOf('>II A<');
    const idx2b = printHtml.indexOf('>2B<');
    const idxIv = printHtml.indexOf('>IV A<');
    const idx10 = printHtml.indexOf('>10A<');
    expect(idxIi).toBeGreaterThan(-1);
    expect(idxIi).toBeLessThan(idx2b);
    expect(idx2b).toBeLessThan(idxIv);
    expect(idxIv).toBeLessThan(idx10);

    // Panel Nadzoru dyrektora porządkuje klasy z obsługą cyfr rzymskich i arabskich
    const pkg = buildSupervisionPackagePayload(profile, [c10, cIv, cIi, homeroom1a], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const parsed = validateAndParseSupervisionPackageJson(JSON.stringify(pkg));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const collective = aggregateClassCollectiveReports([parsed.pkg], {}, {
        schoolYear: '2026/2027',
        semester: 'all',
      });
      expect(collective.map((r) => r.className)).toEqual(['1A', 'IIB', 'IVA', '10A']);
    }
  });

  it('dopasowuje programy przedmiotowe bez błędnej interpretacji słowa "Integracyjna" i z obsługą cyfr rzymskich', () => {
    const profile = createDefaultProfile();
    profile.subjectAssignments = [
      {
        id: 'early',
        subject: 'Edukacja wczesnoszkolna',
        classScope: '1-3',
        programNumber: 'PROG-1-3',
        textbookNumber: '',
        textbookTitle: '',
      },
      {
        id: 'high',
        subject: 'Język polski',
        classScope: 'IX-XII',
        programNumber: 'PROG-LO',
        textbookNumber: '',
        textbookTitle: '',
      },
    ];

    expect(
      findSubjectAssignment(profile, 'Edukacja wczesnoszkolna', 'Integracyjna')?.programNumber
    ).toBeUndefined();
    expect(findSubjectAssignment(profile, 'Język polski', 'X A')?.programNumber).toBe('PROG-LO');
  });

  it('czyści wyłącznie treść pól formularza (Wyczyść kartę), zachowując dane nagłówkowe i tożsamość karty', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Anna Kowalska';
    profile.schoolYear = '2026/2027';

    const efekty = createDocumentByType('efekty_nauczania', profile);
    if (efekty.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');
    efekty.subject = 'Historia';
    efekty.className = '6B';
    efekty.title = 'Historia · kl. 6B · Sem. I';
    efekty.curriculumNotes = 'Uwagi do usunięcia';
    efekty.failingGradesCount = '3';
    efekty.individualPathNotApplicable = false;
    efekty.individualPathSummary = 'Opis ścieżki';
    efekty.futureConclusions = 'Wnioski';

    const clearedEfekty = clearDocumentFields(efekty, profile);
    if (clearedEfekty.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');
    expect(clearedEfekty.subject).toBe('Historia');
    expect(clearedEfekty.className).toBe('6B');
    expect(clearedEfekty.title).toBe('Historia · kl. 6B · Sem. I');
    expect(clearedEfekty.curriculumNotes).toBe('');
    expect(clearedEfekty.failingGradesCount).toBe('0');
    expect(clearedEfekty.individualPathNotApplicable).toBe(true);
    expect(clearedEfekty.individualPathSummary).toBe('');
    expect(clearedEfekty.futureConclusions).toBe('');

    const karta = createDocumentByType('karta_informacyjna', profile);
    if (karta.type !== 'karta_informacyjna') throw new Error('Nieoczekiwany typ');
    karta.homeroomClass = '5A';
    karta.subjectHours = [{ id: 's1', subject: 'Historia', hours: '120' }];
    karta.studentAchievements = 'Olimpiada';
    karta.directorTasks = [{ id: 't1', taskType: 'Zadanie', results: 'Wynik', conclusions: 'Wniosek' }];
    const clearedKarta = clearDocumentFields(karta, profile);
    if (clearedKarta.type !== 'karta_informacyjna') throw new Error('Nieoczekiwany typ');
    expect(clearedKarta.homeroomClass).toBe('5A');
    expect(clearedKarta.subjectHours).toEqual([{ id: 's1', subject: 'Historia', hours: '' }]);
    expect(clearedKarta.studentAchievements).toBe('');
    expect(clearedKarta.directorTasks).toHaveLength(1);
    expect(clearedKarta.directorTasks[0]?.taskType).toBe('');

    const spec = createDocumentByType('podsumowanie_specjalisty', profile);
    if (spec.type !== 'podsumowanie_specjalisty') throw new Error('Nieoczekiwany typ');
    spec.role = 'logopeda';
    spec.studentInfo = 'Janek, kl. 2A';
    spec.effects = 'Poprawa wymowy';
    const clearedSpec = clearDocumentFields(spec, profile);
    if (clearedSpec.type !== 'podsumowanie_specjalisty') throw new Error('Nieoczekiwany typ');
    expect(clearedSpec.role).toBe('logopeda');
    expect(clearedSpec.studentInfo).toBe('Janek, kl. 2A');
    expect(clearedSpec.effects).toBe('');

    const ndst = createDocumentByType('uzasadnienie_ndst', profile);
    if (ndst.type !== 'uzasadnienie_ndst') throw new Error('Nieoczekiwany typ');
    ndst.studentName = 'Piotr Z.';
    ndst.className = '8A';
    ndst.subject = 'Matematyka';
    ndst.educationStage = 'klasy IV–VIII';
    ndst.curriculumGaps = 'Ułamki';
    ndst.observations = ['brak_zeszytu'];
    const clearedNdst = clearDocumentFields(ndst, profile);
    if (clearedNdst.type !== 'uzasadnienie_ndst') throw new Error('Nieoczekiwany typ');
    expect(clearedNdst.studentName).toBe('Piotr Z.');
    expect(clearedNdst.className).toBe('8A');
    expect(clearedNdst.subject).toBe('Matematyka');
    expect(clearedNdst.educationStage).toBe('klasy IV–VIII');
    expect(clearedNdst.curriculumGaps).toBe('');
    expect(clearedNdst.observations).toEqual([]);
  });

  it('przenoszenie na nowy rok dostosowuje individualPathNotApplicable, okres klasyfikacji i tytuły NKL/NDST', () => {
    const profile = createDefaultProfile();
    profile.schoolYear = '2026/2027';

    const efekty = createDocumentByType('efekty_nauczania', profile);
    const nkl = createDocumentByType('uzasadnienie_nieklasyfikowania', profile);
    const ndst = createDocumentByType('uzasadnienie_ndst', profile);
    if (
      efekty.type !== 'efekty_nauczania' ||
      nkl.type !== 'uzasadnienie_nieklasyfikowania' ||
      ndst.type !== 'uzasadnienie_ndst'
    ) {
      throw new Error('Nieoczekiwany typ');
    }
    efekty.individualPathNotApplicable = false;
    efekty.individualPathSummary = 'Dawny opis';

    nkl.classificationPeriod = 'srodroczne';
    nkl.studentName = 'Jan Kowalski';
    nkl.subject = 'Biologia';
    nkl.className = '7A';

    ndst.classificationPeriod = 'srodroczne';
    ndst.studentName = 'Anna Nowak';
    ndst.subject = 'Chemia';
    ndst.className = '8B';

    const cleanRolled = cloneDocumentsForNewSchoolYear(
      [efekty, nkl, ndst],
      {
        targetYear: '2027/2028',
        targetSemester: 'II',
        mode: 'clean_base',
        carryOverConclusions: false,
      },
      profile
    );
    const nextEfekty = cleanRolled[0];
    const nextNkl = cleanRolled[1];
    const nextNdst = cleanRolled[2];
    if (
      nextEfekty?.type !== 'efekty_nauczania' ||
      nextNkl?.type !== 'uzasadnienie_nieklasyfikowania' ||
      nextNdst?.type !== 'uzasadnienie_ndst'
    ) {
      throw new Error('Nieoczekiwany typ');
    }
    expect(nextEfekty.individualPathNotApplicable).toBe(true);
    expect(nextEfekty.individualPathSummary).toBe('');

    expect(nextNkl.classificationPeriod).toBe('roczne');
    expect(nextNkl.studentName).toBe('');
    expect(nextNkl.title).toContain('NKL');
    expect(nextNkl.title).not.toContain('Jan Kowalski');

    expect(nextNdst.classificationPeriod).toBe('roczne');
    expect(nextNdst.studentName).toBe('');
    expect(nextNdst.title).toContain('NDST');
    expect(nextNdst.title).not.toContain('Anna Nowak');
  });

  it('wydruk NDST ukrywa szczegóły niezaznaczonych działań, a wydruk NKL i zbiorczy formatuje procent bez duplikatu %', () => {
    const profile = createDefaultProfile();
    const nkl = createDocumentByType('uzasadnienie_nieklasyfikowania', profile);
    if (nkl.type !== 'uzasadnienie_nieklasyfikowania') throw new Error('Nieoczekiwany typ');
    nkl.absencePercent = '64%';
    const nklHtml = renderToStaticMarkup(
      React.createElement(PrintDocumentRenderer, { doc: nkl, isLast: true })
    );
    expect(nklHtml).toContain('>64</span> %');
    expect(nklHtml).not.toContain('64%%');
    expect(nklHtml).not.toContain('64%');

    const ndst = createDocumentByType('uzasadnienie_ndst', profile);
    if (ndst.type !== 'uzasadnienie_ndst') throw new Error('Nieoczekiwany typ');
    ndst.teacherActions = ['biezace_informowanie_ucznia'];
    ndst.nextSemesterActions = ['kontakty_z_wychowawca'];
    ndst.improvementScheduleWhen = 'TAJNY_TERMIN_POPRAWY';
    ndst.parentsNotifiedDate = 'TAJNA_DATA_RODZICOW';
    ndst.otherTeacherActionsText = 'TAJNE_INNE_DZIALANIA';
    ndst.nextSemesterOtherText = 'TAJNY_NASTEPNY_SEMESTR';

    const ndstHtml = renderToStaticMarkup(
      React.createElement(PrintDocumentRenderer, { doc: ndst, isLast: true })
    );
    expect(ndstHtml).not.toContain('TAJNY_TERMIN_POPRAWY');
    expect(ndstHtml).not.toContain('TAJNA_DATA_RODZICOW');
    expect(ndstHtml).not.toContain('TAJNE_INNE_DZIALANIA');
    expect(ndstHtml).not.toContain('TAJNY_NASTEPNY_SEMESTR');
  });

  it('filtruje Kartę informacyjną po okresie semestru z zachowaniem niejednoznacznych, rozróżnia studentInfo specjalisty i wykrywa pełne różnice', () => {
    expect(inferKartaInformacyjnaSemester('01.09.2026 – 31.01.2027')).toBe('I');
    expect(inferKartaInformacyjnaSemester('01.02.2027 – 30.06.2027')).toBe('II');
    expect(inferKartaInformacyjnaSemester('01.09.2026 – 30.06.2027')).toBeNull();
    expect(inferKartaInformacyjnaSemester('cały rok szkolny')).toBeNull();
    expect(inferKartaInformacyjnaSemester('Semestr II')).toBe('II');

    const p = createDefaultProfile();
    p.senderId = 's1';
    p.schoolYear = '2026/2027';

    const kartaSem1 = createDocumentByType('karta_informacyjna', p);
    const kartaSem2 = createDocumentByType('karta_informacyjna', p);
    const kartaAmbiguous = createDocumentByType('karta_informacyjna', p);
    if (
      kartaSem1.type !== 'karta_informacyjna' ||
      kartaSem2.type !== 'karta_informacyjna' ||
      kartaAmbiguous.type !== 'karta_informacyjna'
    ) {
      throw new Error('Nieoczekiwany typ');
    }
    kartaSem1.homeroomClass = '1A';
    kartaSem1.period = '01.09.2026 – 31.01.2027';
    kartaSem2.homeroomClass = '2A';
    kartaSem2.period = '01.02.2027 – 30.06.2027';
    kartaAmbiguous.homeroomClass = '3A';
    kartaAmbiguous.period = '01.09.2026 – 30.06.2027';

    const pkg = buildSupervisionPackagePayload(p, [kartaSem1, kartaSem2, kartaAmbiguous], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const parsedPkg = validateAndParseSupervisionPackageJson(JSON.stringify(pkg));
    expect(parsedPkg.ok).toBe(true);
    if (parsedPkg.ok) {
      const sem1Reports = aggregateClassCollectiveReports([parsedPkg.pkg], {}, {
        schoolYear: '2026/2027',
        semester: 'I',
      });
      expect(sem1Reports.map((r) => r.className)).toEqual(['1A', '3A']);

      const sem2Reports = aggregateClassCollectiveReports([parsedPkg.pkg], {}, {
        schoolYear: '2026/2027',
        semester: 'II',
      });
      expect(sem2Reports.map((r) => r.className)).toEqual(['2A', '3A']);
    }

    // Dwie karty specjalisty o tej samej roli i różnym studentInfo nie kolidują w diffie
    const specA1 = createDocumentByType('podsumowanie_specjalisty', p);
    const specB1 = createDocumentByType('podsumowanie_specjalisty', p);
    if (specA1.type !== 'podsumowanie_specjalisty' || specB1.type !== 'podsumowanie_specjalisty') {
      throw new Error('Nieoczekiwany typ');
    }
    specA1.role = 'logopeda';
    specA1.studentInfo = 'Klasa 1A';
    specB1.role = 'logopeda';
    specB1.studentInfo = 'Klasa 2B';

    const specA2 = { ...specA1, id: 'new-id-a', effects: 'Nowe efekty dla 1A' };
    const specB2 = { ...specB1, id: 'new-id-b' };

    const ndstV1 = createDocumentByType('uzasadnienie_ndst', p);
    const ndstV2 = { ...ndstV1 };
    if (ndstV1.type === 'uzasadnienie_ndst' && ndstV2.type === 'uzasadnienie_ndst') {
      ndstV2.improvementScheduleWhen = '15.05.2027';
      ndstV2.attachmentNumber = '3';
    }

    const oldPkgRaw = buildSupervisionPackagePayload(p, [specA1, specB1, ndstV1], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const newPkgRaw = buildSupervisionPackagePayload(p, [specA2, specB2, ndstV2], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
    });
    const pOld = validateAndParseSupervisionPackageJson(JSON.stringify(oldPkgRaw));
    const pNew = validateAndParseSupervisionPackageJson(JSON.stringify(newPkgRaw));
    if (pOld.ok && pNew.ok) {
      const diff = diffSupervisionPackage(pOld.pkg, pNew.pkg);
      expect(diff.counts.added).toBe(0);
      expect(diff.counts.removed).toBe(0);
      expect(diff.counts.modified).toBe(2);
      const ndstDiff = diff.documentDiffs.find((d) => d.incomingDoc?.type === 'uzasadnienie_ndst');
      expect(ndstDiff?.changes.some((c) => c.field === 'improvementScheduleWhen')).toBe(true);
      expect(ndstDiff?.changes.some((c) => c.field === 'attachmentNumber')).toBe(true);
    }
  });

  it('zachowuje spójne metadane dokumentów prawnych, niezależną wersję prawną i wymagania Node/fflate', () => {
    expect(LEGAL_DOCUMENTS_VERSION).toBe('1.8.1');
    expect(LEGAL_DOCUMENTS_VERSION).not.toBe(APP_VERSION);
    expect(TERMS_EFFECTIVE_DATE).toContain('wymagane przed publikacją');

    const regulaminHtml = renderToStaticMarkup(React.createElement(RegulaminContent));
    const licenseHtml = renderToStaticMarkup(React.createElement(WldeLicenseContent));
    const modalHtml = renderToStaticMarkup(
      React.createElement(TermsOnboardingModal, {
        isOpen: true,
        onAccept: () => {},
      })
    );

    expect(regulaminHtml).toContain(LEGAL_DOCUMENTS_VERSION);
    expect(regulaminHtml).toContain(`v${APP_VERSION}`);
    expect(regulaminHtml).toContain('wymagane przed publikacją');

    expect(licenseHtml).toContain(LEGAL_DOCUMENTS_VERSION);
    expect(licenseHtml).toContain(`v${APP_VERSION}`);
    expect(licenseHtml).toContain('wymagane przed publikacją');
    expect(licenseHtml).not.toContain('1.8.2');

    expect(modalHtml).toContain(`v${APP_VERSION}`);
    expect(modalHtml).toContain(`v${LEGAL_DOCUMENTS_VERSION}`);

    const licenseMd = readFileSync(resolve(process.cwd(), 'LICENSE.md'), 'utf-8');
    const regulaminMd = readFileSync(resolve(process.cwd(), 'REGULAMIN.md'), 'utf-8');
    const pkgJson = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf-8')) as {
      engines?: { node?: string };
      dependencies?: Record<string, string>;
    };

    expect(licenseMd).not.toContain('wersja aplikacji 1.8.2');
    expect(licenseMd).toContain('wersja aplikacji wskazana w metadanych wydania');
    expect(licenseMd).toContain(`**Wersja dokumentów prawnych:** ${LEGAL_DOCUMENTS_VERSION}`);
    expect(licenseMd).toContain('wymagane przed publikacją');

    expect(regulaminMd).toContain(`**Wersja dokumentów prawnych:** ${LEGAL_DOCUMENTS_VERSION}`);
    expect(regulaminMd).toContain('wymagane przed publikacją');

    expect(pkgJson.engines?.node).toBe('>=22.22.2');
    expect(pkgJson.dependencies?.fflate).toBe('^0.8.4');
  });

  it('tworzy, czyści, przenosi i poprawnie renderuje na A4 Protokół z posiedzenia Rady Pedagogicznej', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Jan Kowalski';
    profile.schoolName = 'SP nr 5';
    profile.schoolYear = '2025/2026';

    const doc = createDocumentByType('protokol_rady_pedagogicznej', profile);
    if (doc.type !== 'protokol_rady_pedagogicznej') {
      throw new Error('Nieoczekiwany typ');
    }

    doc.protocolNumber = '4';
    doc.meetingType = 'klasyfikacyjnego';
    doc.schoolAddress = 'ul. Lipowa 12, Kraków';
    doc.meetingDate = '20.06.2026';
    doc.startTime = '14:00';
    doc.endTime = '15:45';
    doc.meetingPlace = 'aula szkolna';
    doc.chairpersonName = 'Anna Dyrektor';
    doc.membersCount = '30';
    doc.presentCount = '28';
    doc.absentCount = '2';
    doc.quorumStatus = 'osiagnieto';
    doc.openingAgendaChanges = 'Bez zmian.';
    doc.agendaVoteFor = '28';
    doc.agendaVoteAgainst = '0';
    doc.agendaVoteAbstained = '0';
    doc.agendaPoints[0] = {
      ...doc.agendaPoints[0]!,
      title: 'Zatwierdzenie wyników klasyfikacji rocznej <script>alert(1)</script>',
      summary: 'Omówiono wyniki klasyfikacji.',
      hasResolution: true,
      resolutionNumber: '12/2025/2026',
      resolutionTopic: 'klasyfikacji rocznej',
      voteFor: '28',
      voteAgainst: '0',
      voteAbstained: '0',
      resolutionAttachmentNo: '2',
    };
    doc.freeMotionsNotes = 'Brak wolnych wniosków.';
    doc.closingTime = '15:45';
    doc.attachments[1] = {
      ...doc.attachments[1]!,
      description: 'Uchwała nr 12/2025/2026 w sprawie klasyfikacji.',
    };

    const html = renderToStaticMarkup(React.createElement(PrintDocumentRenderer, { doc }));
    expect(html).toContain('PROTOKÓŁ NR');
    expect(html).toContain('2025/2026');
    expect(html).toContain('klasyfikacyjnego');
    expect(html).toContain('SP nr 5, ul. Lipowa 12, Kraków');
    expect(html).toContain('1. Data i\u00A0miejsce zebrania:');
    expect(html).toContain('2. Przewodniczący zebrania:');
    expect(html).toContain('3. Protokolant:');
    expect(html).toContain('4. Obecność i\u00A0kworum:');
    expect(html).toContain('kworum osiągnięto');
    expect(html).toContain('5. Porządek obrad:');
    expect(html).toContain('6. Przebieg obrad:');
    expect(html).toContain('Ad 1.');
    expect(html).toContain('Ad 2.');
    expect(html).toContain('Ad 5.');
    expect(html).toContain('Podjęto Uchwałę nr');
    expect(html).toContain('12/2025/2026');
    expect(html).toContain('7. Załączniki:');
    expect(html).toContain('Lista obecności członków Rady Pedagogicznej.');
    expect(html).toContain('Przewodniczący Rady Pedagogicznej:');
    expect(html).toContain('Protokolant:');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

    const cleared = clearDocumentFields(doc, profile);
    if (cleared.type !== 'protokol_rady_pedagogicznej') throw new Error('Nieoczekiwany typ');
    expect(cleared.protocolNumber).toBe('');
    expect(cleared.schoolName).toBe('SP nr 5');
    expect(cleared.chairpersonName).toBe('Anna Dyrektor');
    expect(cleared.presentCount).toBe('');
    expect(cleared.agendaPoints).toHaveLength(2);
    expect(cleared.attachments).toHaveLength(2);

    const rolled = cloneDocumentsForNewSchoolYear(
      [doc],
      {
        targetYear: '2026/2027',
        targetSemester: 'I',
        mode: 'clean_base',
        carryOverConclusions: true,
      },
      profile
    );
    const rolledDoc = rolled[0];
    expect(rolledDoc?.type).toBe('protokol_rady_pedagogicznej');
    if (rolledDoc?.type === 'protokol_rady_pedagogicznej') {
      expect(rolledDoc.schoolYear).toBe('2026/2027');
      expect(rolledDoc.protocolNumber).toBe('');
      expect(rolledDoc.meetingDate).toBe('');
    }
  });

  it('tworzy, czyści, przenosi, sortuje po klasie i renderuje na A4 Opinię o funkcjonowaniu ucznia w szkole', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Ewa Wychowawca';
    profile.schoolName = 'SP nr 7 w Poznaniu';
    profile.schoolYear = '2025/2026';
    profile.homeroomClass = '5B';

    const doc = createDocumentByType('opinia_funkcjonowania_ucznia', profile);
    if (doc.type !== 'opinia_funkcjonowania_ucznia') {
      throw new Error('Nieoczekiwany typ');
    }

    doc.issuePlaceAndDate = 'Poznań, 15.01.2026 r.';
    doc.studentName = 'Piotr Zieliński <script>alert(1)</script>';
    doc.className = '5B';
    doc.opinionPurpose = 'Na potrzeby zespołu orzekającego w PPP nr 2';
    doc.attachWopfu = true;
    doc.learningStrengths = 'Sprawnie analizuje treści matematyczne.';
    doc.learningDifficulties = 'Wymaga wydłużonego czasu pracy.';
    doc.tasksStrengths = 'Chętnie podejmuje zadania zespołowe.';
    doc.communicationStrengths = 'Komunikuje potrzeby adekwatnie do sytuacji.';
    doc.motorStrengths = 'Dobra koordynacja wzrokowo-ruchowa.';
    doc.selfCareStrengths = 'Dba o porządek na stanowisku pracy.';
    doc.socialStrengths = 'Współpracuje z rówieśnikami w grupie.';
    doc.supportFormsAndScope = 'Zajęcia korekcyjno-kompensacyjne 1 godz./tydz.';
    doc.supportPeriod = 'od IX 2025 r.';
    doc.supportEffects = 'Poprawa koncentracji podczas zadań pisemnych.';
    doc.futureConclusions = 'Kontynuować dostosowanie wymagań edukacyjnych.';

    const html = renderToStaticMarkup(React.createElement(PrintDocumentRenderer, { doc }));
    expect(html).toContain('OPINIA O\u00A0FUNKCJONOWANIU UCZNIA W\u00A0SZKOLE');
    expect(html).toContain('(miejscowość i\u00A0data sporządzenia / wydania)');
    expect(html).toContain('(pieczęć szkoły / placówki)');
    expect(html).toContain('Otrzymał/a (kopię):');
    expect(html).toContain('(podpis rodzica/opiekuna prawnego lub pełnoletniego ucznia, data)');
    expect(html).toContain('1. Dane ucznia:');
    expect(html).toContain('2. Podstawa opracowania opinii:');
    expect(html).toContain('Dołączono aktualną WOPFU');
    expect(html).toContain('3. Funkcjonowanie ucznia w\u00A0obszarach aktywności i\u00A0uczestnictwa');
    expect(html).toContain('a) Uczenie się i\u00A0stosowanie wiedzy:');
    expect(html).toContain('b) Ogólne zadania i\u00A0obowiązki');
    expect(html).toContain('c) Porozumiewanie się');
    expect(html).toContain('d) Motoryka i\u00A0mobilność');
    expect(html).toContain('e) Dbanie o\u00A0siebie i\u00A0samodzielność');
    expect(html).toContain('f) Życie domowe');
    expect(html).toContain('Brak danych potwierdzonych w\u00A0szkole');
    expect(html).toContain('g) Relacje i\u00A0funkcjonowanie w\u00A0społeczności szkolnej i\u00A0lokalnej');
    expect(html).toContain('4. Działania podjęte przez nauczycieli i\u00A0specjalistów oraz udzielone wsparcie:');
    expect(html).toContain('5. Wnioski dotyczące dalszej pracy z\u00A0uczniem w\u00A0szkole:');
    expect(html).toContain('(podpis wychowawcy / nauczyciela / specjalisty)');
    expect(html).toContain('(podpis dyrektora szkoły)');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

    // Sortowanie po klasie działa także dla opinii o funkcjonowaniu ucznia
    const otherDoc = createDocumentByType('opinia_funkcjonowania_ucznia', profile);
    if (otherDoc.type === 'opinia_funkcjonowania_ucznia') {
      otherDoc.className = '2A';
    }
    const sorted = sortDocumentsByClass([doc, otherDoc]);
    expect(sorted[0]?.id).toBe(otherDoc.id);

    const cleared = clearDocumentFields(doc, profile);
    if (cleared.type !== 'opinia_funkcjonowania_ucznia') throw new Error('Nieoczekiwany typ');
    expect(cleared.studentName).toBe('Piotr Zieliński <script>alert(1)</script>');
    expect(cleared.className).toBe('5B');
    expect(cleared.opinionPurpose).toBe('');
    expect(cleared.attachWopfu).toBe(false);
    expect(cleared.learningStrengths).toBe('');
    expect(cleared.homeLifeNotes).toBe('Brak danych potwierdzonych w szkole');
    expect(cleared.futureConclusions).toBe('');

    const rolled = cloneDocumentsForNewSchoolYear(
      [doc],
      {
        targetYear: '2026/2027',
        targetSemester: 'I',
        mode: 'clean_base',
        carryOverConclusions: true,
      },
      profile
    );
    const rolledDoc = rolled[0];
    expect(rolledDoc?.type).toBe('opinia_funkcjonowania_ucznia');
    if (rolledDoc?.type === 'opinia_funkcjonowania_ucznia') {
      expect(rolledDoc.schoolYear).toBe('2026/2027');
      expect(rolledDoc.studentName).toBe('');
      expect(rolledDoc.className).toBe('5B');
      expect(rolledDoc.attachWopfu).toBe(false);
      expect(rolledDoc.homeLifeNotes).toBe('Brak danych potwierdzonych w szkole');
    }
  });

  it('wykrywa różnice między wersjami dokumentu opinia_funkcjonowania_ucznia w Nadzorze dyrektora', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Ewa Wychowawca';
    profile.schoolName = 'SP nr 7';
    profile.schoolYear = '2025/2026';

    const doc1 = createDocumentByType('opinia_funkcjonowania_ucznia', profile);
    if (doc1.type !== 'opinia_funkcjonowania_ucznia') throw new Error('Nieoczekiwany typ');
    doc1.studentName = 'Marek Kowalczyk';
    doc1.className = '6A';
    doc1.supportFormsAndScope = 'Zajęcia wyrównawcze';

    const doc2 = JSON.parse(JSON.stringify(doc1)) as typeof doc1;
    doc2.supportFormsAndScope = 'Zajęcia wyrównawcze i TUS';
    doc2.attachWopfu = true;
    doc2.futureConclusions = 'Wdrożyć karty pracy z większą czcionką.';

    const pkg1 = {
      id: 'pkg-1',
      teacherKey: 'teacher-1',
      teacherName: profile.fullName,
      schoolName: profile.schoolName,
      homeroomClass: '6A',
      schoolYearFilter: '2025/2026',
      semesterFilter: 'all' as const,
      importedAt: '2026-01-10T10:00:00.000Z',
      exportedAt: '2026-01-10T10:00:00.000Z',
      teacherProfileSnapshot: profile,
      documents: [doc1],
    };
    const pkg2 = {
      ...pkg1,
      id: 'pkg-2',
      importedAt: '2026-01-15T10:00:00.000Z',
      exportedAt: '2026-01-15T10:00:00.000Z',
      documents: [doc2],
    };

    const diff = diffSupervisionPackage(pkg1, pkg2);
    expect(diff.hasAnyChanges).toBe(true);
    expect(diff.counts.modified).toBe(1);
    const modifiedItem = diff.documentDiffs.find((d) => d.status === 'modified');
    const fields = modifiedItem?.changes.map((f) => f.field) ?? [];
    expect(fields).toContain('attachWopfu');
    expect(fields).toContain('supportFormsAndScope');
    expect(fields).toContain('futureConclusions');
  });

  it('obsługuje pełny obieg kart od nauczycieli do koordynatora (eksport, import, wykrywanie poprawek, agregacja z sesją i czyszczenie)', () => {
    const teacherProfile = createDefaultProfile();
    teacherProfile.senderId = 'teacher-mat-1';
    teacherProfile.fullName = 'Anna Matematyk';
    teacherProfile.schoolYear = '2026/2027';

    const card10A = createDocumentByType('efekty_nauczania', teacherProfile);
    const card2A = createDocumentByType('efekty_nauczania', teacherProfile);
    if (card10A.type !== 'efekty_nauczania' || card2A.type !== 'efekty_nauczania') {
      throw new Error('Nieoczekiwany typ');
    }
    card10A.subject = 'Matematyka';
    card10A.className = '10A';
    card10A.semester = 'I';
    card10A.failingGradesCount = '1';
    card10A.competitionsDetails = 'Konkurs Kangur';

    card2A.subject = 'Matematyka';
    card2A.className = '2A';
    card2A.semester = 'I';
    card2A.excellentGradesCount = '5';
    card2A.competitionsDetails = 'Konkurs Kangur';

    const payload1 = buildCoordinatorPackagePayload(teacherProfile, [card10A, card2A], {
      subjectFilter: 'Matematyka',
      schoolYearFilter: '2026/2027',
      semesterFilter: 'I',
    });
    const parsed1 = validateAndParseCoordinatorPackageJson(JSON.stringify(payload1));
    expect(parsed1.ok).toBe(true);
    if (!parsed1.ok) throw new Error('Parse error');

    const coordProfile = createDefaultProfile();
    coordProfile.fullName = 'Koordynator Zespołu';
    coordProfile.schoolYear = '2026/2027';
    coordProfile.defaultSemester = 'I';
    const coordDoc = createDocumentByType('zbiorcze_efekty', coordProfile);
    if (coordDoc.type !== 'zbiorcze_efekty') throw new Error('Nieoczekiwany typ');
    coordDoc.subjectOrStage = 'Matematyka';

    const batch1 = classifyCoordinatorCardBatch(coordDoc, [parsed1.pkg]);
    expect(batch1.autoAddedEntries).toHaveLength(2);
    expect(batch1.conflicts).toHaveLength(0);
    // Posortowane alfabetycznie według klas: 2A przed 10A
    expect(batch1.autoAddedEntries.map((e) => e.card.className)).toEqual(['2A', '10A']);

    const merged1 = applyCoordinatorBatchDecisions([], batch1, {});
    coordDoc.receivedSubjectCards = merged1.entries;

    // Nauczyciel poprawia ocenę ndst i wnioski w klasie 10A i wysyła paczkę ponownie
    const updated10A = { ...card10A, failingGradesCount: '3', futureConclusions: 'Więcej ćwiczeń z algebry.' };
    const payload2 = buildCoordinatorPackagePayload(teacherProfile, [updated10A, card2A], {
      subjectFilter: 'Matematyka',
      schoolYearFilter: '2026/2027',
      semesterFilter: 'I',
    });
    const parsed2 = validateAndParseCoordinatorPackageJson(JSON.stringify(payload2));
    if (!parsed2.ok) throw new Error('Parse error');

    const batch2 = classifyCoordinatorCardBatch(coordDoc, [parsed2.pkg]);
    expect(batch2.unchangedCount).toBe(1);
    expect(batch2.conflicts).toHaveLength(1);
    expect(batch2.conflicts[0]?.changes.map((c) => c.field)).toContain('failingGradesCount');
    expect(batch2.conflicts[0]?.changes.map((c) => c.field)).toContain('futureConclusions');

    const conflictKey = batch2.conflicts[0]!.key;
    const merged2 = applyCoordinatorBatchDecisions(coordDoc.receivedSubjectCards, batch2, {
      [conflictKey]: 'incoming',
    });
    expect(merged2.updatedCount).toBe(1);
    coordDoc.receivedSubjectCards = merged2.entries;

    // Własna karta koordynatora w tej samej sesji (klasa 4B)
    const ownCard = createDocumentByType('efekty_nauczania', coordProfile);
    if (ownCard.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');
    ownCard.className = '4B';
    ownCard.subject = 'Matematyka';
    ownCard.semester = 'I';

    const aggCombined = aggregateIntoCoordinatorDocWithStats([ownCard, coordDoc], coordDoc, {
      includeOwnSessionCards: true,
    });
    expect(aggCombined.cardsCount).toBe(3);
    expect(aggCombined.receivedCardsCount).toBe(2);
    expect(aggCombined.ownCardsCount).toBe(1);
    expect(aggCombined.doc.rows.map((r) => r.className)).toEqual(['2A', '4B', '10A']);
    expect(aggCombined.mergedDuplicatesCount).toBeGreaterThanOrEqual(1);

    const aggReceivedOnly = aggregateIntoCoordinatorDocWithStats([ownCard, coordDoc], coordDoc, {
      includeOwnSessionCards: false,
    });
    expect(aggReceivedOnly.cardsCount).toBe(2);
    expect(aggReceivedOnly.ownCardsCount).toBe(0);
    expect(aggReceivedOnly.doc.rows.map((r) => r.className)).toEqual(['2A', '10A']);

    const cleared = clearDocumentFields(coordDoc, coordProfile);
    if (cleared.type !== 'zbiorcze_efekty') throw new Error('Nieoczekiwany typ');
    expect(cleared.receivedSubjectCards).toEqual([]);
  });

  it('uwzględnia zmianę liczby receivedSubjectCards w Nadzorze oraz czyści je przy przenoszeniu na nowy rok', () => {
    const profile = createDefaultProfile();
    profile.schoolYear = '2026/2027';
    const docPrev = createDocumentByType('zbiorcze_efekty', profile);
    const docNext = createDocumentByType('zbiorcze_efekty', profile);
    const card = createDocumentByType('efekty_nauczania', profile);
    if (
      docPrev.type !== 'zbiorcze_efekty' ||
      docNext.type !== 'zbiorcze_efekty' ||
      card.type !== 'efekty_nauczania'
    ) {
      throw new Error('Nieoczekiwany typ');
    }
    docNext.id = docPrev.id;
    docNext.receivedSubjectCards = [
      {
        id: 'entry-1',
        senderKey: 's1',
        senderName: 'Nauczyciel 1',
        exportedAt: '2026-12-10T10:00:00.000Z',
        importedAt: '2026-12-11T10:00:00.000Z',
        card,
      },
    ];

    const diffs = compareDocumentFields(docPrev, docNext);
    expect(diffs.some((d) => d.field === 'receivedSubjectCards')).toBe(true);

    const cleanRolled = cloneDocumentsForNewSchoolYear(
      [docNext],
      {
        targetYear: '2027/2028',
        targetSemester: 'I',
        mode: 'clean_base',
        carryOverConclusions: false,
      },
      profile
    );
    const rolledCoord = cleanRolled[0];
    expect(rolledCoord?.type).toBe('zbiorcze_efekty');
    if (rolledCoord?.type === 'zbiorcze_efekty') {
      expect(rolledCoord.receivedSubjectCards).toEqual([]);
    }
  });

  it('U-01: sortuje paczki koordynatora chronologicznie po exportedAt niezależnie od kolejności w partii i zlicza supersededInBatchCount', () => {
    const teacherProfile = createDefaultProfile();
    teacherProfile.senderId = 'teacher-u01';
    teacherProfile.fullName = 'Marek Fizyk';
    teacherProfile.schoolYear = '2026/2027';

    const makeCard = (failingCount: string, notes: string) => {
      const card = createDocumentByType('efekty_nauczania', teacherProfile);
      if (card.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');
      card.subject = 'Fizyka';
      card.className = '8A';
      card.semester = 'I';
      card.failingGradesCount = failingCount;
      card.futureConclusions = notes;
      return card;
    };

    const makePkg = (
      packageId: string,
      exportedAt: string,
      failingCount: string,
      notes: string
    ) => {
      const card = makeCard(failingCount, notes);
      const raw = buildCoordinatorPackagePayload(teacherProfile, [card], {
        subjectFilter: 'Fizyka',
        schoolYearFilter: '2026/2027',
        semesterFilter: 'I',
      });
      raw.packageId = packageId;
      raw.exportedAt = exportedAt;
      const parsed = validateAndParseCoordinatorPackageJson(JSON.stringify(raw));
      if (!parsed.ok) throw new Error(parsed.error);
      return parsed.pkg;
    };

    const v1 = makePkg('pkg-a', '2026-12-01T10:00:00.000Z', '1', 'Wersja 1');
    const v2 = makePkg('pkg-b', '2026-12-05T10:00:00.000Z', '2', 'Wersja 2');
    const v3 = makePkg('pkg-c', '2026-12-10T10:00:00.000Z', '4', 'Wersja 3 najnowsza');

    const coordProfile = createDefaultProfile();
    coordProfile.schoolYear = '2026/2027';
    coordProfile.defaultSemester = 'I';
    const emptyCoord = createDocumentByType('zbiorcze_efekty', coordProfile);
    if (emptyCoord.type !== 'zbiorcze_efekty') throw new Error('Nieoczekiwany typ');
    emptyCoord.subjectOrStage = 'Fizyka';

    // Pojedyncza paczka — bez zmian zachowania i supersededInBatchCount === 0
    const singleInput = [v1];
    const singleAnalysis = classifyCoordinatorCardBatch(emptyCoord, singleInput);
    expect(singleAnalysis.autoAddedEntries).toHaveLength(1);
    expect(singleAnalysis.conflicts).toHaveLength(0);
    expect(singleAnalysis.supersededInBatchCount).toBe(0);

    // 1. Dwie paczki [nowsza, starsza] vs [starsza, nowsza] bez istniejącej karty
    const newFirst = [v2, v1];
    const oldFirst = [v1, v2];
    const resNewFirst = classifyCoordinatorCardBatch(emptyCoord, newFirst);
    const resOldFirst = classifyCoordinatorCardBatch(emptyCoord, oldFirst);
    // Nie mutuje tablicy wejściowej
    expect(newFirst.map((p) => p.packageId)).toEqual(['pkg-b', 'pkg-a']);

    for (const res of [resNewFirst, resOldFirst]) {
      expect(res.conflicts).toHaveLength(0);
      expect(res.supersededInBatchCount).toBe(1);
      expect(res.autoAddedEntries).toHaveLength(1);
      expect(res.autoAddedEntries[0]?.card.failingGradesCount).toBe('2');
      expect(res.autoAddedEntries[0]?.card.futureConclusions).toBe('Wersja 2');
    }

    // 2. Karta już istnieje u koordynatora (starsza baza v0) -> jeden konflikt z wersją najnowszą i supersededInBatchCount === 1
    const baseV0 = makePkg('pkg-0', '2026-11-20T10:00:00.000Z', '0', 'Wersja bazowa');
    const baseInit = classifyCoordinatorCardBatch(emptyCoord, [baseV0]);
    const coordWithBase = {
      ...emptyCoord,
      receivedSubjectCards: applyCoordinatorBatchDecisions([], baseInit, {}).entries,
    };

    const conflictNewFirst = classifyCoordinatorCardBatch(coordWithBase, [v2, v1]);
    const conflictOldFirst = classifyCoordinatorCardBatch(coordWithBase, [v1, v2]);
    for (const res of [conflictNewFirst, conflictOldFirst]) {
      expect(res.autoAddedEntries).toHaveLength(0);
      expect(res.supersededInBatchCount).toBe(1);
      expect(res.conflicts).toHaveLength(1);
      expect(res.conflicts[0]?.incomingEntry.card.failingGradesCount).toBe('2');
      expect(res.conflicts[0]?.incomingEntry.card.futureConclusions).toBe('Wersja 2');
    }

    // 3. Trzy wersje w różnych kolejnościach (bez karty i z istniejącą kartą)
    const permutations = [
      [v3, v1, v2],
      [v2, v3, v1],
      [v1, v2, v3],
      [v3, v2, v1],
    ];
    for (const perm of permutations) {
      const autoRes = classifyCoordinatorCardBatch(emptyCoord, perm);
      expect(autoRes.autoAddedEntries).toHaveLength(1);
      expect(autoRes.conflicts).toHaveLength(0);
      expect(autoRes.supersededInBatchCount).toBe(2);
      expect(autoRes.autoAddedEntries[0]?.card.failingGradesCount).toBe('4');
      expect(autoRes.autoAddedEntries[0]?.card.futureConclusions).toBe('Wersja 3 najnowsza');

      const confRes = classifyCoordinatorCardBatch(coordWithBase, perm);
      expect(confRes.autoAddedEntries).toHaveLength(0);
      expect(confRes.conflicts).toHaveLength(1);
      expect(confRes.supersededInBatchCount).toBe(2);
      expect(confRes.conflicts[0]?.incomingEntry.card.failingGradesCount).toBe('4');
      expect(confRes.conflicts[0]?.incomingEntry.card.futureConclusions).toBe('Wersja 3 najnowsza');
    }
  });

  it('U-04: public/THIRD_PARTY_NOTICES.txt zawiera wszystkie pakiety produkcyjne z package-lock.json oraz fonty @fontsource/*', () => {
    const lockRaw = readFileSync(resolve(process.cwd(), 'package-lock.json'), 'utf-8');
    const lock = JSON.parse(lockRaw) as {
      packages?: Record<string, { version?: string; dev?: boolean }>;
    };
    const noticesText = readFileSync(
      resolve(process.cwd(), 'public', 'THIRD_PARTY_NOTICES.txt'),
      'utf-8'
    );

    const packages = lock.packages ?? {};
    const expectedPackages = Object.entries(packages)
      .filter(([lockKey, entry]) => {
        if (!lockKey || !entry) return false;
        const parts = lockKey.split('node_modules/');
        const pkgName = parts[parts.length - 1] || lockKey;
        return !entry.dev || pkgName.startsWith('@fontsource/');
      })
      .map(([lockKey, entry]) => {
        const parts = lockKey.split('node_modules/');
        const pkgName = parts[parts.length - 1] || lockKey;
        return `${pkgName}@${entry.version ?? ''}`;
      });

    const missing = expectedPackages.filter(
      (pkgId) => !noticesText.includes(`Package: ${pkgId}`)
    );
    expect(missing, `Brakujące pakiety w THIRD_PARTY_NOTICES.txt: ${missing.join(', ')}`).toEqual(
      []
    );
    expect(noticesText).toContain('Package: dompurify@');
    expect(noticesText).toContain('Package: rgbcolor@');
    expect(noticesText).toContain('FEEL-FREE.md');
    expect(noticesText).toContain('LICENSE-MPL');
  });

  it('U-06: requestPersistentStorage obsługuje persisted, not_persisted, brak API i wyjątek z persist()', async () => {
    try {
      // 1. Już persisted -> nie woła persist()
      const persistMockAlready = vi.fn(async () => false);
      vi.stubGlobal('navigator', {
        storage: {
          persisted: vi.fn(async () => true),
          persist: persistMockAlready,
        },
      });
      await expect(getPersistentStorageStatus()).resolves.toBe('persisted');
      await expect(requestPersistentStorage()).resolves.toBe('persisted');
      expect(persistMockAlready).not.toHaveBeenCalled();

      // 2. persist() przyznaje trwałość -> persisted
      vi.stubGlobal('navigator', {
        storage: {
          persisted: vi.fn(async () => false),
          persist: vi.fn(async () => true),
        },
      });
      await expect(getPersistentStorageStatus()).resolves.toBe('not_persisted');
      await expect(requestPersistentStorage()).resolves.toBe('persisted');

      // 3. persist() odmawia -> not_persisted
      vi.stubGlobal('navigator', {
        storage: {
          persisted: vi.fn(async () => false),
          persist: vi.fn(async () => false),
        },
      });
      await expect(requestPersistentStorage()).resolves.toBe('not_persisted');

      // 4. Brak API navigator.storage -> unsupported
      vi.stubGlobal('navigator', {});
      await expect(getPersistentStorageStatus()).resolves.toBe('unsupported');
      await expect(requestPersistentStorage()).resolves.toBe('unsupported');

      // 5. Wyjątek z persist() -> nie rzuca błędu i zwraca not_persisted
      vi.stubGlobal('navigator', {
        storage: {
          persisted: vi.fn(async () => false),
          persist: vi.fn(async () => {
            throw new Error('Permission error');
          }),
        },
      });
      await expect(requestPersistentStorage()).resolves.toBe('not_persisted');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('U-07: katalog public/ nie zawiera żadnych plików *.md, a prompt 1.8.8 został przeniesiony do docs/', () => {
    const collectMdFiles = (dir: string): string[] => {
      const found: string[] = [];
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          found.push(...collectMdFiles(full));
        } else if (entry.name.toLowerCase().endsWith('.md')) {
          found.push(full);
        }
      }
      return found;
    };

    const publicDir = resolve(process.cwd(), 'public');
    expect(collectMdFiles(publicDir)).toEqual([]);
    expect(existsSync(resolve(publicDir, 'assets', 'aistudio'))).toBe(false);
    expect(
      existsSync(resolve(process.cwd(), 'docs', 'PROMPT_NAPRAWCZY_E-SPRAWOZDANIA_1.8.8.md'))
    ).toBe(true);
  });

  it('U-09/U-05a/U-05c: dokumenty prawne nie zawierają literówki „przedszola” i ujmują paczki koordynatora oraz localStorage/sessionStorage', () => {
    expect(LEGAL_DOCUMENTS_VERSION).toBe('1.8.1');

    const regulaminMd = readFileSync(resolve(process.cwd(), 'REGULAMIN.md'), 'utf-8');
    const licenseMd = readFileSync(resolve(process.cwd(), 'LICENSE.md'), 'utf-8');
    const legalTsx = readFileSync(
      resolve(process.cwd(), 'src', 'components', 'legal', 'LegalDocumentsContent.tsx'),
      'utf-8'
    );
    const regulaminHtml = renderToStaticMarkup(React.createElement(RegulaminContent));

    expect(regulaminMd.toLowerCase()).not.toContain('przedszola');
    expect(licenseMd.toLowerCase()).not.toContain('przedszola');
    expect(legalTsx.toLowerCase()).not.toContain('przedszola');
    expect(regulaminHtml).toContain('przedszkola');

    for (const content of [regulaminMd, regulaminHtml]) {
      expect(content).toContain('Wyślij do koordynatora');
      expect(content).toContain('localStorage');
      expect(content).toContain('sessionStorage');
      expect(content).toContain('znacznik akceptacji regulaminu');
      expect(content).toContain('doprecyzowanie treści 1.8.12');
    }
  });

  it('U-10: komunikaty pustych pól w wydrukach A4 używają ciemniejszego kontrastu text-slate-600 zamiast text-slate-400', () => {
    const profile = createDefaultProfile();
    profile.schoolYear = '2026/2027';
    profile.defaultSemester = 'I';

    const efekty = createDocumentByType('efekty_nauczania', profile);
    if (efekty.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');
    efekty.subject = 'Historia';
    efekty.className = '7A';

    const docHtml = renderToStaticMarkup(
      React.createElement(PrintDocumentRenderer, { doc: efekty, isLast: true })
    );
    expect(docHtml).toContain('Nie uzupełniono');
    expect(docHtml).toContain('text-slate-600 italic');
    expect(docHtml).not.toContain('text-slate-400');

    const pkg = buildSupervisionPackagePayload(profile, [efekty], {
      schoolYearFilter: '2026/2027',
      semesterFilter: 'I',
    });
    const parsedPkg = validateAndParseSupervisionPackageJson(JSON.stringify(pkg));
    expect(parsedPkg.ok).toBe(true);
    if (parsedPkg.ok) {
      const collective = aggregateClassCollectiveReports([parsedPkg.pkg], {}, {
        schoolYear: '2026/2027',
        semester: 'I',
      });
      expect(collective.length).toBe(1);
      const sheetHtml = renderToStaticMarkup(
        React.createElement(ClassCollectivePrintSheet, { report: collective[0]!, isLast: true })
      );
      expect(sheetHtml).toContain('Brak dodatkowych uwag dyrektora.');
      expect(sheetHtml).toContain('text-slate-600 italic');
      expect(sheetHtml).not.toContain('text-slate-400');
    }
  });

  it('A4-PAGINATION: wszystkie 8 typów dokumentów i karta Nadzoru dyrektora renderują arkusz .a4-page z wyśrodkowaną stopką str. 1 z 1 (osobno na dokument)', () => {
    const profile = createDefaultProfile();
    profile.schoolYear = '2026/2027';
    profile.defaultSemester = 'I';

    const docTypes = [
      'efekty_nauczania',
      'zbiorcze_efekty',
      'karta_informacyjna',
      'podsumowanie_specjalisty',
      'uzasadnienie_nieklasyfikowania',
      'uzasadnienie_ndst',
      'protokol_rady_pedagogicznej',
      'opinia_funkcjonowania_ucznia',
    ] as const;

    const docs = docTypes.map((type) => createDocumentByType(type, profile));

    for (const doc of docs) {
      const html = renderToStaticMarkup(
        React.createElement(PrintDocumentRenderer, { doc, isLast: true })
      );
      expect(html).toContain('a4-document');
      expect(html).toContain('a4-page');
      expect(html).toContain('a4-page-footer');
      expect(html).toContain('str. 1 z\u00A01');
      // Brak zduplikowanej zawartości z kontenera pomiarowego w SSR
      expect(html.match(/a4-page-footer/g)).toHaveLength(1);
    }

    // Komplet dwóch dokumentów restartuje numerację od str. 1 dla każdego dokumentu
    const batchHtml = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(PrintDocumentRenderer, { doc: docs[0]!, isLast: false }),
        React.createElement(PrintDocumentRenderer, { doc: docs[1]!, isLast: true })
      )
    );
    expect(batchHtml.match(/str\. 1 z\u00A01/g)).toHaveLength(2);
    expect(batchHtml).toContain('a4-document-last');

    // Nadzór dyrektora również posiada stopkę str. 1 z\u00A01
    const efekty = docs[0]!;
    if (efekty.type === 'efekty_nauczania') {
      efekty.subject = 'Fizyka';
      efekty.className = '8A';
      const pkg = buildSupervisionPackagePayload(profile, [efekty], {
        schoolYearFilter: '2026/2027',
        semesterFilter: 'I',
      });
      const parsedPkg = validateAndParseSupervisionPackageJson(JSON.stringify(pkg));
      if (parsedPkg.ok) {
        const collective = aggregateClassCollectiveReports([parsedPkg.pkg], {}, {
          schoolYear: '2026/2027',
          semester: 'I',
        });
        const supervisionHtml = renderToStaticMarkup(
          React.createElement(ClassCollectivePrintSheet, { report: collective[0]!, isLast: true })
        );
        expect(supervisionHtml).toContain('a4-page-footer');
        expect(supervisionHtml).toContain('str. 1 z\u00A01');
      }
    }
  });
});

