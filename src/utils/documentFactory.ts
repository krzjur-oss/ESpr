import {
  AppState,
  ClassificationPeriod,
  DOCUMENT_TYPE_LABELS,
  DocumentType,
  EfektyNauczaniaDoc,
  KartaInformacyjnaDoc,
  OpiniaFunkcjonowaniaUczniaDoc,
  PodsumowanieSpecjalistyDoc,
  ProtokolAgendaPoint,
  ProtokolAttachmentRow,
  ProtokolRadyPedagogicznejDoc,
  ReportDocument,
  SPECIALIST_ROLE_LABELS,
  SemesterType,
  SpecialistRole,
  SubjectAssignment,
  TeacherProfile,
  UzasadnienieNdstDoc,
  UzasadnienieNieklasyfikowaniaDoc,
  ZbiorczeEfektyDoc,
  ZbiorczeRow,
} from '../types/reports';
import { compareClassNames, parseClassSortKey, sortClassNames } from './classSorting';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function stripTrailingPercent(raw: string): string {
  return raw.trim().replace(/\s*%+$/g, '').trim();
}

export function formatPercentLabel(raw: string, emptyFallback = '—'): string {
  const cleaned = stripTrailingPercent(raw);
  return cleaned ? `${cleaned}%` : emptyFallback;
}

export function getTodayPolishDate(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function suggestNextSchoolYear(currentYear: string): string {
  const match = currentYear.trim().match(/^(\d{4})\/(\d{4})$/);
  if (match) {
    const start = Number(match[1]) + 1;
    const end = Number(match[2]) + 1;
    return `${start}/${end}`;
  }
  const nowYear = new Date().getFullYear();
  return `${nowYear}/${nowYear + 1}`;
}

const ROMAN_GRADES: Record<string, number> = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
  xi: 11,
  xii: 12,
};

function normalizeClassToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^(?:klasy|klasa|kl\.?)\s*/i, '')
    .replace(/\s+/g, '');
}

function extractGradeNumber(rawClass: string): number | null {
  return parseClassSortKey(rawClass).grade;
}

function parseRangeBound(raw: string): number | null {
  const cleaned = normalizeClassToken(raw);
  if (/^\d{1,2}$/.test(cleaned)) {
    return Number(cleaned);
  }
  if (cleaned in ROMAN_GRADES) {
    return ROMAN_GRADES[cleaned] ?? null;
  }
  return null;
}

export function scoreClassScopeMatch(scope: string, className: string): number {
  const trimmedScope = scope.trim();
  const normClass = normalizeClassToken(className);

  if (!trimmedScope) {
    return 10; // General subject-wide fallback
  }
  if (!normClass) {
    return -1;
  }

  const grade = extractGradeNumber(className);
  const segments = trimmedScope
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let bestScore = -1;

  for (const segment of segments) {
    const normSeg = normalizeClassToken(segment);
    if (!normSeg) continue;

    // 1. Exact class match (e.g. "4a" === "4a")
    if (normSeg === normClass) {
      bestScore = Math.max(bestScore, 1000);
      continue;
    }

    // 2. Exact single grade match (e.g. "4" matches "4a" or "4")
    const exactSingleGrade = parseRangeBound(normSeg);
    if (exactSingleGrade !== null && grade !== null && exactSingleGrade === grade) {
      bestScore = Math.max(bestScore, 800);
      continue;
    }

    // 3. Range match (e.g. "1-4", "1–4", "I-III", "5-8")
    const rangeParts = segment.split(/\s*[-–—]\s*/);
    const rawStart = rangeParts[0];
    const rawEnd = rangeParts[1];
    if (rangeParts.length === 2 && rawStart !== undefined && rawEnd !== undefined && grade !== null) {
      const start = parseRangeBound(rawStart);
      const end = parseRangeBound(rawEnd);
      if (start !== null && end !== null) {
        const min = Math.min(start, end);
        const max = Math.max(start, end);
        if (grade >= min && grade <= max) {
          // Narrower range receives higher specificity
          bestScore = Math.max(bestScore, 600 - (max - min));
          continue;
        }
      }
    }
  }

  return bestScore;
}

export function findSubjectAssignment(
  profile: TeacherProfile,
  subject: string,
  className?: string
): SubjectAssignment | undefined {
  const normalized = subject.trim().toLowerCase();
  if (!normalized) return undefined;
  const candidates = (profile.subjectAssignments ?? []).filter(
    (item) => item.subject.trim().toLowerCase() === normalized
  );
  if (candidates.length === 0) return undefined;

  const trimmedClass = className?.trim() ?? '';
  if (!trimmedClass) {
    if (candidates.length === 1) return candidates[0];
    return candidates.find((item) => !item.classScope?.trim());
  }

  let bestItem: SubjectAssignment | undefined;
  let bestScore = -1;
  for (const item of candidates) {
    const score = scoreClassScopeMatch(item.classScope ?? '', trimmedClass);
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }
  return bestScore >= 0 ? bestItem : undefined;
}

export interface DefaultSchoolYearInfo {
  schoolYear: string;
  defaultSemester: SemesterType;
  periodPreset: 'sem1' | 'sem2';
  periodText: string;
}

export interface SemesterPeriodTexts {
  schoolYear: string;
  sem1: string;
  sem2: string;
}

export function getSemesterPeriodTexts(schoolYear?: string, fallbackDate: Date = new Date()): SemesterPeriodTexts {
  const match = schoolYear?.trim().match(/^(\d{4})\s*\/\s*(\d{4})$/);
  if (match && match[1] && match[2]) {
    const startYear = match[1];
    const endYear = match[2];
    return {
      schoolYear: `${startYear}/${endYear}`,
      sem1: `01.09.${startYear} – 31.01.${endYear}`,
      sem2: `01.02.${endYear} – 30.06.${endYear}`,
    };
  }
  const year = fallbackDate.getFullYear();
  const month = fallbackDate.getMonth();
  const startYear = month >= 8 ? year : year - 1;
  const endYear = startYear + 1;
  return {
    schoolYear: `${startYear}/${endYear}`,
    sem1: `01.09.${startYear} – 31.01.${endYear}`,
    sem2: `01.02.${endYear} – 30.06.${endYear}`,
  };
}

