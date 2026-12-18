import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CURRICULUM_STATUS_LABELS,
  CurriculumStatus,
  ReceivedSubjectCardEntry,
  ReportDocument,
  TeacherProfile,
  ZbiorczeEfektyDoc,
  ZbiorczeRow,
} from '../../types/reports';
import {
  aggregateIntoCoordinatorDocWithStats,
  createId,
  getCombinedSubjectCardsForCoordinator,
  getMatchingSubjectCardsForCoordinator,
} from '../../utils/documentFactory';
import {
  CoordinatorBatchAnalysis,
  MAX_COORDINATOR_BATCH_FILES,
  MAX_COORDINATOR_BATCH_TOTAL_BYTES,
  applyCoordinatorBatchDecisions,
  classifyCoordinatorCardBatch,
  collectCoordinatorScopeWarnings,
  sortReceivedSubjectCards,
} from '../../utils/coordinatorSync';
import { formatFileSizeMiB, validateImportFileMetadata } from '../../utils/importLimits';
import {
  ParsedCoordinatorPackage,
  validateAndParseCoordinatorPackageJson,
} from '../../utils/storage';
import { bindPolishOrphans } from '../../utils/polishTypography';
import { CoordinatorDiffModal } from '../CoordinatorDiffModal';
import {
  ConclusionsField,
  Field,
  FormTopBar,
  SectionHeader,
  TemplateTextareaField,
  inputClass,
} from './FormPrimitives';
import {
  ProfileComboInput,
  getProfileClassOptions,
  getProfileDateOptions,
  getProfileSchoolOptions,
  getProfileSubjectOptions,
  getProfileTeacherOptions,
  getProfileYearOptions,
} from './ProfileComboInput';

interface Props {
  doc: ZbiorczeEfektyDoc;
  allDocuments: ReportDocument[];
  profile: TeacherProfile;
  availableYears?: string[];
  onChange: (updated: ZbiorczeEfektyDoc) => void;
  onOpenConclusionsPicker: () => void;
  onToggleLock?: () => void;
  onRequestReset: () => void;
  onOpenInstructions?: () => void;
}

