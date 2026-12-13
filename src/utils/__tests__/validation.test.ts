import { describe, expect, it } from 'vitest';
import { DocumentType } from '../../types/reports';
import { createDefaultProfile, createDocumentByType } from '../documentFactory';
import {
  MAX_SUPPORTED_BACKUP_VERSION,
  isValidReportDocument,
  sanitizeCustomTemplates,
  sanitizeCustomWnioski,
  sanitizeDocuments,
  sanitizeProfile,
  sanitizeSupervisionClassNotes,
  sanitizeSupervisionPackages,
  validateAndParseCoordinatorPackageJson,
  validateAndParseImportedJson,
  validateAndParseSharedPhrasesJson,
  validateAndParseSupervisionPackageJson,
} from '../storage';
import { buildCoordinatorPackagePayload } from '../coordinatorSync';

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

describe('Group A: Walidacja i sanitizacja', () => {
  it('akceptuje poprawne dokumenty wszystkich 8 typów', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Anna Nowak';
    profile.schoolName = 'SP nr 1';

    const docs = ALL_DOC_TYPES.map((type) => createDocumentByType(type, profile));
    for (const doc of docs) {
      expect(isValidReportDocument(doc)).toBe(true);
    }

    const sanitized = sanitizeDocuments(docs, profile);
    expect(sanitized).toHaveLength(8);
    expect(sanitized.map((d) => d.type)).toEqual(ALL_DOC_TYPES);
    expect(new Set(sanitized.map((d) => d.id)).size).toBe(8);
  });

  it('uzupełnia brakujące pola w niekompletnym dokumencie bez wyjątku', () => {
    const profile = createDefaultProfile();
    const sanitized = sanitizeDocuments(
      [
        {
          type: 'efekty_nauczania',
          subject: 'Biologia',
          className: '6A',
        },
      ],
      profile
    );

    expect(sanitized).toHaveLength(1);
    const doc = sanitized[0];
    expect(doc?.type).toBe('efekty_nauczania');
    if (doc?.type === 'efekty_nauczania') {
      expect(doc.id.length).toBeGreaterThan(0);
      expect(doc.subject).toBe('Biologia');
      expect(doc.className).toBe('6A');
      expect(doc.semester).toBe(profile.defaultSemester);
      expect(doc.curriculumStatus).toBe('na_biezaco');
      expect(doc.failingGradesCount).toBe('0');
    }
  });

  it('odrzuca lub koryguje niepoprawne typy pól i nieznane typy dokumentów', () => {
    expect(isValidReportDocument(null)).toBe(false);
    expect(isValidReportDocument([])).toBe(false);
    expect(isValidReportDocument('tekst')).toBe(false);
    expect(isValidReportDocument({ type: 'nieznany_typ', id: 'x' })).toBe(false);

    const profile = createDefaultProfile();
    const sanitized = sanitizeDocuments(
      [
        { type: 'nieznany_typ', id: 'bad-1' },
        {
          type: 'efekty_nauczania',
          id: 12345,
          subject: 999,
          semester: 'III',
          curriculumStatus: 'zly_status',
          individualPathNotApplicable: 'tak',
          createdAt: 'nieprawidlowa-data',
          updatedAt: '',
        },
      ],
      profile
    );

    expect(sanitized).toHaveLength(1);
    const doc = sanitized[0];
    expect(doc?.type).toBe('efekty_nauczania');
    if (doc?.type === 'efekty_nauczania') {
      expect(typeof doc.id).toBe('string');
      expect(doc.subject).toBe('Matematyka'); // fallback z profilu zamiast liczby 999
      expect(doc.semester).toBe(profile.defaultSemester);
      expect(doc.curriculumStatus).toBe('na_biezaco');
      expect(doc.individualPathNotApplicable).toBe(true);
      expect(Number.isFinite(Date.parse(doc.createdAt))).toBe(true);
      expect(Number.isFinite(Date.parse(doc.updatedAt))).toBe(true);
    }
  });

  it('nadaje unikalne ID przy brakujących lub zduplikowanych ID w funkcjach sanitizujących', () => {
    const profile = createDefaultProfile();
    const docs = sanitizeDocuments(
      [
        { type: 'efekty_nauczania', id: 'dup-1', subject: 'Historia' },
        { type: 'efekty_nauczania', id: 'dup-1', subject: 'Geografia' },
        { type: 'efekty_nauczania', subject: 'Fizyka' },
      ],
      profile
    );
    expect(docs).toHaveLength(3);
    expect(new Set(docs.map((d) => d.id)).size).toBe(3);

    const wnioski = sanitizeCustomWnioski([
      { id: 'w1', categoryId: 'matematyka', text: 'Pierwszy wniosek' },
      { id: 'w1', categoryId: 'zla_kat', text: 'Drugi wniosek' },
      { categoryId: 'wlasne_ogolne', text: '   ' }, // pusty tekst odfiltrowany
      { text: 'Trzeci bez ID' },
    ]);
    expect(wnioski).toHaveLength(3);
    expect(new Set(wnioski.map((w) => w.id)).size).toBe(3);
    expect(wnioski[1]?.categoryId).toBe('wlasne_ogolne');

    const templates = sanitizeCustomTemplates([
      { id: 't1', title: 'Szablon 1', category: 'ogolne', content: 'Treść 1' },
      { id: 't1', title: '', category: 'nieistniejaca', content: 'Treść 2' },
      { title: 'Pusty', content: '  ' },
    ]);
    expect(templates).toHaveLength(2);
    expect(new Set(templates.map((t) => t.id)).size).toBe(2);
    expect(templates[1]?.category).toBe('ogolne');
    expect(templates[1]?.title).toBe('Szablon własny');
  });

  it('odrzuca zduplikowane jawne ID oraz zagnieżdżone duplikaty przy imporcie pełnej kopii', () => {
    const profile = createDefaultProfile();
    const d1 = createDocumentByType('efekty_nauczania', profile);
    const d2 = createDocumentByType('efekty_nauczania', profile);
    d2.id = d1.id;

    const dupTopRes = validateAndParseImportedJson(
      JSON.stringify({
        app: 'E-Sprawozdania',
        version: 1,
        profile,
        documents: [d1, d2],
      })
    );
    expect(dupTopRes.ok).toBe(false);

    const z1 = createDocumentByType('zbiorcze_efekty', profile);
    if (z1.type === 'zbiorcze_efekty') {
      const firstRow = z1.rows[0]!;
      z1.rows.push({ ...firstRow });
    }
    const dupNestedRes = validateAndParseImportedJson(
      JSON.stringify({
        app: 'E-Sprawozdania',
        version: 1,
        profile,
        documents: [z1],
      })
    );
    expect(dupNestedRes.ok).toBe(false);
  });

  it('odrzuca błędne pakiety nadzoru, notatki z kluczami prototypu i błędne pola app/kind/version', () => {
    const emptyPkg = sanitizeSupervisionPackages([
      null,
      { id: 'p1', documents: [{ type: 'nieznany' }] },
      { id: 'p2', documents: [] },
    ]);
    expect(emptyPkg).toEqual([]);

    const notes = sanitizeSupervisionClassNotes({
      '2026/2027|all|4A': 'Wzorowa klasa',
      empty: '   ',
      __proto__: 'zlosliwy',
      constructor: 'zlosliwy',
      numericVal: 123,
    });
    expect(Object.keys(notes)).toEqual(['2026/2027|all|4A']);

    const badApp = validateAndParseImportedJson(
      JSON.stringify({ app: 'InnaAplikacja', profile: {}, documents: [] })
    );
    expect(badApp.ok).toBe(false);

    const badKind = validateAndParseImportedJson(
      JSON.stringify({ app: 'E-Sprawozdania', kind: 'nieznany_kind', profile: {}, documents: [] })
    );
    expect(badKind.ok).toBe(false);

    const badVersion = validateAndParseImportedJson(
      JSON.stringify({ app: 'E-Sprawozdania', version: -2, profile: {}, documents: [] })
    );
    expect(badVersion.ok).toBe(false);

    const wrongKindForSupervision = validateAndParseSupervisionPackageJson(
      JSON.stringify({ app: 'E-Sprawozdania', kind: 'phrases_bundle', customWnioski: [] })
    );
    expect(wrongKindForSupervision.ok).toBe(false);

    const wrongKindForPhrases = validateAndParseSharedPhrasesJson(
      JSON.stringify({
        app: 'E-Sprawozdania',
        kind: 'supervision_package',
        customWnioski: [],
      })
    );
    expect(wrongKindForPhrases.ok).toBe(false);
  });

  it('sanitizuje profil z brakującymi polami i zachowuje spójność subjectAssignments', () => {
    const profile = sanitizeProfile({
      fullName: 'Jan Kowalski',
      subjectsList: ['Fizyka', 'Chemia'],
    });
    expect(profile.fullName).toBe('Jan Kowalski');
    expect(profile.subjectsList).toEqual(['Fizyka', 'Chemia']);
    expect(profile.subjectAssignments).toHaveLength(2);
    expect(profile.subjectAssignments[0]?.subject).toBe('Fizyka');
  });

  it('zachowuje flagę isLocked przy sanitizacji i domyślnie ustawia false dla brakujących/błędnych wartości', () => {
    const profile = createDefaultProfile();
    const sanitized = sanitizeDocuments(
      [
        { type: 'efekty_nauczania', subject: 'Matematyka', isLocked: true },
        { type: 'karta_informacyjna', isLocked: 'tak' },
        { type: 'uzasadnienie_ndst' },
      ],
      profile
    );

    expect(sanitized).toHaveLength(3);
    expect(sanitized[0]?.isLocked).toBe(true);
    expect(sanitized[1]?.isLocked).toBe(false);
    expect(sanitized[2]?.isLocked).toBe(false);
  });

  it('odrzuca nieobsługiwaną wersję formatu danych > 1, zachowuje zgodność ze starszą kopią bez pola app i raportuje obcięcie pól > 100 000 znaków', () => {
    const profile = createDefaultProfile();
    const doc = createDocumentByType('efekty_nauczania', profile);

    const futureVersionRes = validateAndParseImportedJson(
      JSON.stringify({
        app: 'E-Sprawozdania',
        version: MAX_SUPPORTED_BACKUP_VERSION + 1,
        profile,
        documents: [doc],
      })
    );
    expect(futureVersionRes.ok).toBe(false);
    if (!futureVersionRes.ok) {
      expect(futureVersionRes.error).toContain('nowszej, nieobsługiwanej wersji');
    }

    // Starsza kopia v1.0 bez pola app (ale z poprawnymi profile i documents) musi nadal przejść
    const legacyNoAppRes = validateAndParseImportedJson(
      JSON.stringify({
        version: 1,
        profile,
        documents: [doc],
      })
    );
    expect(legacyNoAppRes.ok).toBe(true);

    // Pole tekstowe > 100 000 znaków zwraca czytelne ostrzeżenie o obcięciu
    if (doc.type === 'efekty_nauczania') {
      doc.futureConclusions = 'Z'.repeat(100_050);
    }
    const truncatedRes = validateAndParseImportedJson(
      JSON.stringify({
        app: 'E-Sprawozdania',
        version: 1,
        profile,
        documents: [doc],
      })
    );
    expect(truncatedRes.ok).toBe(true);
    if (truncatedRes.ok) {
      expect(truncatedRes.truncatedFieldsCount).toBe(1);
      expect(truncatedRes.warnings).toContain('Obcięto 1 pól dłuższych niż 100 000 znaków.');
    }
  });

  it('sanitizuje niekompletne i błędne pola w dokumencie opinia_funkcjonowania_ucznia', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Anna Wychowawca';
    profile.homeroomClass = '5B';

    const sanitized = sanitizeDocuments(
      [
        {
          type: 'opinia_funkcjonowania_ucznia',
          studentName: 'Alicja Nowak',
          className: 123,
          attachWopfu: true,
          attachRewalidacja: 'niepoprawne',
          learningStrengths: 'Bardzo dobra pamięć słuchowa.',
        },
      ],
      profile
    );

    expect(sanitized).toHaveLength(1);
    const doc = sanitized[0];
    expect(doc?.type).toBe('opinia_funkcjonowania_ucznia');
    if (doc?.type === 'opinia_funkcjonowania_ucznia') {
      expect(doc.studentName).toBe('Alicja Nowak');
      expect(doc.className).toBe('5B');
      expect(doc.attachWopfu).toBe(true);
      expect(doc.attachRewalidacja).toBe(false);
      expect(doc.learningStrengths).toBe('Bardzo dobra pamięć słuchowa.');
      expect(doc.homeLifeNotes).toBe('Brak danych potwierdzonych w szkole');
      expect(doc.opinionBasis).toContain('Obserwacje funkcjonowania ucznia');
    }
  });

  it('waliduje paczkę dla koordynatora (w tym awaryjnie z paczki nadzoru) i odrzuca ją w niekompatybilnych importerach', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Janina Kowalska';
    profile.schoolYear = '2026/2027';

    const card = createDocumentByType('efekty_nauczania', profile);
    if (card.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');
    card.subject = 'Fizyka';
    card.className = '8A';
    card.failingGradesCount = '2';

    const coordPayload = buildCoordinatorPackagePayload(profile, [card], {
      subjectFilter: 'Fizyka',
      schoolYearFilter: '2026/2027',
      semesterFilter: 'I',
    });
    const coordJson = JSON.stringify(coordPayload);

    const parsed = validateAndParseCoordinatorPackageJson(coordJson);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.sourceKind).toBe('coordinator_subject_package');
      expect(parsed.pkg.cards).toHaveLength(1);
      expect(parsed.pkg.cards[0]?.subject).toBe('Fizyka');
      expect(parsed.pkg.subjectFilter).toBe('Fizyka');
    }

    // Paczka koordynatora nie powinna być wczytywana jako pełna kopia, paczka dyrektora ani paczka fraz
    expect(validateAndParseImportedJson(coordJson).ok).toBe(false);
    expect(validateAndParseSupervisionPackageJson(coordJson).ok).toBe(false);
    expect(validateAndParseSharedPhrasesJson(coordJson).ok).toBe(false);

    // Paczka nadzoru bez kart efektów nauczania zostaje odrzucona czytelnym błędem
    const kartaOnly = createDocumentByType('karta_informacyjna', profile);
    const noEfektySupervision = JSON.stringify({
      app: 'E-Sprawozdania',
      kind: 'supervision_package',
      version: 1,
      packageId: 'sup-1',
      teacherKey: 'k-1',
      exportedAt: new Date().toISOString(),
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
      teacherProfileSnapshot: profile,
      documents: [kartaOnly],
    });
    const noEfektyRes = validateAndParseCoordinatorPackageJson(noEfektySupervision);
    expect(noEfektyRes.ok).toBe(false);

    // Paczka nadzoru zawierająca zarówno Kartę informacyjną jak i Efekty nauczania wyodrębnia bezpiecznie karty przedmiotowe
    const mixedSupervision = JSON.stringify({
      app: 'E-Sprawozdania',
      kind: 'supervision_package',
      version: 1,
      packageId: 'sup-2',
      teacherKey: 'k-1',
      exportedAt: new Date().toISOString(),
      schoolYearFilter: '2026/2027',
      semesterFilter: 'all',
      teacherProfileSnapshot: profile,
      documents: [kartaOnly, card],
    });
    const fallbackRes = validateAndParseCoordinatorPackageJson(mixedSupervision);
    expect(fallbackRes.ok).toBe(true);
    if (fallbackRes.ok) {
      expect(fallbackRes.sourceKind).toBe('supervision_package');
      expect(fallbackRes.pkg.cards).toHaveLength(1);
    }
  });

  it('sanitizuje receivedSubjectCards w dokumencie zbiorcze_efekty i odrzuca uszkodzone wpisy', () => {
    const profile = createDefaultProfile();
    profile.fullName = 'Koordynator';
    const validCard = createDocumentByType('efekty_nauczania', profile);
    if (validCard.type !== 'efekty_nauczania') throw new Error('Nieoczekiwany typ');
    validCard.className = '7C';
    validCard.subject = 'Geografia';

    const wrongTypeCard = createDocumentByType('karta_informacyjna', profile);

    const sanitized = sanitizeDocuments(
      [
        {
          type: 'zbiorcze_efekty',
          receivedSubjectCards: [
            {
              id: 'rec-1',
              senderKey: 'sender-1',
              senderName: 'Marek Nauczyciel',
              exportedAt: '2026-12-10T10:00:00.000Z',
              importedAt: '2026-12-11T10:00:00.000Z',
              card: validCard,
            },
            {
              id: 'rec-1',
              senderKey: 'sender-2',
              senderName: 'Uszkodzony typ',
              card: wrongTypeCard,
            },
            {
              id: 'rec-dup',
              senderKey: 'sender-3',
              senderName: 'Brak karty',
            },
          ],
        },
      ],
      profile
    );

    expect(sanitized).toHaveLength(1);
    const coord = sanitized[0];
    expect(coord?.type).toBe('zbiorcze_efekty');
    if (coord?.type === 'zbiorcze_efekty') {
      expect(coord.receivedSubjectCards).toHaveLength(1);
      expect(coord.receivedSubjectCards?.[0]?.card.className).toBe('7C');
      expect(coord.receivedSubjectCards?.[0]?.senderName).toBe('Marek Nauczyciel');
    }
  });
});