export function getDefaultSchoolYearInfo(date: Date = new Date()): DefaultSchoolYearInfo {
  const month = date.getMonth(); // 0 = styczeń, 8 = wrzesień
  const isFirstSemester = month >= 8 || month === 0; // wrzesień–styczeń
  const periods = getSemesterPeriodTexts(undefined, date);

  return {
    schoolYear: periods.schoolYear,
    defaultSemester: isFirstSemester ? 'I' : 'II',
    periodPreset: isFirstSemester ? 'sem1' : 'sem2',
    periodText: isFirstSemester ? periods.sem1 : periods.sem2,
  };
}

export function createDefaultProfile(date: Date = new Date()): TeacherProfile {
  const yearInfo = getDefaultSchoolYearInfo(date);
  return {
    senderId: createId(),
    fullName: '',
    schoolName: '',
    schoolYear: yearInfo.schoolYear,
    defaultSemester: yearInfo.defaultSemester,
    periodPreset: yearInfo.periodPreset,
    periodText: yearInfo.periodText,
    homeroomClass: '',
    classesList: [],
    subjectsList: ['Matematyka'],
    subjectAssignments: [
      {
        id: createId(),
        subject: 'Matematyka',
        classScope: '',
        programNumber: '',
        textbookNumber: '',
        textbookTitle: '',
      },
    ],
    signatureDate: getTodayPolishDate(),
  };
}

export function createEfektyNauczaniaDoc(
  profile: TeacherProfile,
  overrides?: Partial<EfektyNauczaniaDoc>
): EfektyNauczaniaDoc {
  const now = new Date().toISOString();
  const subject =
    overrides?.subject ??
    profile.subjectAssignments?.[0]?.subject ??
    profile.subjectsList[0] ??
    '';
  const className = overrides?.className ?? profile.classesList[0] ?? '';
  const assignment = findSubjectAssignment(profile, subject, className);
  const titleParts = [subject || 'Przedmiot', className ? `kl. ${className}` : ''].filter(Boolean);

  return {
    id: createId(),
    type: 'efekty_nauczania',
    title:
      overrides?.title ??
      (titleParts.length > 0 ? titleParts.join(' · ') : DOCUMENT_TYPE_LABELS.efekty_nauczania),
    createdAt: now,
    updatedAt: now,
    schoolName: profile.schoolName,
    schoolYear: profile.schoolYear,
    semester: profile.defaultSemester,
    teacherName: profile.fullName,
    subject,
    programNumber: assignment?.programNumber ?? '',
    textbookNumber: assignment?.textbookNumber ?? '',
    textbookTitle: assignment?.textbookTitle ?? '',
    className,
    curriculumStatus: 'na_biezaco',
    curriculumScope: '',
    curriculumNotes: '',
    failingGradesCount: '0',
    excellentGradesCount: '0',
    gradesNotes: '',
    individualPathNotApplicable: true,
    individualPathSummary: '',
    competitionsNone: false,
    competitionsDetails: '',
    educationalTrips: '',
    preventiveProgram: '',
    previousConclusionsStatus: '',
    futureConclusions: '',
    signatureDate: profile.signatureDate || getTodayPolishDate(),
    isLocked: false,
    ...overrides,
  };
}

export function createZbiorczeEfektyDoc(
  profile: TeacherProfile,
  mode: 'przedmiotowy' | 'wczesnoszkolna' = 'przedmiotowy',
  schoolYearOverride?: string
): ZbiorczeEfektyDoc {
  const now = new Date().toISOString();
  const defaultSubject =
    profile.subjectAssignments?.[0]?.subject ?? profile.subjectsList[0] ?? '';
  return {
    id: createId(),
    type: 'zbiorcze_efekty',
    title:
      mode === 'wczesnoszkolna'
        ? 'Sprawozdanie zbiorcze · Edukacja wczesnoszkolna'
        : `Sprawozdanie zbiorcze · ${defaultSubject || 'Zespół przedmiotowy'}`,
    createdAt: now,
    updatedAt: now,
    schoolName: profile.schoolName,
    schoolYear: schoolYearOverride ?? profile.schoolYear,
    semester: profile.defaultSemester,
    coordinatorName: profile.fullName,
    subjectOrStage:
      mode === 'wczesnoszkolna'
        ? 'Edukacja wczesnoszkolna (klasy I–III)'
        : defaultSubject,
    mode,
    rows: [
      {
        id: createId(),
        className: profile.classesList[0] || '',
        teacherName: profile.fullName,
        curriculumStatus: 'na_biezaco',
        curriculumDetails: '',
        failingCount: '0',
        excellentCount: '0',
        notes: '',
      },
    ],
    receivedSubjectCards: [],
    earlyEdWeakAreas: '',
    earlyEdStrongAreas: '',
    achievements: '',
    educationalTrips: '',
    preventiveProgram: '',
    previousConclusionsStatus: '',
    futureConclusions: '',
    signatureDate: profile.signatureDate || getTodayPolishDate(),
    isLocked: false,
  };
}

export function createKartaInformacyjnaDoc(
  profile: TeacherProfile,
  schoolYearOverride?: string
): KartaInformacyjnaDoc {
  const now = new Date().toISOString();
  const subjects =
    profile.subjectAssignments?.length > 0
      ? profile.subjectAssignments.map((a) => a.subject)
      : profile.subjectsList;

  return {
    id: createId(),
    type: 'karta_informacyjna',
    title: `Karta informacyjna · ${profile.periodText || 'okres rozliczeniowy'}`,
    createdAt: now,
    updatedAt: now,
    schoolName: profile.schoolName,
    schoolYear: schoolYearOverride ?? profile.schoolYear,
    teacherName: profile.fullName,
    period: profile.periodText,
    totalHours: '',
    homeroomClass: profile.homeroomClass,
    subjectHours:
      subjects.length > 0
        ? subjects.map((s) => ({ id: createId(), subject: s, hours: '' }))
        : [{ id: createId(), subject: '', hours: '' }],
    qualificationsStudies: '',
    qualificationsWorkshops: '',
    qualificationsMethodical: '',
    studentAchievements: '',
    tripsOrganization: '',
    didacticBaseEnrichment: '',
    statutoryActivities: '',
    directorTasks: [{ id: createId(), taskType: '', results: '', conclusions: '' }],
    teacherInitiativeTasks: [{ id: createId(), taskType: '', results: '', conclusions: '' }],
    signatureDate: profile.signatureDate || getTodayPolishDate(),
    isLocked: false,
  };
}

