import { DOCUMENT_TYPE_LABELS, ReportDocument } from '../types/reports';

const PLACEHOLDER_CLASS_VALUES = new Set(['brak', 'niedotyczy', '-', '—']);

const ROMAN_GRADE_VALUES: Record<string, number> = {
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

const ARABIC_CLASS_REGEX = /^(\d{1,3})\s*(.*)$/;
const ROMAN_CLASS_REGEX =
  /^(xii|xi|x|ix|viii|vii|vi|iv|v|iii|ii|i)(?=$|[\s\-./]|[a-zA-Z](?:$|[\s\-./0-9]))(.*)$/i;

export interface ClassSortKey {
  isEmpty: boolean;
  grade: number | null;
  isRoman: boolean;
  section: string;
  normalized: string;
  raw: string;
}

function stripClassPrefix(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:klasy|klasa|kl\.?)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isEmptyOrPlaceholderClass(raw: string): boolean {
  const compact = stripClassPrefix(raw).replace(/\s+/g, '').toLowerCase();
  return !compact || PLACEHOLDER_CLASS_VALUES.has(compact);
}

export function parseClassSortKey(raw: string): ClassSortKey {
  const cleaned = stripClassPrefix(raw);
  const compactForPlaceholder = cleaned.replace(/\s+/g, '').toLowerCase();
  if (!compactForPlaceholder || PLACEHOLDER_CLASS_VALUES.has(compactForPlaceholder)) {
    return {
      isEmpty: true,
      grade: null,
      isRoman: false,
      section: '',
      normalized: '',
      raw: raw.trim(),
    };
  }

  const arabicMatch = cleaned.match(ARABIC_CLASS_REGEX);
  if (arabicMatch) {
    const grade = Number.parseInt(arabicMatch[1] ?? '', 10);
    const section = (arabicMatch[2] ?? '').replace(/^[\s\-./]+/, '').trim();
    return {
      isEmpty: false,
      grade: Number.isFinite(grade) ? grade : null,
      isRoman: false,
      section,
      normalized: cleaned,
      raw: raw.trim(),
    };
  }

  const romanMatch = cleaned.match(ROMAN_CLASS_REGEX);
  if (romanMatch) {
    const romanToken = (romanMatch[1] ?? '').toLowerCase();
    const grade = ROMAN_GRADE_VALUES[romanToken] ?? null;
    if (grade !== null) {
      const section = (romanMatch[2] ?? '').replace(/^[\s\-./]+/, '').trim();
      return {
        isEmpty: false,
        grade,
        isRoman: true,
        section,
        normalized: cleaned,
        raw: raw.trim(),
      };
    }
  }

  return {
    isEmpty: false,
    grade: null,
    isRoman: false,
    section: '',
    normalized: cleaned,
    raw: raw.trim(),
  };
}

export function compareClassNames(a: string, b: string): number {
  const keyA = parseClassSortKey(a);
  const keyB = parseClassSortKey(b);

  if (keyA.isEmpty && keyB.isEmpty) return 0;
  if (keyA.isEmpty) return 1;
  if (keyB.isEmpty) return -1;

  if (keyA.grade !== null && keyB.grade !== null) {
    if (keyA.grade !== keyB.grade) {
      return keyA.grade - keyB.grade;
    }
    const bySection = keyA.section.localeCompare(keyB.section, 'pl', {
      numeric: true,
      sensitivity: 'base',
    });
    if (bySection !== 0) {
      return bySection;
    }
    if (keyA.isRoman !== keyB.isRoman) {
      return Number(keyA.isRoman) - Number(keyB.isRoman);
    }
  } else if (keyA.grade !== null) {
    return -1;
  } else if (keyB.grade !== null) {
    return 1;
  }

  const byNormalized = keyA.normalized.localeCompare(keyB.normalized, 'pl', {
    numeric: true,
    sensitivity: 'base',
  });
  if (byNormalized !== 0) {
    return byNormalized;
  }

  return keyA.raw.localeCompare(keyB.raw, 'pl', {
    numeric: true,
    sensitivity: 'base',
  });
}

export function sortClassNames(classes: string[]): string[] {
  return [...classes].sort(compareClassNames);
}

export function getDocumentClassName(doc: ReportDocument): string {
  switch (doc.type) {
    case 'efekty_nauczania':
    case 'uzasadnienie_nieklasyfikowania':
    case 'uzasadnienie_ndst':
    case 'opinia_funkcjonowania_ucznia':
      return isEmptyOrPlaceholderClass(doc.className) ? '' : doc.className.trim();
    case 'karta_informacyjna':
      return isEmptyOrPlaceholderClass(doc.homeroomClass) ? '' : doc.homeroomClass.trim();
    case 'podsumowanie_specjalisty':
    case 'zbiorcze_efekty':
    case 'protokol_rady_pedagogicznej':
      return '';
  }
}

export function compareDocumentsByClass(a: ReportDocument, b: ReportDocument): number {
  const classA = getDocumentClassName(a);
  const classB = getDocumentClassName(b);

  if (classA && !classB) return -1;
  if (!classA && classB) return 1;

  if (classA && classB) {
    const byClass = compareClassNames(classA, classB);
    if (byClass !== 0) return byClass;
  }

  const titleA = (a.title || DOCUMENT_TYPE_LABELS[a.type]).trim();
  const titleB = (b.title || DOCUMENT_TYPE_LABELS[b.type]).trim();
  const byTitle = titleA.localeCompare(titleB, 'pl', {
    numeric: true,
    sensitivity: 'base',
  });
  if (byTitle !== 0) return byTitle;

  return a.createdAt.localeCompare(b.createdAt);
}

export function sortDocumentsByClass(docs: ReportDocument[]): ReportDocument[] {
  return [...docs].sort(compareDocumentsByClass);
}
