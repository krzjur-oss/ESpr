import {
  CoordinatorPackageJsonPayload,
  EfektyNauczaniaDoc,
  ReceivedSubjectCardEntry,
  SemesterType,
  TeacherProfile,
  ZbiorczeEfektyDoc,
} from '../types/reports';
import { compareClassNames } from './classSorting';
import { createId } from './documentFactory';
import { triggerJsonDownload } from './download';
import { formatLocalDateTag } from './importLimits';
import { ParsedCoordinatorPackage } from './storage';
import { FieldDiff, buildTeacherKey, compareDocumentFields } from './supervision';

export const MAX_COORDINATOR_BATCH_FILES = 50;
export const MAX_COORDINATOR_BATCH_TOTAL_BYTES = 50 * 1024 * 1024;

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl-PL');
}

function slugifyPolish(text: string): string {
  const map: Record<string, string> = {
    ą: 'a',
    ć: 'c',
    ę: 'e',
    ł: 'l',
    ń: 'n',
    ó: 'o',
    ś: 's',
    ź: 'z',
    ż: 'z',
    Ą: 'a',
    Ć: 'c',
    Ę: 'e',
    Ł: 'l',
    Ń: 'n',
    Ó: 'o',
    Ś: 's',
    Ź: 'z',
    Ż: 'z',
  };
  return text
    .split('')
    .map((c) => map[c] ?? c)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildCoordinatorPackagePayload(
  profile: TeacherProfile,
  cards: EfektyNauczaniaDoc[],
  options: {
    subjectFilter: string;
    schoolYearFilter: string;
    semesterFilter: 'all' | SemesterType;
  }
): CoordinatorPackageJsonPayload {
  const sortedCards = [...cards].sort((a, b) => {
    const byClass = compareClassNames(a.className, b.className);
    if (byClass !== 0) return byClass;
    const bySubj = a.subject.localeCompare(b.subject, 'pl', { sensitivity: 'base' });
    if (bySubj !== 0) return bySubj;
    return a.semester.localeCompare(b.semester, 'pl');
  });

  const teacherKey = buildTeacherKey(profile, sortedCards);

  return {
    app: 'E-Sprawozdania',
    kind: 'coordinator_subject_package',
    version: 1,
    packageId: createId(),
    teacherKey,
    exportedAt: new Date().toISOString(),
    subjectFilter: options.subjectFilter || 'all',
    schoolYearFilter: options.schoolYearFilter || 'all',
    semesterFilter: options.semesterFilter,
    teacherProfileSnapshot: {
      ...profile,
      senderId: profile.senderId || teacherKey,
    },
    documents: sortedCards,
  };
}

export function exportCoordinatorPackageAsJson(
  profile: TeacherProfile,
  cards: EfektyNauczaniaDoc[],
  options: {
    subjectFilter: string;
    schoolYearFilter: string;
    semesterFilter: 'all' | SemesterType;
  }
): { ok: boolean; filename: string; payload: CoordinatorPackageJsonPayload } {
  const payload = buildCoordinatorPackagePayload(profile, cards, options);
  const subjectSlug =
    options.subjectFilter && options.subjectFilter !== 'all'
      ? slugifyPolish(options.subjectFilter) || 'przedmiot'
      : 'wszystkie-przedmioty';
  const teacherSlug = slugifyPolish(profile.fullName || 'nauczyciel') || 'nauczyciel';
  const yearSlug =
    options.schoolYearFilter && options.schoolYearFilter !== 'all'
      ? slugifyPolish(options.schoolYearFilter)
      : 'wszystkie-lata';
  const semSlug = options.semesterFilter === 'all' ? 'sem-1-2' : `sem-${options.semesterFilter}`;
  const dateTag = formatLocalDateTag();
  const filename = `koordynator-${subjectSlug}-${teacherSlug}-${yearSlug}-${semSlug}-${dateTag}.json`;
  const ok = triggerJsonDownload(payload, filename);
  return { ok, filename, payload };
}

export function buildCoordinatorSemanticCardKey(card: EfektyNauczaniaDoc, senderKey?: string): string {
  const owner = normalizeText(senderKey || card.teacherName || '');
  return [
    owner,
    normalizeText(card.schoolYear),
    card.semester,
    normalizeText(card.className),
    normalizeText(card.subject),
  ].join('::');
}

export function buildCoordinatorTeacherNameCardKey(card: EfektyNauczaniaDoc): string {
  return [
    normalizeText(card.teacherName),
    normalizeText(card.schoolYear),
    card.semester,
    normalizeText(card.className),
    normalizeText(card.subject),
  ].join('::');
}

export function collectCoordinatorScopeWarnings(
  card: EfektyNauczaniaDoc,
  targetDoc: ZbiorczeEfektyDoc
): string[] {
  const warnings: string[] = [];
  const targetYear = targetDoc.schoolYear.trim();
  const cardYear = card.schoolYear.trim();
  if (targetYear && cardYear && targetYear !== cardYear) {
    warnings.push(`Inny rok szkolny karty (${cardYear} zamiast ${targetYear})`);
  }
  if (targetDoc.semester && card.semester !== targetDoc.semester) {
    warnings.push(`Inny semestr karty (Semestr ${card.semester} zamiast ${targetDoc.semester})`);
  }
  if (targetDoc.mode === 'przedmiotowy') {
    const targetSubject = normalizeText(targetDoc.subjectOrStage);
    const cardSubject = normalizeText(card.subject);
    if (targetSubject && cardSubject && targetSubject !== cardSubject) {
      warnings.push(
        `Inny przedmiot karty (${card.subject.trim()} zamiast ${targetDoc.subjectOrStage.trim()})`
      );
    }
  }
  return warnings;
}

export interface CoordinatorCardDiffItem {
  key: string;
  incomingEntry: ReceivedSubjectCardEntry;
  existingEntry: ReceivedSubjectCardEntry;
  changes: FieldDiff[];
  scopeWarnings: string[];
  senderKeyChanged: boolean;
}

export interface CoordinatorBatchAnalysis {
  autoAddedEntries: ReceivedSubjectCardEntry[];
  conflicts: CoordinatorCardDiffItem[];
  unchangedCount: number;
  scopeWarningCount: number;
  supersededInBatchCount: number;
}

export function sortReceivedSubjectCards(
  entries: ReceivedSubjectCardEntry[]
): ReceivedSubjectCardEntry[] {
  return [...entries].sort((a, b) => {
    const byClass = compareClassNames(a.card.className, b.card.className);
    if (byClass !== 0) return byClass;
    const bySubj = a.card.subject.localeCompare(b.card.subject, 'pl', { sensitivity: 'base' });
    if (bySubj !== 0) return bySubj;
    const teacherA = a.card.teacherName || a.senderName;
    const teacherB = b.card.teacherName || b.senderName;
    return teacherA.localeCompare(teacherB, 'pl', { sensitivity: 'base' });
  });
}

export function classifyCoordinatorCardBatch(
  targetDoc: ZbiorczeEfektyDoc,
  parsedPackages: ParsedCoordinatorPackage[]
): CoordinatorBatchAnalysis {
  const existingEntries = targetDoc.receivedSubjectCards ?? [];
  const importedAtNow = new Date().toISOString();

  // Map existing entries for fast matching (working copy mutates as same-batch cards arrive)
  const workingById = new Map<string, ReceivedSubjectCardEntry>();
  const workingBySemantic = new Map<string, ReceivedSubjectCardEntry>();
  const workingByName = new Map<string, ReceivedSubjectCardEntry>();

  const indexEntry = (entry: ReceivedSubjectCardEntry) => {
    workingById.set(entry.card.id, entry);
    workingBySemantic.set(buildCoordinatorSemanticCardKey(entry.card, entry.senderKey), entry);
    if (entry.card.teacherName.trim() || entry.senderName.trim()) {
      const nameCard: EfektyNauczaniaDoc = entry.card.teacherName.trim()
        ? entry.card
        : { ...entry.card, teacherName: entry.senderName };
      workingByName.set(buildCoordinatorTeacherNameCardKey(nameCard), entry);
    }
  };

  for (const entry of existingEntries) {
    indexEntry(entry);
  }

  const autoAddedMap = new Map<string, ReceivedSubjectCardEntry>();
  const conflictMap = new Map<string, CoordinatorCardDiffItem>();
  let unchangedCount = 0;
  let scopeWarningCount = 0;
  let supersededInBatchCount = 0;

  const parseTimestamp = (iso: string): number => {
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? ms : Number.NEGATIVE_INFINITY;
  };

  const sortedPackages = [...parsedPackages].sort((a, b) => {
    const timeA = parseTimestamp(a.exportedAt);
    const timeB = parseTimestamp(b.exportedAt);
    if (timeA !== timeB) {
      return timeA < timeB ? -1 : 1;
    }
    return a.packageId.localeCompare(b.packageId, 'en');
  });

  for (const pkg of sortedPackages) {
    const senderDisplayName = pkg.teacherName.trim();

    for (const rawCard of pkg.cards) {
      const normalizedCard: EfektyNauczaniaDoc = rawCard.teacherName.trim()
        ? rawCard
        : { ...rawCard, teacherName: senderDisplayName };

      const candidateEntry: ReceivedSubjectCardEntry = {
        id: createId(),
        senderKey: pkg.teacherKey,
        senderName: senderDisplayName || normalizedCard.teacherName || 'Nauczyciel',
        exportedAt: pkg.exportedAt,
        importedAt: importedAtNow,
        sourcePackageId: pkg.packageId,
        card: normalizedCard,
      };

      const semanticKey = buildCoordinatorSemanticCardKey(normalizedCard, pkg.teacherKey);
      const nameKey = buildCoordinatorTeacherNameCardKey(normalizedCard);
      const scopeWarnings = collectCoordinatorScopeWarnings(normalizedCard, targetDoc);
      if (scopeWarnings.length > 0) {
        scopeWarningCount += 1;
      }

      const byIdMatch = workingById.get(normalizedCard.id);
      const bySemanticMatch = workingBySemantic.get(semanticKey);
      const byNameMatch =
        normalizedCard.teacherName.trim() ? workingByName.get(nameKey) : undefined;

      const matchedExisting = byIdMatch ?? bySemanticMatch ?? byNameMatch;

      if (!matchedExisting) {
        autoAddedMap.set(candidateEntry.id, candidateEntry);
        indexEntry(candidateEntry);
        continue;
      }

      const senderKeyChanged =
        matchedExisting.senderKey !== pkg.teacherKey && !byIdMatch && !bySemanticMatch;

      const changes = compareDocumentFields(matchedExisting.card, normalizedCard);

      if (changes.length === 0 && !senderKeyChanged) {
        if (conflictMap.has(matchedExisting.id)) {
          conflictMap.delete(matchedExisting.id);
          supersededInBatchCount += 1;
        }
        unchangedCount += 1;
        continue;
      }

      // If this matched an item newly added earlier in the exact same file batch, update the auto-added item cleanly
      if (autoAddedMap.has(matchedExisting.id)) {
        const updatedAuto: ReceivedSubjectCardEntry = {
          ...candidateEntry,
          id: matchedExisting.id,
        };
        autoAddedMap.set(matchedExisting.id, updatedAuto);
        indexEntry(updatedAuto);
        supersededInBatchCount += 1;
        continue;
      }

      // Queue (or update queued) conflict against an already-saved received card
      if (conflictMap.has(matchedExisting.id)) {
        supersededInBatchCount += 1;
      }
      const diffItem: CoordinatorCardDiffItem = {
        key: matchedExisting.id,
        incomingEntry: {
          ...candidateEntry,
          id: matchedExisting.id,
        },
        existingEntry: matchedExisting,
        changes,
        scopeWarnings,
        senderKeyChanged,
      };
      conflictMap.set(matchedExisting.id, diffItem);
    }
  }

  return {
    autoAddedEntries: sortReceivedSubjectCards(Array.from(autoAddedMap.values())),
    conflicts: Array.from(conflictMap.values()),
    unchangedCount,
    scopeWarningCount,
    supersededInBatchCount,
  };
}

export function applyCoordinatorBatchDecisions(
  existingEntries: ReceivedSubjectCardEntry[],
  analysis: CoordinatorBatchAnalysis,
  decisions: Record<string, 'incoming' | 'existing'>
): {
  entries: ReceivedSubjectCardEntry[];
  addedCount: number;
  updatedCount: number;
} {
  const nextById = new Map<string, ReceivedSubjectCardEntry>();
  for (const entry of existingEntries) {
    nextById.set(entry.id, entry);
  }

  for (const added of analysis.autoAddedEntries) {
    nextById.set(added.id, added);
  }

  let updatedCount = 0;
  for (const conflict of analysis.conflicts) {
    const choice = decisions[conflict.key] ?? 'incoming';
    if (choice === 'incoming') {
      nextById.set(conflict.existingEntry.id, conflict.incomingEntry);
      updatedCount += 1;
    }
  }

  return {
    entries: sortReceivedSubjectCards(Array.from(nextById.values())),
    addedCount: analysis.autoAddedEntries.length,
    updatedCount,
  };
}