export function createPodsumowanieSpecjalistyDoc(
  profile: TeacherProfile,
  role: SpecialistRole = 'pedagog_psycholog',
  schoolYearOverride?: string
): PodsumowanieSpecjalistyDoc {
  const now = new Date().toISOString();
  return {
    id: createId(),
    type: 'podsumowanie_specjalisty',
    title: SPECIALIST_ROLE_LABELS[role],
    createdAt: now,
    updatedAt: now,
    schoolName: profile.schoolName,
    schoolYear: schoolYearOverride ?? profile.schoolYear,
    semester: 'II',
    role,
    specialistName: profile.fullName,
    studentInfo: '',
    plannedTasks: '',
    tasksRealization: '',
    effects: '',
    conclusions: '',
    preventiveProgram: '',
    previousConclusionsStatus: '',
    futureConclusions: '',
    signatureDate: profile.signatureDate || getTodayPolishDate(),
    isLocked: false,
  };
}

export function createUzasadnienieNieklasyfikowaniaDoc(
  profile: TeacherProfile,
  classificationPeriod: ClassificationPeriod = 'srodroczne',
  schoolYearOverride?: string
): UzasadnienieNieklasyfikowaniaDoc {
  const now = new Date().toISOString();
  const subject =
    profile.subjectAssignments?.[0]?.subject ?? profile.subjectsList[0] ?? '';
  const className = profile.classesList[0] ?? '';
  const periodLabel = classificationPeriod === 'roczne' ? 'roczne' : 'I półrocze';

  return {
    id: createId(),
    type: 'uzasadnienie_nieklasyfikowania',
    title: `Uzasadnienie NKL (${periodLabel}) · ${subject || 'Przedmiot'}`,
    createdAt: now,
    updatedAt: now,
    schoolName: profile.schoolName,
    schoolYear: schoolYearOverride ?? profile.schoolYear,
    classificationPeriod,
    attachmentNumber: '',
    studentName: '',
    className,
    subject,
    teacherName: profile.fullName,
    absencePercent: '',
    additionalJustification: '',
    signatureDate: profile.signatureDate || getTodayPolishDate(),
    isLocked: false,
  };
}

export function createUzasadnienieNdstDoc(
  profile: TeacherProfile,
  classificationPeriod: ClassificationPeriod = 'srodroczne',
  schoolYearOverride?: string
): UzasadnienieNdstDoc {
  const now = new Date().toISOString();
  const subject =
    profile.subjectAssignments?.[0]?.subject ?? profile.subjectsList[0] ?? '';
  const className = profile.classesList[0] ?? '';
  const periodLabel = classificationPeriod === 'roczne' ? 'roczna' : 'I półrocze';

  return {
    id: createId(),
    type: 'uzasadnienie_ndst',
    title: `Uzasadnienie NDST (${periodLabel}) · ${subject || 'Przedmiot'}`,
    createdAt: now,
    updatedAt: now,
    schoolName: profile.schoolName,
    schoolYear: schoolYearOverride ?? profile.schoolYear,
    classificationPeriod,
    attachmentNumber: '',
    studentName: '',
    className,
    subject,
    teacherName: profile.fullName,
    educationStage: 'drugiego etapu kształcenia',
    curriculumGaps: '',
    observations: [],
    teacherActions: [],
    improvementScheduleWhen: '',
    improvementScheduleForm: '',
    additionalTasksExamples: '',
    additionalTasksCompleted: '',
    remedialClassesWhat: '',
    remedialClassesAttended: '',
    remedialClassesNotAttendedReason: '',
    parentsNotifiedDate: '',
    parentsInstructedDate: '',
    pedagogueNotifiedDate: '',
    otherTeacherActionsText: '',
    parentsCooperation: '',
    nextSemesterActions: [],
    nextSemesterOtherText: '',
    signatureDate: profile.signatureDate || getTodayPolishDate(),
    isLocked: false,
  };
}

export function buildProtokolTitle(doc: {
  protocolNumber: string;
  schoolYear: string;
  meetingType: string;
}): string {
  const nr = doc.protocolNumber.trim();
  const year = doc.schoolYear.trim();
  const nrPart = nr && year ? `Protokół nr ${nr}/${year}` : nr ? `Protokół nr ${nr}` : 'Protokół RP';
  const type = doc.meetingType.trim();
  return type ? `${nrPart} · z ${type} posiedzenia RP` : `${nrPart} · posiedzenie Rady Pedagogicznej`;
}

export function createDefaultProtokolAgendaPoints(): ProtokolAgendaPoint[] {
  return [
    {
      id: createId(),
      title: '',
      summary: '',
      hasResolution: true,
      resolutionNumber: '',
      resolutionTopic: '',
      voteFor: '',
      voteAgainst: '',
      voteAbstained: '',
      resolutionAttachmentNo: '2',
    },
    {
      id: createId(),
      title: '',
      summary: '',
      hasResolution: false,
      resolutionNumber: '',
      resolutionTopic: '',
      voteFor: '',
      voteAgainst: '',
      voteAbstained: '',
      resolutionAttachmentNo: '',
    },
  ];
}

export function createDefaultProtokolAttachments(): ProtokolAttachmentRow[] {
  return [
    {
      id: createId(),
      description: 'Lista obecności członków Rady Pedagogicznej.',
    },
    {
      id: createId(),
      description: '',
    },
  ];
}