export const ZbiorczeEfektyForm: React.FC<Props> = ({
  doc,
  allDocuments,
  profile,
  availableYears = [],
  onChange,
  onOpenConclusionsPicker,
  onToggleLock,
  onRequestReset,
  onOpenInstructions,
}) => {
  const ownMatchingCardsCount = getMatchingSubjectCardsForCoordinator(
    allDocuments,
    doc
  ).length;
  const [includeOwnSessionCards, setIncludeOwnSessionCards] = useState(true);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [isImportingCards, setIsImportingCards] = useState(false);
  const [pendingDiffAnalysis, setPendingDiffAnalysis] =
    useState<CoordinatorBatchAnalysis | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const receivedCards = useMemo(
    () => sortReceivedSubjectCards(doc.receivedSubjectCards ?? []),
    [doc.receivedSubjectCards]
  );

  const combinedCardsPreview = useMemo(
    () =>
      getCombinedSubjectCardsForCoordinator(allDocuments, doc, {
        includeOwnSessionCards,
      }),
    [allDocuments, doc, includeOwnSessionCards]
  );

  const subjectCardsCount = combinedCardsPreview.cards.length;

  const sessionTeacherNames = Array.from(
    new Set([
      ...allDocuments
        .filter((d) => d.type === 'efekty_nauczania')
        .map((d) => d.teacherName.trim())
        .filter(Boolean),
      ...receivedCards.map((entry) => (entry.card.teacherName || entry.senderName).trim()).filter(Boolean),
    ])
  );
  const subjectStageOptions = [
    ...getProfileSubjectOptions(profile),
    {
      value: 'Edukacja wczesnoszkolna (klasy I–III)',
      subtitle: 'Wariant edukacji wczesnoszkolnej',
    },
  ];

  const update = (patch: Partial<ZbiorczeEfektyDoc>) => {
    if (doc.isLocked) return;
    const next = { ...doc, ...patch, updatedAt: new Date().toISOString() };
    if ('mode' in patch || 'subjectOrStage' in patch) {
      const m = patch.mode ?? doc.mode;
      const subj = (patch.subjectOrStage ?? doc.subjectOrStage).trim();
      next.title =
        m === 'wczesnoszkolna'
          ? 'Sprawozdanie zbiorcze · Edukacja wczesnoszkolna'
          : `Sprawozdanie zbiorcze · ${subj || 'Zespół przedmiotowy'}`;
    }
    onChange(next);
  };

  const addRow = () => {
    const newRow: ZbiorczeRow = {
      id: createId(),
      className: '',
      teacherName: '',
      curriculumStatus: 'na_biezaco',
      curriculumDetails: '',
      failingCount: '0',
      excellentCount: '0',
      notes: '',
    };
    update({ rows: [...doc.rows, newRow] });
  };

  const updateRow = (id: string, patch: Partial<ZbiorczeRow>) => {
    update({
      rows: doc.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  };

  const removeRow = (id: string) => {
    if (doc.rows.length <= 1) return;
    update({ rows: doc.rows.filter((r) => r.id !== id) });
  };

  const [aggregateFeedback, setAggregateFeedback] = useState<{
    cardsCount: number;
    receivedCardsCount: number;
    ownCardsCount: number;
    mergedDuplicatesCount: number;
  } | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setAggregateFeedback(null);
    setImportFeedback(null);
    setExpandedCardId(null);
    setPendingDiffAnalysis(null);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, [doc.id]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const handleAggregateFromCards = () => {
    if (doc.isLocked) return;
    const result = aggregateIntoCoordinatorDocWithStats(allDocuments, doc, {
      includeOwnSessionCards,
    });
    onChange(result.doc);
    if (result.cardsCount > 0) {
      setAggregateFeedback({
        cardsCount: result.cardsCount,
        receivedCardsCount: result.receivedCardsCount,
        ownCardsCount: result.ownCardsCount,
        mergedDuplicatesCount: result.mergedDuplicatesCount,
      });
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setAggregateFeedback(null);
        feedbackTimerRef.current = null;
      }, 6000);
    }
  };

  const handleImportCoordinatorFiles = async (fileList: FileList | File[]) => {
    if (doc.isLocked || isImportingCards) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    if (files.length > MAX_COORDINATOR_BATCH_FILES) {
      setImportFeedback({
        type: 'error',
        message: `Można wczytać maksymalnie ${MAX_COORDINATOR_BATCH_FILES} plików jednocześnie (wybrano ${files.length}). Podziel import na mniejsze partie.`,
      });
      return;
    }

    const totalBytes = files.reduce((sum, f) => sum + (Number.isFinite(f.size) ? f.size : 0), 0);
    if (totalBytes > MAX_COORDINATOR_BATCH_TOTAL_BYTES) {
      setImportFeedback({
        type: 'error',
        message: `Łączny rozmiar wybranych plików (${formatFileSizeMiB(totalBytes)}) przekracza dopuszczalny limit partii (${formatFileSizeMiB(MAX_COORDINATOR_BATCH_TOTAL_BYTES)}).`,
      });
      return;
    }

    setIsImportingCards(true);
    try {
      const parsedPackages: ParsedCoordinatorPackage[] = [];
      const errors: string[] = [];

      for (const file of files) {
        const metaCheck = validateImportFileMetadata(file);
        if (!metaCheck.ok) {
          errors.push(metaCheck.error);
          continue;
        }
        try {
          const text =
            typeof file.text === 'function' ? await file.text() : await new Response(file).text();
          const parsed = validateAndParseCoordinatorPackageJson(text);
          if (!parsed.ok) {
            errors.push(`${file.name || 'plik'}: ${parsed.error}`);
          } else {
            parsedPackages.push(parsed.pkg);
          }
        } catch {
          errors.push(`${file.name || 'plik'}: Nie udało się odczytać zawartości pliku.`);
        }
      }

      if (parsedPackages.length === 0) {
        setImportFeedback({
          type: 'error',
          message: errors[0] || 'Nie udało się wczytać żadnego prawidłowego pliku JSON.',
        });
        return;
      }

      const analysis = classifyCoordinatorCardBatch(doc, parsedPackages);

      if (analysis.conflicts.length > 0) {
        if (errors.length > 0) {
          setImportFeedback({
            type: 'info',
            message: `Pominięto ${errors.length} nieprawidłowych plików (${errors[0]}). Rozstrzygnij różnice dla pozostałych kart w oknie porównania.`,
          });
        } else {
          setImportFeedback(null);
        }
        setPendingDiffAnalysis(analysis);
        return;
      }

      const applied = applyCoordinatorBatchDecisions(
        doc.receivedSubjectCards ?? [],
        analysis,
        {}
      );
      if (applied.addedCount > 0) {
        update({ receivedSubjectCards: applied.entries });
      }

      const parts: string[] = [];
      if (applied.addedCount > 0) {
        parts.push(
          `Dodano ${applied.addedCount} ${
            applied.addedCount === 1 ? 'kartę' : applied.addedCount <= 4 ? 'karty' : 'kart'
          } od nauczycieli`
        );
      }
      if (analysis.unchangedCount > 0) {
        parts.push(`pominięto ${analysis.unchangedCount} bez zmian`);
      }
      if (analysis.scopeWarningCount > 0) {
        parts.push(
          `${analysis.scopeWarningCount} ${
            analysis.scopeWarningCount === 1 ? 'karta ma' : 'karty mają'
          } inny rok, semestr lub przedmiot (oznaczono na liście)`
        );
      }
      if (errors.length > 0) {
        parts.push(`błędy w ${errors.length} plikach (${errors[0]})`);
      }

      const supersededMessage =
        analysis.supersededInBatchCount > 0
          ? `Pominięto ${analysis.supersededInBatchCount} starszych wersji tych samych kart z wczytanej partii (zachowano najnowsze).`
          : '';
      const baseMessage =
        parts.length > 0
          ? `${parts.join('; ')}.`
          : 'Wszystkie wybrane karty znajdują się już na liście bez zmian.';

      setImportFeedback({
        type: applied.addedCount > 0 ? 'success' : 'info',
        message: supersededMessage ? `${baseMessage} ${supersededMessage}` : baseMessage,
      });
    } finally {
      setIsImportingCards(false);
    }
  };

  const handleResolveDiff = (decisions: Record<string, 'incoming' | 'existing'>) => {
    if (!pendingDiffAnalysis || doc.isLocked) {
      setPendingDiffAnalysis(null);
      return;
    }
    const applied = applyCoordinatorBatchDecisions(
      doc.receivedSubjectCards ?? [],
      pendingDiffAnalysis,
      decisions
    );
    update({ receivedSubjectCards: applied.entries });

    const parts: string[] = [];
    if (applied.addedCount > 0) {
      parts.push(`dodano ${applied.addedCount} nowych`);
    }
    if (applied.updatedCount > 0) {
      parts.push(`zaktualizowano ${applied.updatedCount}`);
    }
    const keptExisting = pendingDiffAnalysis.conflicts.length - applied.updatedCount;
    if (keptExisting > 0) {
      parts.push(`zachowano ${keptExisting} bez zmian`);
    }

    const supersededMessage =
      pendingDiffAnalysis.supersededInBatchCount > 0
        ? ` Pominięto ${pendingDiffAnalysis.supersededInBatchCount} starszych wersji tych samych kart z wczytanej partii (zachowano najnowsze).`
        : '';

    setPendingDiffAnalysis(null);
    setImportFeedback({
      type: applied.addedCount > 0 || applied.updatedCount > 0 ? 'success' : 'info',
      message:
        (parts.length > 0
          ? `Zastosowano decyzje: ${parts.join(', ')}. Kliknij „Zaczytaj z kart”, aby przeliczyć tabelę zbiorczą.`
          : 'Zachowano dotychczasowe wersje kart.') + supersededMessage,
    });
  };

  const handleRemoveReceivedCard = (entry: ReceivedSubjectCardEntry) => {
    if (doc.isLocked) return;
    if (expandedCardId === entry.id) {
      setExpandedCardId(null);
    }
    update({
      receivedSubjectCards: (doc.receivedSubjectCards ?? []).filter((item) => item.id !== entry.id),
    });
  };

  return (
    <div className="space-y-8">
      <FormTopBar
        docTitle={doc.title}
        metaText={`Sprawozdanie zbiorcze koordynatora · Semestr ${doc.semester} · Rok szkolny ${doc.schoolYear || '—'}`}
        updatedAt={doc.updatedAt}
        isLocked={Boolean(doc.isLocked)}
        onToggleLock={onToggleLock}
        onResetDoc={onRequestReset}
      />

      <fieldset
        disabled={Boolean(doc.isLocked)}
        className="space-y-8 min-w-0 border-0 p-0 m-0 [&:disabled_button]:cursor-not-allowed [&:disabled_button]:opacity-60 [&:disabled_label]:cursor-not-allowed [&:disabled_select]:cursor-not-allowed [&:disabled_select]:bg-slate-50"
      >
      {/* 01. Tryb i dane koordynatora */}
      <section>
        <SectionHeader
          index="01"
          title="Zakres sprawozdania zbiorczego"
          subtitle="Wybierz wariant przedmiotowy lub edukację wczesnoszkolną (klasy I–III)"
        />
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => update({ mode: 'przedmiotowy' })}
              className={`rounded-lg border px-4 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                doc.mode === 'przedmiotowy'
                  ? 'border-blue-900 bg-blue-50 text-blue-900 font-semibold'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Koordynator zespołu przedmiotowego (klasy IV–VIII / ponadpodstawowa)
            </button>
            <button
              type="button"
              onClick={() =>
                update({
                  mode: 'wczesnoszkolna',
                  subjectOrStage: doc.subjectOrStage || 'Edukacja wczesnoszkolna (klasy I–III)',
                })
              }
              className={`rounded-lg border px-4 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                doc.mode === 'wczesnoszkolna'
                  ? 'border-blue-900 bg-blue-50 text-blue-900 font-semibold'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Koordynator edukacji wczesnoszkolnej (klasy I–III)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Nazwa szkoły / placówki">
              <ProfileComboInput
                value={doc.schoolName}
                onChange={(val) => update({ schoolName: val })}
                options={getProfileSchoolOptions(profile)}
                placeholder="Nazwa szkoły"
                dropdownHeader="Szkoła zapisana w Profilu"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rok szkolny">
                <ProfileComboInput
                  value={doc.schoolYear}
                  onChange={(val) => update({ schoolYear: val })}
                  options={getProfileYearOptions(profile, availableYears)}
                  className={`${inputClass} font-mono-tabular`}
                  dropdownHeader="Lata szkolne z Profilu i archiwum"
                />
              </Field>
              <Field label="Semestr">
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                  {(['I', 'II'] as const).map((sem) => (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => update({ semester: sem })}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        doc.semester === sem
                          ? 'bg-white text-blue-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Semestr {sem}
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            <Field label="Przedmiot / etap edukacyjny">
              <ProfileComboInput
                value={doc.subjectOrStage}
                onChange={(val) => update({ subjectOrStage: val })}
                options={subjectStageOptions}
                placeholder="np. Matematyka lub Edukacja wczesnoszkolna (klasy I–III)"
                dropdownHeader="Przedmioty z Profilu i etapy"
              />
            </Field>
            <Field label="Imię i nazwisko koordynatora">
              <ProfileComboInput
                value={doc.coordinatorName}
                onChange={(val) => update({ coordinatorName: val })}
                options={getProfileTeacherOptions(profile, sessionTeacherNames)}
                placeholder="Imię i nazwisko koordynatora"
                dropdownHeader="Dane z Profilu i kart"
              />
            </Field>
          </div>
        </div>
      </section>

      </fieldset>

      {/* 02. Agregacja danych z klas */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-2 mb-4">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">
              <span className="font-mono-tabular text-blue-900 mr-2">02.</span>
              {bindPolishOrphans('Zestawienie klas i realizacji podstawy programowej')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 [overflow-wrap:anywhere]">
              {bindPolishOrphans(
                'Wczytaj pliki kart od nauczycieli albo dodaj wiersze ręcznie i przelicz zestawienie zbiorcze'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {subjectCardsCount > 0 && (
              <button
                type="button"
                disabled={Boolean(doc.isLocked)}
                onClick={handleAggregateFromCards}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Zaczytaj z kart ({subjectCardsCount})</span>
              </button>
            )}
            <button
              type="button"
              disabled={Boolean(doc.isLocked)}
              onClick={addRow}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Dodaj klasę</span>
            </button>
          </div>
        </div>

        {/* Received Subject Cards from Teachers */}
        <div className="mb-5 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-semibold text-slate-900 [overflow-wrap:anywhere]">
                Karty przedmiotowe otrzymane od nauczycieli{' '}
                <span className="font-mono-tabular text-slate-500 font-normal">
                  ({receivedCards.length})
                </span>
              </h4>
              <p className="mt-0.5 text-[11px] text-slate-500 [overflow-wrap:anywhere]">
                {bindPolishOrphans(
                  'Zaimportowane pliki trafiają wyłącznie do tego sprawozdania i nie powiększają listy Twoich dokumentów.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenInstructions && (
                <button
                  type="button"
                  onClick={onOpenInstructions}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-blue-900 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                  <span>Instrukcja koordynatora</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                multiple
                aria-label="Wybierz pliki JSON z kartami od nauczycieli"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    void handleImportCoordinatorFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={Boolean(doc.isLocked) || isImportingCards}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {isImportingCards ? 'Wczytywanie…' : 'Wczytaj karty od nauczycieli (.json)'}
                </span>
              </button>
            </div>
          </div>

          {importFeedback && (
            <div
              role={importFeedback.type === 'error' ? 'alert' : 'status'}
              className={`flex items-center justify-between gap-2 border-b px-4 py-2.5 text-xs ${
                importFeedback.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : importFeedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : 'border-blue-200 bg-blue-50/70 text-blue-950'
              }`}
            >
              <div className="flex items-center gap-2">
                {importFeedback.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                ) : (
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      importFeedback.type === 'success' ? 'text-emerald-700' : 'text-blue-900'
                    }`}
                  />
                )}
                <span>{importFeedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setImportFeedback(null)}
                aria-label="Zamknij komunikat importu kart"
                className="rounded p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {receivedCards.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-slate-500 [overflow-wrap:anywhere]">
              {bindPolishOrphans(
                'Brak wczytanych kart od nauczycieli. Poproś członków zespołu o wyeksportowanie paczki przyciskiem „Wyślij do koordynatora” i wczytaj otrzymane pliki JSON tutaj.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/40 text-left text-[11px] font-semibold text-slate-500">
                    <th className="px-4 py-2">Klasa</th>
                    <th className="px-4 py-2">Nauczyciel</th>
                    <th className="px-4 py-2">Przedmiot</th>
                    <th className="px-4 py-2">Podstawa</th>
                    <th className="px-4 py-2 text-right">Ndst / Cel</th>
                    <th className="px-4 py-2">Eksport</th>
                    <th className="px-4 py-2 text-right">Akcje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receivedCards.map((entry) => {
                    const card = entry.card;
                    const teacherDisplay =
                      card.teacherName.trim() || entry.senderName || 'Nauczyciel';
                    const warnings = collectCoordinatorScopeWarnings(card, doc);
                    const isExpanded = expandedCardId === entry.id;
                    const exportedDateLabel = new Date(entry.exportedAt).toLocaleDateString('pl-PL');

                    return (
                      <React.Fragment key={entry.id}>
                        <tr className="hover:bg-slate-50/60 align-top">
                          <td className="px-4 py-2.5 font-semibold text-slate-900 font-mono-tabular whitespace-nowrap">
                            {card.className || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-800">
                            <div>{teacherDisplay}</div>
                            {warnings.length > 0 && (
                              <div className="mt-1 flex items-start gap-1 text-[11px] text-amber-800">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                                <span>{warnings.join(' · ')}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700">{card.subject || '—'}</td>
                          <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                            {CURRICULUM_STATUS_LABELS[card.curriculumStatus]}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-800 whitespace-nowrap">
                            {card.failingGradesCount || '0'} / {card.excellentGradesCount || '0'}
                          </td>
                          <td className="px-4 py-2.5 font-mono-tabular text-[11px] text-slate-500 whitespace-nowrap">
                            {exportedDateLabel}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCardId(isExpanded ? null : entry.id)
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{isExpanded ? 'Ukryj' : 'Podgląd'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(doc.isLocked)}
                                onClick={() => handleRemoveReceivedCard(entry)}
                                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Usuń</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={7} className="px-4 py-3 text-xs text-slate-700 space-y-2">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <p>
                                  <span className="font-semibold text-slate-900">Rok / Semestr:</span>{' '}
                                  {card.schoolYear || '—'} · Semestr {card.semester}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-900">Program / Podręcznik:</span>{' '}
                                  {[card.programNumber, card.textbookNumber, card.textbookTitle]
                                    .filter(Boolean)
                                    .join(' · ') || '—'}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-900">Ścieżka indyw.:</span>{' '}
                                  {card.individualPathNotApplicable
                                    ? 'Nie dotyczy'
                                    : card.individualPathSummary || '—'}
                                </p>
                              </div>
                              {(card.curriculumScope || card.curriculumNotes || card.gradesNotes) && (
                                <p>
                                  <span className="font-semibold text-slate-900">Uwagi o podstawie i wynikach:</span>{' '}
                                  {[card.curriculumScope, card.curriculumNotes, card.gradesNotes]
                                    .filter(Boolean)
                                    .join(' | ')}
                                </p>
                              )}
                              {!card.competitionsNone && card.competitionsDetails && (
                                <p className="whitespace-pre-line">
                                  <span className="font-semibold text-slate-900">Konkursy / sukcesy:</span>{' '}
                                  {card.competitionsDetails}
                                </p>
                              )}
                              {card.educationalTrips && (
                                <p className="whitespace-pre-line">
                                  <span className="font-semibold text-slate-900">Wyjazdy edukacyjne:</span>{' '}
                                  {card.educationalTrips}
                                </p>
                              )}
                              {card.preventiveProgram && (
                                <p className="whitespace-pre-line">
                                  <span className="font-semibold text-slate-900">Program wych.-profilaktyczny:</span>{' '}
                                  {card.preventiveProgram}
                                </p>
                              )}
                              {card.previousConclusionsStatus && (
                                <p className="whitespace-pre-line">
                                  <span className="font-semibold text-slate-900">Wnioski z ubiegłego roku:</span>{' '}
                                  {card.previousConclusionsStatus}
                                </p>
                              )}
                              {card.futureConclusions && (
                                <p className="whitespace-pre-line">
                                  <span className="font-semibold text-slate-900">Wnioski do dalszej pracy:</span>{' '}
                                  {card.futureConclusions}
                                </p>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-slate-200 bg-slate-50/50 px-4 py-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={Boolean(doc.isLocked)}
                checked={includeOwnSessionCards}
                onChange={(e) => setIncludeOwnSessionCards(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-900 focus:ring-blue-900 disabled:cursor-not-allowed"
              />
              <span>
                Uwzględniaj także własne karty efektów z tej sesji{' '}
                <span className="font-mono-tabular text-slate-500">
                  ({ownMatchingCardsCount})
                </span>
              </span>
            </label>
          </div>
        </div>

        {aggregateFeedback && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs text-blue-950"
          >
            <CheckCircle2 className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
            <span>
              Zaczytano dane z{' '}
              <strong className="font-semibold tabular-nums">{aggregateFeedback.cardsCount}</strong>{' '}
              {aggregateFeedback.cardsCount === 1 ? 'karty' : 'kart'} (otrzymane:{' '}
              <strong className="font-semibold tabular-nums">
                {aggregateFeedback.receivedCardsCount}
              </strong>
              , własne:{' '}
              <strong className="font-semibold tabular-nums">
                {aggregateFeedback.ownCardsCount}
              </strong>
              ) —{' '}
              {aggregateFeedback.mergedDuplicatesCount > 0 ? (
                <>
                  scalono{' '}
                  <strong className="font-semibold tabular-nums">
                    {aggregateFeedback.mergedDuplicatesCount}
                  </strong>{' '}
                  {aggregateFeedback.mergedDuplicatesCount === 1
                    ? 'powtarzający się wpis'
                    : aggregateFeedback.mergedDuplicatesCount >= 2 &&
                        aggregateFeedback.mergedDuplicatesCount <= 4
                      ? 'powtarzające się wpisy'
                      : 'powtarzających się wpisów'}{' '}
                  w pkt 03–04.
                </>
              ) : (
                'brak powtarzających się wpisów w pkt 03–04.'
              )}
            </span>
          </div>
        )}

      <fieldset
        disabled={Boolean(doc.isLocked)}
        className="space-y-8 min-w-0 border-0 p-0 m-0 [&:disabled_button]:cursor-not-allowed [&:disabled_button]:opacity-60 [&:disabled_label]:cursor-not-allowed [&:disabled_select]:cursor-not-allowed [&:disabled_select]:bg-slate-50"
      >
        <div className="space-y-3">
          {doc.rows.map((row, idx) => (
            <div
              key={row.id}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 font-mono-tabular">
                  Pozycja #{idx + 1}
                </span>
                {doc.rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Usuń</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Field label="Klasa">
                  <ProfileComboInput
                    value={row.className}
                    onChange={(val) => updateRow(row.id, { className: val })}
                    options={getProfileClassOptions(profile)}
                    placeholder="np. 4A"
                    dropdownHeader="Klasy z Profilu"
                  />
                </Field>
                <Field label="Nauczyciel">
                  <ProfileComboInput
                    value={row.teacherName}
                    onChange={(val) => updateRow(row.id, { teacherName: val })}
                    options={getProfileTeacherOptions(profile, sessionTeacherNames)}
                    placeholder="Imię i nazwisko"
                    dropdownHeader="Nauczyciele z Profilu i kart"
                  />
                </Field>
                <Field label="Podstawa programowa">
                  <select
                    value={row.curriculumStatus}
                    onChange={(e) =>
                      updateRow(row.id, {
                        curriculumStatus: e.target.value as CurriculumStatus,
                      })
                    }
                    className={inputClass}
                  >
                    {(Object.keys(CURRICULUM_STATUS_LABELS) as CurriculumStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {CURRICULUM_STATUS_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Oceny ndst">
                    <input
                      type="number"
                      min="0"
                      value={row.failingCount}
                      onChange={(e) => updateRow(row.id, { failingCount: e.target.value })}
                      className={`${inputClass} font-mono-tabular`}
                    />
                  </Field>
                  <Field label="Oceny cel">
                    <input
                      type="number"
                      min="0"
                      value={row.excellentCount}
                      onChange={(e) => updateRow(row.id, { excellentCount: e.target.value })}
                      className={`${inputClass} font-mono-tabular`}
                    />
                  </Field>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Szczegóły realizacji podstawy (jeśli dotyczy)">
                  <input
                    type="text"
                    value={row.curriculumDetails}
                    onChange={(e) => updateRow(row.id, { curriculumDetails: e.target.value })}
                    placeholder="Zakres opóźnienia / wyprzedzenia lub brak uwag"
                    className={inputClass}
                  />
                </Field>
                <Field label="Uwagi szczegółowe">
                  <input
                    type="text"
                    value={row.notes}
                    onChange={(e) => updateRow(row.id, { notes: e.target.value })}
                    placeholder="Dodatkowe spostrzeżenia dla klasy"
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
          ))}
        </div>

        {doc.mode === 'wczesnoszkolna' && (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <TemplateTextareaField
              label="Obszary mocne w edukacji wczesnoszkolnej (klasy I–III)"
              category="oceny_wyniki"
              rows={4}
              value={doc.earlyEdStrongAreas}
              onChange={(val) => update({ earlyEdStrongAreas: val })}
              placeholder="Np. technika głośnego czytania, aktywność plastyczna, integracja zespołów klasowych..."
            />
            <TemplateTextareaField
              label="Obszary słabsze / wymagające wsparcia (klasy I–III)"
              category="oceny_wyniki"
              rows={4}
              value={doc.earlyEdWeakAreas}
              onChange={(val) => update({ earlyEdWeakAreas: val })}
              placeholder="Np. czytanie ze zrozumieniem zadań tekstowych, poprawność ortograficzna, grafomotoryka..."
            />
          </div>
        )}
      </fieldset>
      </section>

      <fieldset
        disabled={Boolean(doc.isLocked)}
        className="space-y-8 min-w-0 border-0 p-0 m-0 [&:disabled_button]:cursor-not-allowed [&:disabled_button]:opacity-60 [&:disabled_label]:cursor-not-allowed [&:disabled_select]:cursor-not-allowed [&:disabled_select]:bg-slate-50"
      >

      {/* 03. Osiągnięcia, wyjazdy, program wychowawczo-profilaktyczny */}
      <section>
        <SectionHeader
          index="03"
          title="Osiągnięcia, wyjazdy i realizacja programu wychowawczo-profilaktycznego"
        />
        <div className="space-y-4">
          <TemplateTextareaField
            label="Zbiorcze osiągnięcia i udział w konkursach / zawodach"
            category="sciezka_konkursy_wyjazdy"
            rows={3}
            value={doc.achievements}
            onChange={(val) => update({ achievements: val })}
            placeholder="Zestawienie konkursów szkolnych i międzyszkolnych oraz sukcesów uczniów..."
          />
          <TemplateTextareaField
            label="Wyjazdy edukacyjne w ramach realizacji podstawy programowej"
            category="sciezka_konkursy_wyjazdy"
            rows={2}
            value={doc.educationalTrips}
            onChange={(val) => update({ educationalTrips: val })}
            placeholder="Zrealizowane wyjścia, warsztaty wyjazdowe, wycieczki przedmiotowe..."
          />
          <TemplateTextareaField
            label="Realizacja programu wychowawczo-profilaktycznego"
            category="program_profilaktyczny"
            rows={3}
            value={doc.preventiveProgram}
            onChange={(val) => update({ preventiveProgram: val })}
            placeholder="Działania wychowawcze i profilaktyczne zrealizowane przez zespół..."
          />
        </div>
      </section>

      {/* 04. Wnioski i podpis */}
      <section>
        <SectionHeader index="04" title="Wnioski zespołu i podpis koordynatora" />
        <div className="space-y-4">
          <TemplateTextareaField
            label="Stopień realizacji wniosków z poprzedniego roku szkolnego"
            category="wnioski_ewaluacja"
            rows={3}
            value={doc.previousConclusionsStatus}
            onChange={(val) => update({ previousConclusionsStatus: val })}
            placeholder="Podsumowanie wdrożenia wniosków z ubiegłego roku..."
          />

          <ConclusionsField
            label="Wnioski do dalszej pracy"
            value={doc.futureConclusions}
            onChange={(val) => update({ futureConclusions: val })}
            onOpenPicker={onOpenConclusionsPicker}
            placeholder="Wpisz wnioski zespołu lub wstaw z bazy podpowiedzi..."
            rows={5}
          />

          <div className="max-w-xs">
            <Field label="Data sporządzenia sprawozdania">
              <ProfileComboInput
                value={doc.signatureDate}
                onChange={(val) => update({ signatureDate: val })}
                options={getProfileDateOptions(profile)}
                className={`${inputClass} font-mono-tabular`}
                dropdownHeader="Data z Profilu lub bieżąca"
              />
            </Field>
          </div>
        </div>
      </section>
      </fieldset>

      <CoordinatorDiffModal
        analysis={pendingDiffAnalysis}
        onResolve={handleResolveDiff}
        onCancel={() => {
          setPendingDiffAnalysis(null);
          setImportFeedback({
            type: 'info',
            message: 'Anulowano import zaktualizowanych kart od nauczycieli.',
          });
        }}
      />
    </div>
  );
};