export function createProtokolRadyPedagogicznejDoc(
  profile: TeacherProfile,
  schoolYearOverride?: string
): ProtokolRadyPedagogicznejDoc {
  const now = new Date().toISOString();
  const schoolYear = schoolYearOverride ?? profile.schoolYear;
  const protocolNumber = '';
  const meetingType = '';

  return {
    id: createId(),
    type: 'protokol_rady_pedagogicznej',
    title: buildProtokolTitle({ protocolNumber, schoolYear, meetingType }),
    createdAt: now,
    updatedAt: now,
    schoolName: profile.schoolName,
    schoolYear,
    protocolNumber,
    meetingType,
    schoolAddress: '',
    meetingDate: '',
    startTime: '',
    endTime: '',
    meetingPlace: '',
    chairpersonName: '',
    recorderName: profile.fullName,
    membersCount: '',
    presentCount: '',
    absentCount: '',
    quorumStatus: 'osiagnieto',
    openingPointTitle: 'Otwarcie zebrania i przyjęcie porządku obrad.',
    openingAgendaChanges: '',
    agendaVoteFor: '',
    agendaVoteAgainst: '',
    agendaVoteAbstained: '',
    agendaPoints: createDefaultProtokolAgendaPoints(),
    freeMotionsTitle: 'Wolne wnioski i podsumowanie obrad.',
    freeMotionsNotes: '',
    closingTitle: 'Zakończenie zebrania.',
    closingTime: '',
    attachments: createDefaultProtokolAttachments(),
    signatureDate: profile.signatureDate || getTodayPolishDate(),
    isLocked: false,
  };
}

export function createDocumentByType(
  type: DocumentType,
  profile: TeacherProfile,
  options?: {
    specialistRole?: SpecialistRole;
    coordinatorMode?: 'przedmiotowy' | 'wczesnoszkolna';
    classificationPeriod?: ClassificationPeriod;
    schoolYear?: string;
  }
): ReportDocument {
  switch (type) {
    case 'efekty_nauczania':
      return createEfektyNauczaniaDoc(
        profile,
        options?.schoolYear ? { schoolYear: options.schoolYear } : undefined
      );
    case 'zbiorcze_efekty':
      return createZbiorczeEfektyDoc(
        profile,
        options?.coordinatorMode ?? 'przedmiotowy',
        options?.schoolYear
      );
    case 'karta_informacyjna':
      return createKartaInformacyjnaDoc(profile, options?.schoolYear);
    case 'podsumowanie_specjalisty':
      return createPodsumowanieSpecjalistyDoc(
        profile,
        options?.specialistRole ?? 'pedagog_psycholog',
        options?.schoolYear
      );
    case 'uzasadnienie_nieklasyfikowania':
      return createUzasadnienieNieklasyfikowaniaDoc(
        profile,
        options?.classificationPeriod ?? 'srodroczne',
        options?.schoolYear
      );
    case 'uzasadnienie_ndst':
      return createUzasadnienieNdstDoc(
        profile,
        options?.classificationPeriod ?? 'srodroczne',
        options?.schoolYear
      );
    case 'protokol_rady_pedagogicznej':
      return createProtokolRadyPedagogicznejDoc(profile, options?.schoolYear);
    case 'opinia_funkcjonowania_ucznia':
      return createOpiniaFunkcjonowaniaUczniaDoc(profile, options?.schoolYear);
  }
}

export const DEFAULT_OPINIA_BASIS =
  'Obserwacje funkcjonowania ucznia na zajęciach edukacyjnych i w środowisku szkolnym, analiza szkolnej dokumentacji (np. arkuszy obserwacji, prac ucznia, dziennika), rozmowy z rodzicami/opiekunami prawnymi oraz ustalenia nauczycieli i specjalistów pracujących z uczniem.';

export const DEFAULT_OPINIA_HOME_LIFE = 'Brak danych potwierdzonych w szkole';

export function buildOpiniaTitle(doc: {
  studentName: string;
  className: string;
}): string {
  const student = doc.studentName.trim();
  const cls = doc.className.trim();
  if (student) {
    return `Opinia o funkcjonowaniu ucznia · ${student}${cls ? ` (${cls})` : ''}`;
  }
  return `Opinia o funkcjonowaniu ucznia${cls ? ` · kl. ${cls}` : ''}`;
}

export function createOpiniaFunkcjonowaniaUczniaDoc(
  profile: TeacherProfile,
  schoolYearOverride?: string
): OpiniaFunkcjonowaniaUczniaDoc {
  const now = new Date().toISOString();
  const schoolYear = schoolYearOverride?.trim() || profile.schoolYear;
  const className = profile.homeroomClass || profile.classesList[0] || '';
  const signatureDate = profile.signatureDate || getTodayPolishDate();
  return {
    id: createId(),
    type: 'opinia_funkcjonowania_ucznia',
    title: buildOpiniaTitle({ studentName: '', className }),
    createdAt: now,
    updatedAt: now,
    schoolName: profile.schoolName,
    schoolYear,
    teacherName: profile.fullName,
    issuePlaceAndDate: signatureDate,
    recipientAcknowledgement: '',
    studentName: '',
    className,
    opinionPurpose: '',
    opinionBasis: DEFAULT_OPINIA_BASIS,
    attachWopfu: false,
    attachRewalidacja: false,
    learningStrengths: '',
    learningDifficulties: '',
    tasksStrengths: '',
    tasksDifficulties: '',
    communicationStrengths: '',
    communicationDifficulties: '',
    motorStrengths: '',
    motorDifficulties: '',
    selfCareStrengths: '',
    selfCareDifficulties: '',
    homeLifeNotes: DEFAULT_OPINIA_HOME_LIFE,
    socialStrengths: '',
    socialDifficulties: '',
    supportFormsAndScope: '',
    supportPeriod: '',
    supportEffects: '',
    futureConclusions: '',
    signatureDate,
    isLocked: false,
  };
}

export function duplicateDocument(doc: ReportDocument): ReportDocument {
  const now = new Date().toISOString();
  const clone = JSON.parse(JSON.stringify(doc)) as ReportDocument;
  clone.id = createId();
  clone.title = `${doc.title} (kopia)`;
  clone.createdAt = now;
  clone.updatedAt = now;
  clone.isLocked = false;
  return clone;
}

function buildNklTitle(doc: {
  classificationPeriod: ClassificationPeriod;
  studentName: string;
  subject: string;
  className: string;
}): string {
  const periodLabel = doc.classificationPeriod === 'roczne' ? 'roczne' : 'I półrocze';
  const student = doc.studentName.trim();
  const subj = doc.subject.trim();
  const cls = doc.className.trim();
  const detail = student
    ? `${student}${cls ? ` (${cls})` : ''}`
    : [subj || 'Przedmiot', cls ? `kl. ${cls}` : ''].filter(Boolean).join(' · ');
  return `Uzasadnienie NKL (${periodLabel}) · ${detail}`;
}

function buildNdstTitle(doc: {
  classificationPeriod: ClassificationPeriod;
  studentName: string;
  subject: string;
  className: string;
}): string {
  const periodLabel = doc.classificationPeriod === 'roczne' ? 'roczna' : 'I półrocze';
  const student = doc.studentName.trim();
  const subj = doc.subject.trim();
  const cls = doc.className.trim();
  const detail = student
    ? `${student}${cls ? ` (${cls})` : ''}`
    : [subj || 'Przedmiot', cls ? `kl. ${cls}` : ''].filter(Boolean).join(' · ');
  return `Uzasadnienie NDST (${periodLabel}) · ${detail}`;
}

export function clearDocumentFields(doc: ReportDocument, profile: TeacherProfile): ReportDocument {
  const now = new Date().toISOString();

  switch (doc.type) {
    case 'efekty_nauczania':
      return {
        ...doc,
        updatedAt: now,
        isLocked: false,
        curriculumStatus: 'na_biezaco',
        curriculumScope: '',
        curriculumNotes: '',
        failingGradesCount: '0',
        excellentGradesCount: '0',
        gradesNotes: '',
        individualPathNotApplicable: true,
        individualPathSummary: '',
        competitionsNone: false,
        competitionsDetails: '',
        educationalTrips: '',
        preventiveProgram: '',
        previousConclusionsStatus: '',
        futureConclusions: '',
      };

    case 'zbiorcze_efekty':
      return {
        ...doc,
        updatedAt: now,
        isLocked: false,
        rows: [
          {
            id: createId(),
            className: doc.rows[0]?.className || profile.classesList[0] || '',
            teacherName: doc.coordinatorName || profile.fullName,
            curriculumStatus: 'na_biezaco',
            curriculumDetails: '',
            failingCount: '0',
            excellentCount: '0',
            notes: '',
          },
        ],
        receivedSubjectCards: [],
        earlyEdWeakAreas: '',
        earlyEdStrongAreas: '',
        achievements: '',
        educationalTrips: '',
        preventiveProgram: '',
        previousConclusionsStatus: '',
        futureConclusions: '',
      };

    case 'karta_informacyjna':
      return {
        ...doc,
        updatedAt: now,
        isLocked: false,
        totalHours: '',
        subjectHours:
          doc.subjectHours.length > 0
            ? doc.subjectHours.map((item) => ({
                id: item.id || createId(),
                subject: item.subject,
                hours: '',
              }))
            : [{ id: createId(), subject: '', hours: '' }],
        qualificationsStudies: '',
        qualificationsWorkshops: '',
        qualificationsMethodical: '',
        studentAchievements: '',
        tripsOrganization: '',
        didacticBaseEnrichment: '',
        statutoryActivities: '',
        directorTasks: [{ id: createId(), taskType: '', results: '', conclusions: '' }],
        teacherInitiativeTasks: [{ id: createId(), taskType: '', results: '', conclusions: '' }],
      };

    case 'podsumowanie_specjalisty':
      return {
        ...doc,
        updatedAt: now,
        isLocked: false,
        plannedTasks: '',
        tasksRealization: '',
        effects: '',
        conclusions: '',
        preventiveProgram: '',
        previousConclusionsStatus: '',
        futureConclusions: '',
      };

    case 'uzasadnienie_nieklasyfikowania':
      return {
        ...doc,
        updatedAt: now,
        isLocked: false,
        attachmentNumber: '',
        absencePercent: '',
        additionalJustification: '',
      };

    case 'uzasadnienie_ndst':
      return {
        ...doc,
        updatedAt: now,
        isLocked: false,
        attachmentNumber: '',
        curriculumGaps: '',
        observations: [],
        teacherActions: [],
        improvementScheduleWhen: '',
        improvementScheduleForm: '',
        additionalTasksExamples: '',
        additionalTasksCompleted: '',
        remedialClassesWhat: '',
        remedialClassesAttended: '',
        remedialClassesNotAttendedReason: '',
        parentsNotifiedDate: '',
        parentsInstructedDate: '',
        pedagogueNotifiedDate: '',
        otherTeacherActionsText: '',
        parentsCooperation: '',
        nextSemesterActions: [],
        nextSemesterOtherText: '',
      };

    case 'protokol_rady_pedagogicznej':
      return {
        ...doc,
        updatedAt: now,
        isLocked: false,
        title: buildProtokolTitle({
          protocolNumber: '',
          schoolYear: doc.schoolYear,
          meetingType: doc.meetingType,
        }),
        protocolNumber: '',
        meetingDate: '',
        startTime: '',
        endTime: '',
        presentCount: '',
        absentCount: '',
        quorumStatus: 'osiagnieto',
        openingPointTitle: doc.openingPointTitle || 'Otwarcie zebrania i przyjęcie porządku obrad.',
        openingAgendaChanges: '',
        agendaVoteFor: '',
        agendaVoteAgainst: '',
        agendaVoteAbstained: '',
        agendaPoints: createDefaultProtokolAgendaPoints(),
        freeMotionsTitle: doc.freeMotionsTitle || 'Wolne wnioski i podsumowanie obrad.',
        freeMotionsNotes: '',
        closingTitle: doc.closingTitle || 'Zakończenie zebrania.',
        closingTime: '',
        attachments: createDefaultProtokolAttachments(),
      };

    case 'opinia_funkcjonowania_ucznia':
      return {
        ...doc,
        updatedAt: now,
        isLocked: false,
        title: buildOpiniaTitle({
          studentName: doc.studentName,
          className: doc.className,
        }),
        recipientAcknowledgement: '',
        opinionPurpose: '',
        opinionBasis: DEFAULT_OPINIA_BASIS,
        attachWopfu: false,
        attachRewalidacja: false,
        learningStrengths: '',
        learningDifficulties: '',
        tasksStrengths: '',
        tasksDifficulties: '',
        communicationStrengths: '',
        communicationDifficulties: '',
        motorStrengths: '',
        motorDifficulties: '',
        selfCareStrengths: '',
        selfCareDifficulties: '',
        homeLifeNotes: DEFAULT_OPINIA_HOME_LIFE,
        socialStrengths: '',
        socialDifficulties: '',
        supportFormsAndScope: '',
        supportPeriod: '',
        supportEffects: '',
        futureConclusions: '',
      };
  }
}

export function cloneDocumentsForNewSchoolYear(
  sourceDocs: ReportDocument[],
  options: {
    targetYear: string;
    targetSemester: SemesterType;
    mode: 'clean_base' | 'full_copy';
    carryOverConclusions: boolean;
  },
  profile: TeacherProfile
): ReportDocument[] {
  const now = new Date().toISOString();
  const signatureDate = profile.signatureDate || getTodayPolishDate();

  return sourceDocs.map((source) => {
    const clone = JSON.parse(JSON.stringify(source)) as ReportDocument;
    clone.id = createId();
    clone.createdAt = now;
    clone.updatedAt = now;
    clone.isLocked = false;
    clone.schoolYear = options.targetYear.trim() || profile.schoolYear;
    clone.signatureDate = signatureDate;

    if (clone.type === 'efekty_nauczania') {
      clone.semester = options.targetSemester;
      const assignment = findSubjectAssignment(profile, clone.subject, clone.className);
      if (assignment) {
        if (assignment.programNumber) clone.programNumber = assignment.programNumber;
        if (assignment.textbookNumber) clone.textbookNumber = assignment.textbookNumber;
        if (assignment.textbookTitle) clone.textbookTitle = assignment.textbookTitle;
      }

      if (options.mode === 'clean_base') {
        const prevFuture = clone.futureConclusions.trim();
        clone.curriculumStatus = 'na_biezaco';
        clone.curriculumScope = '';
        clone.curriculumNotes = '';
        clone.failingGradesCount = '0';
        clone.excellentGradesCount = '0';
        clone.gradesNotes = '';
        clone.individualPathNotApplicable = true;
        clone.individualPathSummary = '';
        clone.competitionsNone = false;
        clone.competitionsDetails = '';
        clone.educationalTrips = '';
        clone.preventiveProgram = '';
        clone.previousConclusionsStatus =
          options.carryOverConclusions && prevFuture ? prevFuture : '';
        clone.futureConclusions = '';
      }
      return clone;
    }

    if (clone.type === 'zbiorcze_efekty') {
      clone.semester = options.targetSemester;
      if (options.mode === 'clean_base') {
        const prevFuture = clone.futureConclusions.trim();
        clone.rows = clone.rows.map((row) => ({
          ...row,
          id: createId(),
          curriculumStatus: 'na_biezaco',
          curriculumDetails: '',
          failingCount: '0',
          excellentCount: '0',
          notes: '',
        }));
        clone.receivedSubjectCards = [];
        clone.earlyEdWeakAreas = '';
        clone.earlyEdStrongAreas = '';
        clone.achievements = '';
        clone.educationalTrips = '';
        clone.preventiveProgram = '';
        clone.previousConclusionsStatus =
          options.carryOverConclusions && prevFuture ? prevFuture : '';
        clone.futureConclusions = '';
      } else if (Array.isArray(clone.receivedSubjectCards)) {
        clone.receivedSubjectCards = clone.receivedSubjectCards.map((entry) => ({
          ...entry,
          id: createId(),
          card: {
            ...entry.card,
            id: createId(),
          },
        }));
      }
      return clone;
    }

    if (clone.type === 'karta_informacyjna') {
      if (options.mode === 'clean_base') {
        const periods = getSemesterPeriodTexts(clone.schoolYear);
        const nextPeriod =
          options.targetSemester === 'I' ? periods.sem1 : periods.sem2;
        clone.period = nextPeriod;
        clone.title = `Karta informacyjna · ${nextPeriod}`;
        clone.subjectHours = clone.subjectHours.map((s) => ({
          ...s,
          id: createId(),
        }));
        clone.qualificationsStudies = '';
        clone.qualificationsWorkshops = '';
        clone.qualificationsMethodical = '';
        clone.studentAchievements = '';
        clone.tripsOrganization = '';
        clone.didacticBaseEnrichment = '';
        clone.statutoryActivities = '';
        clone.directorTasks = [{ id: createId(), taskType: '', results: '', conclusions: '' }];
        clone.teacherInitiativeTasks = [
          { id: createId(), taskType: '', results: '', conclusions: '' },
        ];
      }
      return clone;
    }

    if (clone.type === 'podsumowanie_specjalisty') {
      clone.semester = options.targetSemester;
      if (options.mode === 'clean_base') {
        const prevFuture = clone.futureConclusions.trim();
        clone.tasksRealization = '';
        clone.effects = '';
        clone.conclusions = '';
        clone.preventiveProgram = '';
        clone.previousConclusionsStatus =
          options.carryOverConclusions && prevFuture ? prevFuture : '';
        clone.futureConclusions = '';
      }
      return clone;
    }

    if (clone.type === 'uzasadnienie_nieklasyfikowania') {
      const nextPeriod: ClassificationPeriod =
        options.targetSemester === 'II' ? 'roczne' : 'srodroczne';
      clone.classificationPeriod = nextPeriod;
      if (options.mode === 'clean_base') {
        clone.attachmentNumber = '';
        clone.studentName = '';
        clone.absencePercent = '';
        clone.additionalJustification = '';
      }
      clone.title = buildNklTitle(clone);
      return clone;
    }

    if (clone.type === 'uzasadnienie_ndst') {
      const nextPeriod: ClassificationPeriod =
        options.targetSemester === 'II' ? 'roczne' : 'srodroczne';
      clone.classificationPeriod = nextPeriod;
      if (options.mode === 'clean_base') {
        clone.attachmentNumber = '';
        clone.studentName = '';
        clone.curriculumGaps = '';
        clone.observations = [];
        clone.teacherActions = [];
        clone.improvementScheduleWhen = '';
        clone.improvementScheduleForm = '';
        clone.additionalTasksExamples = '';
        clone.additionalTasksCompleted = '';
        clone.remedialClassesWhat = '';
        clone.remedialClassesAttended = '';
        clone.remedialClassesNotAttendedReason = '';
        clone.parentsNotifiedDate = '';
        clone.parentsInstructedDate = '';
        clone.pedagogueNotifiedDate = '';
        clone.otherTeacherActionsText = '';
        clone.parentsCooperation = '';
        clone.nextSemesterActions = [];
        clone.nextSemesterOtherText = '';
      }
      clone.title = buildNdstTitle(clone);
      return clone;
    }

    if (clone.type === 'protokol_rady_pedagogicznej') {
      if (options.mode === 'clean_base') {
        clone.protocolNumber = '';
        clone.meetingDate = '';
        clone.startTime = '';
        clone.endTime = '';
        clone.presentCount = '';
        clone.absentCount = '';
        clone.quorumStatus = 'osiagnieto';
        clone.openingAgendaChanges = '';
        clone.agendaVoteFor = '';
        clone.agendaVoteAgainst = '';
        clone.agendaVoteAbstained = '';
        clone.agendaPoints = createDefaultProtokolAgendaPoints();
        clone.freeMotionsNotes = '';
        clone.closingTime = '';
        clone.attachments = createDefaultProtokolAttachments();
      } else {
        clone.agendaPoints = clone.agendaPoints.map((pt) => ({ ...pt, id: createId() }));
        clone.attachments = clone.attachments.map((att) => ({ ...att, id: createId() }));
      }
      clone.title = buildProtokolTitle(clone);
      return clone;
    }

    // opinia_funkcjonowania_ucznia
    if (options.mode === 'clean_base') {
      clone.issuePlaceAndDate = signatureDate;
      clone.recipientAcknowledgement = '';
      clone.studentName = '';
      clone.opinionPurpose = '';
      clone.opinionBasis = DEFAULT_OPINIA_BASIS;
      clone.attachWopfu = false;
      clone.attachRewalidacja = false;
      clone.learningStrengths = '';
      clone.learningDifficulties = '';
      clone.tasksStrengths = '';
      clone.tasksDifficulties = '';
      clone.communicationStrengths = '';
      clone.communicationDifficulties = '';
      clone.motorStrengths = '';
      clone.motorDifficulties = '';
      clone.selfCareStrengths = '';
      clone.selfCareDifficulties = '';
      clone.homeLifeNotes = DEFAULT_OPINIA_HOME_LIFE;
      clone.socialStrengths = '';
      clone.socialDifficulties = '';
      clone.supportFormsAndScope = '';
      clone.supportPeriod = '';
      clone.supportEffects = '';
      clone.futureConclusions = '';
    }
    clone.title = buildOpiniaTitle(clone);
    return clone;
  });
}

export function getMatchingSubjectCardsForCoordinator(
  allDocs: ReportDocument[],
  target: ZbiorczeEfektyDoc
): EfektyNauczaniaDoc[] {
  return allDocs.filter((d): d is EfektyNauczaniaDoc => {
    if (d.type !== 'efekty_nauczania') return false;
    if (target.schoolYear && d.schoolYear && d.schoolYear !== target.schoolYear) {
      return false;
    }
    if (target.semester && d.semester !== target.semester) {
      return false;
    }
    return true;
  });
}

function buildCoordinatorDedupKey(card: EfektyNauczaniaDoc): string {
  const norm = (val: string) => val.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl-PL');
  return [
    norm(card.schoolYear),
    card.semester,
    norm(card.className),
    norm(card.subject),
    norm(card.teacherName),
  ].join('::');
}

export interface CoordinatorAggregateOptions {
  includeOwnSessionCards?: boolean;
}

export function getCombinedSubjectCardsForCoordinator(
  allDocs: ReportDocument[],
  target: ZbiorczeEfektyDoc,
  options?: CoordinatorAggregateOptions
): {
  cards: EfektyNauczaniaDoc[];
  receivedCardsCount: number;
  ownCardsCount: number;
} {
  const includeOwn = options?.includeOwnSessionCards ?? true;
  const receivedCards = (target.receivedSubjectCards ?? []).map((entry) => entry.card);
  const ownCards = includeOwn ? getMatchingSubjectCardsForCoordinator(allDocs, target) : [];

  const combined: EfektyNauczaniaDoc[] = [];
  const receivedKeys = new Set<string>();
  const receivedIds = new Set<string>();

  for (const card of receivedCards) {
    receivedIds.add(card.id);
    receivedKeys.add(buildCoordinatorDedupKey(card));
    combined.push(card);
  }

  let usedOwnCardsCount = 0;
  for (const card of ownCards) {
    const key = buildCoordinatorDedupKey(card);
    if (receivedIds.has(card.id) || receivedKeys.has(key)) {
      continue;
    }
    combined.push(card);
    usedOwnCardsCount += 1;
  }

  return {
    cards: combined,
    receivedCardsCount: receivedCards.length,
    ownCardsCount: usedOwnCardsCount,
  };
}

const LEADING_BULLET_REGEX = /^(?:[•●◦▪▫‣⁃\-–—*]+\s*)+/;

function cleanEntryLineDisplay(rawLine: string): string {
  return rawLine
    .trim()
    .replace(LEADING_BULLET_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeEntryComparisonKey(displayLine: string): string {
  return displayLine.toLocaleLowerCase('pl-PL');
}

interface MergedCardLinesResult {
  text: string;
  mergedCount: number;
}

function mergeCardFieldLines(
  cards: EfektyNauczaniaDoc[],
  extractField: (card: EfektyNauczaniaDoc) => string,
  options?: { bulletPrefix?: boolean }
): MergedCardLinesResult {
  const groupsMap = new Map<
    string,
    {
      displayText: string;
      classes: string[];
      seenClassKeys: Set<string>;
    }
  >();

  let totalNonEmptyLines = 0;

  for (const card of cards) {
    const rawValue = extractField(card);
    if (!rawValue.trim()) continue;

    const cardClass = card.className.trim();
    const classKey = cardClass.toLocaleLowerCase('pl-PL');
    const rawLines = rawValue.split(/\r?\n/);

    for (const rawLine of rawLines) {
      const cleaned = cleanEntryLineDisplay(rawLine);
      if (!cleaned) continue;

      totalNonEmptyLines++;
      const key = normalizeEntryComparisonKey(cleaned);
      let group = groupsMap.get(key);

      if (!group) {
        group = {
          displayText: cleaned,
          classes: [],
          seenClassKeys: new Set<string>(),
        };
        groupsMap.set(key, group);
      }

      if (cardClass && !group.seenClassKeys.has(classKey)) {
        group.seenClassKeys.add(classKey);
        group.classes.push(cardClass);
      }
    }
  }

  const bullet = options?.bulletPrefix ? '• ' : '';
  const mergedLines: string[] = [];

  for (const group of groupsMap.values()) {
    const sortedClasses = sortClassNames(group.classes);
    const classPrefix = sortedClasses.length > 0 ? `Kl. ${sortedClasses.join(', ')}: ` : '';
    mergedLines.push(`${bullet}${classPrefix}${group.displayText}`);
  }

  return {
    text: mergedLines.join('\n'),
    mergedCount: Math.max(0, totalNonEmptyLines - groupsMap.size),
  };
}

export interface CoordinatorAggregationResult {
  doc: ZbiorczeEfektyDoc;
  cardsCount: number;
  receivedCardsCount: number;
  ownCardsCount: number;
  mergedDuplicatesCount: number;
}

export function aggregateIntoCoordinatorDocWithStats(
  allDocs: ReportDocument[],
  target: ZbiorczeEfektyDoc,
  options?: CoordinatorAggregateOptions
): CoordinatorAggregationResult {
  const {
    cards: matchingCards,
    receivedCardsCount,
    ownCardsCount,
  } = getCombinedSubjectCardsForCoordinator(allDocs, target, options);

  if (matchingCards.length === 0) {
    return {
      doc: target,
      cardsCount: 0,
      receivedCardsCount: 0,
      ownCardsCount: 0,
      mergedDuplicatesCount: 0,
    };
  }

  const rows: ZbiorczeRow[] = matchingCards
    .map((c) => ({
      id: createId(),
      className: c.className || '—',
      teacherName: c.teacherName || '—',
      curriculumStatus: c.curriculumStatus,
      curriculumDetails: c.curriculumScope || c.curriculumNotes || '',
      failingCount: c.failingGradesCount,
      excellentCount: c.excellentGradesCount,
      notes: c.gradesNotes || '',
    }))
    .sort((a, b) => {
      const byClass = compareClassNames(a.className, b.className);
      if (byClass !== 0) return byClass;
      return a.teacherName.localeCompare(b.teacherName, 'pl', { sensitivity: 'base' });
    });

  const achievementsMerged = mergeCardFieldLines(matchingCards, (c) =>
    !c.competitionsNone ? c.competitionsDetails : ''
  );
  const tripsMerged = mergeCardFieldLines(matchingCards, (c) => c.educationalTrips);
  const preventiveMerged = mergeCardFieldLines(matchingCards, (c) => c.preventiveProgram);
  const prevConclusionsMerged = mergeCardFieldLines(
    matchingCards,
    (c) => c.previousConclusionsStatus
  );
  const futureConclusionsMerged = mergeCardFieldLines(
    matchingCards,
    (c) => c.futureConclusions,
    { bulletPrefix: true }
  );

  const mergedDuplicatesCount =
    achievementsMerged.mergedCount +
    tripsMerged.mergedCount +
    preventiveMerged.mergedCount +
    prevConclusionsMerged.mergedCount +
    futureConclusionsMerged.mergedCount;

  return {
    doc: {
      ...target,
      updatedAt: new Date().toISOString(),
      rows,
      achievements: achievementsMerged.text || target.achievements,
      educationalTrips: tripsMerged.text || target.educationalTrips,
      preventiveProgram: preventiveMerged.text || target.preventiveProgram,
      previousConclusionsStatus:
        prevConclusionsMerged.text || target.previousConclusionsStatus,
      futureConclusions: futureConclusionsMerged.text || target.futureConclusions,
    },
    cardsCount: matchingCards.length,
    receivedCardsCount,
    ownCardsCount,
    mergedDuplicatesCount,
  };
}

export function aggregateIntoCoordinatorDoc(
  allDocs: ReportDocument[],
  target: ZbiorczeEfektyDoc,
  options?: CoordinatorAggregateOptions
): ZbiorczeEfektyDoc {
  return aggregateIntoCoordinatorDocWithStats(allDocs, target, options).doc;
}

export function createInitialAppState(): AppState {
  const profile = createDefaultProfile();
  const starterDoc = createEfektyNauczaniaDoc(profile, {
    subject: 'Matematyka',
    className: '4A',
    title: 'Matematyka · kl. 4A',
  });
  return {
    version: 1,
    profile,
    documents: [starterDoc],
    activeDocumentId: starterDoc.id,
    customWnioski: [],
    customTemplates: [],
    supervisionPackages: [],
    supervisionClassNotes: {},
  };
}
