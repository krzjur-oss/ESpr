import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  FilePlus2,
  FileText,
  History,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Printer,
  RefreshCw,
  UserCog,
  X,
} from 'lucide-react';
import type { AboutSection } from './components/AboutView';
import { BackupReminderBanner } from './components/BackupReminderBanner';
import { ConclusionPickerModal } from './components/ConclusionPickerModal';
import { ConfirmModal } from './components/ConfirmModal';
import type { SupervisionImportFeedback } from './components/DirectorSupervisionView';
import { DocumentSidebar, DocumentSortOption } from './components/DocumentSidebar';
import { NewYearRolloverModal } from './components/NewYearRolloverModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PdfProgressBar } from './components/PdfProgressBar';
import { ProfileView } from './components/ProfileView';
import { SaveTemplateModal } from './components/SaveTemplateModal';
import type {
  PhrasesImportPayload,
  PhrasesImportSummary,
  SharePhrasesModalMode,
} from './components/SharePhrasesModal';
import { TemplatePickerModal } from './components/TemplatePickerModal';
import { TermsOnboardingModal } from './components/TermsOnboardingModal';
import { TopBar } from './components/TopBar';
import { EfektyNauczaniaForm } from './components/forms/EfektyNauczaniaForm';
import { KartaInformacyjnaForm } from './components/forms/KartaInformacyjnaForm';
import { OpiniaFunkcjonowaniaUczniaForm } from './components/forms/OpiniaFunkcjonowaniaUczniaForm';
import { PodsumowanieSpecjalistyForm } from './components/forms/PodsumowanieSpecjalistyForm';
import { ProtokolRadyPedagogicznejForm } from './components/forms/ProtokolRadyPedagogicznejForm';
import { UzasadnienieNdstForm } from './components/forms/UzasadnienieNdstForm';
import { UzasadnienieNieklasyfikowaniaForm } from './components/forms/UzasadnienieNieklasyfikowaniaForm';
import { ZbiorczeEfektyForm } from './components/forms/ZbiorczeEfektyForm';
import { ClassCollectivePrintSheet } from './components/print/ClassCollectivePrintSheet';
import { InstructionPrintSheet } from './components/print/InstructionPrintSheet';
import { PrintDocumentRenderer } from './components/print/PrintDocumentRenderer';
import { ScaledA4PreviewStack } from './components/print/ScaledA4PreviewStack';
import {
  OpenSaveTemplateParams,
  OpenTemplatePickerParams,
  TemplatesProvider,
} from './context/TemplatesContext';
import { APP_VERSION } from './data/changelog';
import {
  DEFAULT_INSTRUCTION_PRINT_ROLES,
  INSTRUCTION_GUIDES,
  InstructionRole,
} from './data/instructions';
import { acquireInertLock, useDialogFocus } from './hooks/useDialogFocus';
import { formatFileSizeMiB, validateImportFileMetadata } from './utils/importLimits';
import { suggestCategoryIdForDocument } from './data/wnioskiDatabase';
import {
  AppState,
  ClassificationPeriod,
  CustomTemplateEntry,
  DOCUMENT_TYPE_LABELS,
  DocumentType,
  MainTab,
  ReportDocument,
  SPECIALIST_ROLE_LABELS,
  SemesterType,
  SpecialistRole,
  TeacherProfile,
  TeacherSupervisionPackage,
  TemplateSectionCategory,
} from './types/reports';
import {
  buildProtokolTitle,
  clearDocumentFields,
  cloneDocumentsForNewSchoolYear,
  createDocumentByType,
  createId,
  createInitialAppState,
  duplicateDocument,
  findSubjectAssignment,
} from './utils/documentFactory';
import { compareDocumentsByClass, sortDocumentsByClass } from './utils/classSorting';
import { exportElementsToPdf, PdfExportProgress } from './utils/pdfExport';
import { requestPersistentStorage } from './utils/persistentStorage';
import { triggerWindowPrint } from './utils/printDocument';
import {
  acknowledgePostUpdateNotice,
  applyPwaUpdate,
  checkForPwaUpdate,
  clearPendingPostUpdateReload,
  dismissPwaUpdatePrompt,
  evaluatePostUpdateNotice,
  getPwaUpdateSnapshot,
  markPendingPostUpdateReload,
  type PostUpdateNoticeState,
  type PwaUpdateSnapshot,
  subscribePwaUpdateState,
} from './utils/pwaUpdate';
import {
  acceptTermsAndConditions,
  BackupReminderMeta,
  exportStateAsJson,
  flushPendingAppStateSave,
  getBackupReminderMeta,
  getCurrentStorageBackend,
  getSaveStatus,
  LEGAL_DOCUMENTS_VERSION,
  LegacyMigrationStatus,
  loadAppState,
  mergeImportedTemplates,
  mergeImportedWnioski,
  reloadAppStateFromDb,
  resetAllStoredState,
  retryIndexedDbPersistence,
  saveAppStateImmediate,
  SaveStatus,
  scheduleSaveAppState,
  shouldShowBackupReminder,
  snoozeBackupReminder,
  StorageBackend,
  subscribeBackupReminderMeta,
  subscribeCrossTabChanges,
  subscribeSaveStatus,
  validateAndParseSupervisionPackageJson,
  waitForPendingAppStateSave,
} from './utils/storage';
import {
  ClassCollectiveReport,
  MAX_SUPERVISION_BATCH_FILES,
  MAX_SUPERVISION_BATCH_TOTAL_BYTES,
  NameCollisionResolution,
  PackageDiffResult,
  aggregateClassCollectiveReports,
  applySupervisionDiffDecisions,
  findNameOnlySupervisionMatchIndex,
  getAvailableSupervisionYears,
  mergeSupervisionBatch,
  resolvePackageTeacherName,
} from './utils/supervision';

const AboutView = lazy(() =>
  import('./components/AboutView').then((m) => ({ default: m.AboutView }))
);
const DirectorSupervisionView = lazy(() =>
  import('./components/DirectorSupervisionView').then((m) => ({
    default: m.DirectorSupervisionView,
  }))
);
const WnioskiDatabaseView = lazy(() =>
  import('./components/WnioskiDatabaseView').then((m) => ({
    default: m.WnioskiDatabaseView,
  }))
);
const BackupJsonView = lazy(() =>
  import('./components/BackupJsonView').then((m) => ({
    default: m.BackupJsonView,
  }))
);
const SharePhrasesModal = lazy(() =>
  import('./components/SharePhrasesModal').then((m) => ({
    default: m.SharePhrasesModal,
  }))
);
const ExportSupervisionModal = lazy(() =>
  import('./components/ExportSupervisionModal').then((m) => ({
    default: m.ExportSupervisionModal,
  }))
);
const ExportCoordinatorModal = lazy(() =>
  import('./components/ExportCoordinatorModal').then((m) => ({
    default: m.ExportCoordinatorModal,
  }))
);
const SupervisionDiffModal = lazy(() =>
  import('./components/SupervisionDiffModal').then((m) => ({
    default: m.SupervisionDiffModal,
  }))
);

type EditorLayoutMode = 'split' | 'editor' | 'preview';

export default function App() {
  const [state, setState] = useState<AppState>(() => createInitialAppState());
  const stateRef = useRef(state);
  stateRef.current = state;
  const [isHydrating, setIsHydrating] = useState(true);
  const [requiresTermsAcceptance, setRequiresTermsAcceptance] = useState(false);
  const [isAcceptingTerms, setIsAcceptingTerms] = useState(false);
  const [backupReminderMeta, setBackupReminderMeta] = useState<BackupReminderMeta>(() =>
    getBackupReminderMeta()
  );
  const appShellRef = useRef<HTMLDivElement | null>(null);
  const [storageBackend, setStorageBackend] = useState<StorageBackend>('indexeddb');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(() => getSaveStatus());
  const [legacyStatus, setLegacyStatus] = useState<LegacyMigrationStatus>('none');
  const [dbReadError, setDbReadError] = useState<string | null>(null);
  const [hasExternalTabUpdate, setHasExternalTabUpdate] = useState(false);
  const [isResolvingConflict, setIsResolvingConflict] = useState(false);
  const [isRetryingPersistence, setIsRetryingPersistence] = useState(false);
  const [existingDbConflict, setExistingDbConflict] = useState<{
    dbRevision: number;
    existingDocsCount: number;
  } | null>(null);
  const [pwaUpdateState, setPwaUpdateState] = useState<PwaUpdateSnapshot>(() =>
    getPwaUpdateSnapshot()
  );
  const [postUpdateNotice, setPostUpdateNotice] = useState<PostUpdateNoticeState>({
    show: false,
    previousVersion: null,
  });
  const [isApplyingPwaUpdate, setIsApplyingPwaUpdate] = useState(false);
  const [backupImportError, setBackupImportError] = useState<string | null>(null);
  const [persistenceNotice, setPersistenceNotice] = useState<string | null>(null);
  const hasHydratedRef = useRef(false);
  const skipNextAutoSaveRef = useRef(false);
  const [activeTab, setActiveTab] = useState<MainTab>('kreator');
  const [aboutSection, setAboutSection] = useState<AboutSection>('info');
  const [instructionRole, setInstructionRole] = useState<InstructionRole>('nauczyciel');
  const [layoutMode, setLayoutMode] = useState<EditorLayoutMode>('split');
  const [printMode, setPrintMode] = useState<'active' | 'all'>('active');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [sidebarSearchQuery, setSidebarSearchQuery] = useState('');
  const [sidebarSortBy, setSidebarSortBy] = useState<DocumentSortOption>('newest');
  const [selectedPrintIds, setSelectedPrintIds] = useState<string[]>([]);
  const [previewZoom, setPreviewZoom] = useState<number>(0.72);
  const [docPageCounts, setDocPageCounts] = useState<Record<string, number>>({});
  const handleDocPageCountChange = useCallback((docId: string, count: number) => {
    setDocPageCounts((prev) => (prev[docId] === count ? prev : { ...prev, [docId]: count }));
  }, []);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rolloverOpen, setRolloverOpen] = useState(false);
  const [templatePickerTarget, setTemplatePickerTarget] =
    useState<OpenTemplatePickerParams | null>(null);
  const [saveTemplateDraft, setSaveTemplateDraft] =
    useState<OpenSaveTemplateParams | null>(null);
  const [sharePhrasesModalMode, setSharePhrasesModalMode] =
    useState<SharePhrasesModalMode | null>(null);
  const [exportSupervisionOpen, setExportSupervisionOpen] = useState(false);
  const [exportCoordinatorOpen, setExportCoordinatorOpen] = useState(false);
  const [diffQueue, setDiffQueue] = useState<PackageDiffResult[]>([]);
  const diffQueueRef = useRef(diffQueue);
  diffQueueRef.current = diffQueue;
  const [diffQueueTotal, setDiffQueueTotal] = useState(0);
  const [supervisionYearFilter, setSupervisionYearFilter] = useState<string>('all');
  const [supervisionSemesterFilter, setSupervisionSemesterFilter] = useState<'all' | SemesterType>(
    'all'
  );
  const [selectedSupervisionClass, setSelectedSupervisionClass] = useState<string | null>(null);
  const [selectedPrintClasses, setSelectedPrintClasses] = useState<string[]>([]);
  const [supervisionFeedback, setSupervisionFeedback] =
    useState<SupervisionImportFeedback | null>(null);

  const [printOverrideDocs, setPrintOverrideDocs] = useState<ReportDocument[] | null>(null);
  const [printSupervisionReports, setPrintSupervisionReports] = useState<
    ClassCollectiveReport[] | null
  >(null);
  const [printInstructionRoles, setPrintInstructionRoles] = useState<InstructionRole[] | null>(
    null
  );
  const printAreaRef = useRef<HTMLDivElement | null>(null);
  const pdfAbortControllerRef = useRef<AbortController | null>(null);
  const persistentStorageRequestedRef = useRef(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<PdfExportProgress | null>(null);
  const [pdfNotice, setPdfNotice] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  const [pendingSupervisionBatch, setPendingSupervisionBatch] = useState<{
    parsedItems: Array<
      | { fileName: string; ok: true; pkg: TeacherSupervisionPackage }
      | { fileName: string; ok: false; error: string }
    >;
    collisions: Array<{
      incoming: TeacherSupervisionPackage;
      existing: TeacherSupervisionPackage;
    }>;
    decisions: Record<string, NameCollisionResolution>;
  } | null>(null);
  const supervisionCollisionDialogRef = useRef<HTMLDivElement | null>(null);
  const currentSupervisionCollision = pendingSupervisionBatch
    ? pendingSupervisionBatch.collisions[
        Object.keys(pendingSupervisionBatch.decisions).length
      ] ?? null
    : null;
  useDialogFocus(Boolean(currentSupervisionCollision), supervisionCollisionDialogRef);

  const [backupDownloadFirst, setBackupDownloadFirst] = useState(true);
  const [confirmDialog, setConfirmDialog] = useState<
    | { kind: 'delete_doc'; doc: ReportDocument }
    | { kind: 'reset_doc'; doc: ReportDocument }
    | { kind: 'delete_supervision_pkg'; pkg: TeacherSupervisionPackage }
    | { kind: 'import_backup'; nextState: AppState; warnings?: string[] }
    | { kind: 'overwrite_existing_db'; dbRevision: number; existingDocsCount: number }
    | { kind: 'reset_all' }
    | null
  >(null);

  // Hydrate initial state asynchronously from IndexedDB (migrating legacy localStorage if present)
  useEffect(() => {
    let active = true;
    void loadAppState().then(
      ({
        state: loaded,
        backend,
        legacyStatus: legacy,
        dbReadError: readErr,
        requiresTermsAcceptance: needsTerms,
        backupReminderMeta: loadedBackupMeta,
      }) => {
        if (!active) return;
        hasHydratedRef.current = true;
        skipNextAutoSaveRef.current = true;
        setState(loaded);
        setStorageBackend(backend);
        setLegacyStatus(legacy);
        setDbReadError(readErr ?? null);
        setRequiresTermsAcceptance(needsTerms);
        setBackupReminderMeta(loadedBackupMeta);
        setIsHydrating(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  // Lock background workspace with inert attribute while onboarding terms modal is blocking
  useEffect(() => {
    const shell = appShellRef.current;
    if (!shell) return;
    const isBlocked = !isHydrating && requiresTermsAcceptance;
    if (!isBlocked) return;
    return acquireInertLock([shell]);
  }, [isHydrating, requiresTermsAcceptance]);

  // Subscribe to IndexedDB write status, backup reminder metadata, and cross-tab notifications
  useEffect(() => {
    const unsubSave = subscribeSaveStatus((nextStatus) => {
      setSaveStatus(nextStatus);
      setStorageBackend(getCurrentStorageBackend());
    });
    const unsubBackup = subscribeBackupReminderMeta((nextMeta) => {
      setBackupReminderMeta(nextMeta);
    });
    const unsubCrossTab = subscribeCrossTabChanges(() => {
      setHasExternalTabUpdate(true);
    });
    const unsubPwaUpdate = subscribePwaUpdateState((nextSnapshot) => {
      setPwaUpdateState(nextSnapshot);
    });
    return () => {
      unsubSave();
      unsubBackup();
      unsubCrossTab();
      unsubPwaUpdate();
    };
  }, []);

  useEffect(() => {
    if (isHydrating || requiresTermsAcceptance) return;
    const nextNotice = evaluatePostUpdateNotice(APP_VERSION, {
      isOnboardingLocked: false,
    });
    if (nextNotice.show) {
      setPostUpdateNotice(nextNotice);
    }
  }, [isHydrating, requiresTermsAcceptance]);

  useEffect(() => {
    if (isHydrating || requiresTermsAcceptance || persistentStorageRequestedRef.current) return;
    persistentStorageRequestedRef.current = true;
    void requestPersistentStorage();
  }, [isHydrating, requiresTermsAcceptance]);

  useEffect(() => {
    if (pdfNotice?.type !== 'success') return;
    const timer = window.setTimeout(() => {
      setPdfNotice(null);
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [pdfNotice]);

  // Persist changes incrementally to IndexedDB (only after initial hydration)
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    scheduleSaveAppState(state);
  }, [state]);

  // Flush any debounced writes before page hide / unload
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingAppStateSave();
      }
    };
    const handlePageHide = () => {
      flushPendingAppStateSave();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      flushPendingAppStateSave();
    };
  }, []);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    if (state.profile.schoolYear.trim()) {
      set.add(state.profile.schoolYear.trim());
    }
    for (const d of state.documents) {
      set.add(d.schoolYear?.trim() || 'Bez roku');
    }
    return Array.from(set).sort((a, b) => {
      if (a === state.profile.schoolYear.trim() && b !== a) return -1;
      if (b === state.profile.schoolYear.trim() && a !== b) return 1;
      if (a === 'Bez roku') return 1;
      if (b === 'Bez roku') return -1;
      return b.localeCompare(a, 'pl');
    });
  }, [state.documents, state.profile.schoolYear]);

  const yearScopedDocuments = useMemo(() => {
    if (yearFilter === 'all') return state.documents;
    return state.documents.filter(
      (d) => (d.schoolYear?.trim() || 'Bez roku') === yearFilter
    );
  }, [state.documents, yearFilter]);

  const sidebarFilteredDocuments = useMemo(() => {
    const q = sidebarSearchQuery.trim().toLowerCase();
    const filtered = state.documents.filter((doc) => {
      const docYear = doc.schoolYear?.trim() || 'Bez roku';
      if (yearFilter !== 'all' && docYear !== yearFilter) {
        return false;
      }
      if (!q) return true;
      const title = (doc.title || '').toLowerCase();
      const typeLabel = DOCUMENT_TYPE_LABELS[doc.type].toLowerCase();
      const roleLabel =
        doc.type === 'podsumowanie_specjalisty'
          ? SPECIALIST_ROLE_LABELS[doc.role].toLowerCase()
          : doc.type === 'protokol_rady_pedagogicznej'
            ? `${doc.protocolNumber} ${doc.meetingType} ${doc.chairpersonName} ${doc.recorderName}`.toLowerCase()
            : doc.type === 'opinia_funkcjonowania_ucznia'
              ? `${doc.studentName} ${doc.className} ${doc.opinionPurpose} ${doc.teacherName}`.toLowerCase()
              : '';
      return (
        title.includes(q) ||
        typeLabel.includes(q) ||
        roleLabel.includes(q) ||
        docYear.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sidebarSortBy === 'class_asc') {
        return compareDocumentsByClass(a, b);
      }
      if (sidebarSortBy === 'title_asc') {
        const titleA = (a.title || DOCUMENT_TYPE_LABELS[a.type]).trim();
        const titleB = (b.title || DOCUMENT_TYPE_LABELS[b.type]).trim();
        return titleA.localeCompare(titleB, 'pl', { sensitivity: 'base', numeric: true });
      }
      const timeA = Date.parse(a.createdAt) || 0;
      const timeB = Date.parse(b.createdAt) || 0;
      if (timeA !== timeB) {
        return sidebarSortBy === 'newest' ? timeB - timeA : timeA - timeB;
      }
      const titleA = (a.title || DOCUMENT_TYPE_LABELS[a.type]).trim();
      const titleB = (b.title || DOCUMENT_TYPE_LABELS[b.type]).trim();
      return titleA.localeCompare(titleB, 'pl', { sensitivity: 'base', numeric: true });
    });
  }, [state.documents, yearFilter, sidebarSearchQuery, sidebarSortBy]);

  const selectedBatchDocuments = useMemo(() => {
    if (selectedPrintIds.length === 0) return [];
    const selectedSet = new Set(selectedPrintIds);
    return sidebarFilteredDocuments.filter((d) => selectedSet.has(d.id));
  }, [sidebarFilteredDocuments, selectedPrintIds]);

  const batchDocuments = useMemo(
    () =>
      sortDocumentsByClass(
        selectedBatchDocuments.length > 0
          ? selectedBatchDocuments
          : sidebarFilteredDocuments
      ),
    [selectedBatchDocuments, sidebarFilteredDocuments]
  );

  const activeDoc = useMemo(
    () =>
      state.documents.find((d) => d.id === state.activeDocumentId) ??
      yearScopedDocuments[0] ??
      state.documents[0] ??
      null,
    [state.documents, state.activeDocumentId, yearScopedDocuments]
  );

  const suggestedCategory = useMemo(
    () => (activeDoc ? suggestCategoryIdForDocument(activeDoc) : null),
    [activeDoc]
  );

  const docsToPrint = useMemo(() => {
    if (printMode === 'all') return batchDocuments;
    return activeDoc ? [activeDoc] : [];
  }, [printMode, batchDocuments, activeDoc]);

  const availableSupervisionYears = useMemo(
    () => getAvailableSupervisionYears(state.supervisionPackages),
    [state.supervisionPackages]
  );

  const supervisionReports = useMemo(
    () =>
      aggregateClassCollectiveReports(
        state.supervisionPackages,
        state.supervisionClassNotes,
        {
          schoolYear: supervisionYearFilter,
          semester: supervisionSemesterFilter,
        }
      ),
    [
      state.supervisionPackages,
      state.supervisionClassNotes,
      supervisionYearFilter,
      supervisionSemesterFilter,
    ]
  );

  const supervisionBatchReports = useMemo(() => {
    if (selectedPrintClasses.length === 0) return supervisionReports;
    const pickedSet = new Set(selectedPrintClasses);
    const filtered = supervisionReports.filter((r) => pickedSet.has(r.className));
    return filtered.length > 0 ? filtered : supervisionReports;
  }, [supervisionReports, selectedPrintClasses]);

  const updateProfile = (profile: TeacherProfile) => {
    setState((prev) => ({ ...prev, profile }));
  };

  const applyProfileToAllDocuments = () => {
    setState((prev) => {
      const targetYear = prev.profile.schoolYear.trim();
      return {
        ...prev,
        documents: prev.documents.map((doc) => {
          // Protect locked (archived) cards and previous school years from being overwritten
          if (doc.isLocked) {
            return doc;
          }
          const isCurrentOrUnassignedYear =
            !targetYear || !doc.schoolYear.trim() || doc.schoolYear.trim() === targetYear;
          if (!isCurrentOrUnassignedYear) {
            return doc;
          }

          const base = {
            ...doc,
            schoolName: prev.profile.schoolName || doc.schoolName,
            schoolYear: doc.schoolYear || targetYear,
            signatureDate: prev.profile.signatureDate || doc.signatureDate,
            updatedAt: new Date().toISOString(),
          };

          if (base.type === 'efekty_nauczania') {
            const assignment = findSubjectAssignment(prev.profile, base.subject, base.className);
            return {
              ...base,
              teacherName: prev.profile.fullName || base.teacherName,
              programNumber: assignment?.programNumber || base.programNumber,
              textbookNumber: assignment?.textbookNumber || base.textbookNumber || '',
              textbookTitle: assignment?.textbookTitle || base.textbookTitle,
            };
          }
          if (base.type === 'zbiorcze_efekty') {
            return {
              ...base,
              coordinatorName: prev.profile.fullName || base.coordinatorName,
            };
          }
          if (base.type === 'karta_informacyjna') {
            const nextPeriod = prev.profile.periodText || base.period;
            return {
              ...base,
              teacherName: prev.profile.fullName || base.teacherName,
              period: nextPeriod,
              title: `Karta informacyjna · ${nextPeriod || 'okres rozliczeniowy'}`,
              homeroomClass: prev.profile.homeroomClass || base.homeroomClass,
            };
          }
          if (
            base.type === 'uzasadnienie_nieklasyfikowania' ||
            base.type === 'uzasadnienie_ndst'
          ) {
            return {
              ...base,
              teacherName: prev.profile.fullName || base.teacherName,
            };
          }
          if (base.type === 'protokol_rady_pedagogicznej') {
            return {
              ...base,
              recorderName: prev.profile.fullName || base.recorderName,
              title: buildProtokolTitle(base),
            };
          }
          if (base.type === 'opinia_funkcjonowania_ucznia') {
            return {
              ...base,
              teacherName: prev.profile.fullName || base.teacherName,
            };
          }
          return {
            ...base,
            specialistName: prev.profile.fullName || base.specialistName,
          };
        }),
      };
    });
  };

  const handleUpdateDocument = (updated: ReportDocument) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === updated.id ? (d.isLocked ? d : updated) : d
      ),
    }));
  };

  const handleToggleDocumentLock = (id: string) => {
    const target = stateRef.current.documents.find((d) => d.id === id);
    if (!target) return;
    const nextLocked = !target.isLocked;
    if (nextLocked && stateRef.current.activeDocumentId === id) {
      setPickerOpen(false);
      setTemplatePickerTarget(null);
    }
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === id
          ? {
              ...d,
              isLocked: !d.isLocked,
              updatedAt: new Date().toISOString(),
            }
          : d
      ),
    }));
  };

  const handleAddDocument = (
    type: DocumentType,
    options?: {
      specialistRole?: SpecialistRole;
      coordinatorMode?: 'przedmiotowy' | 'wczesnoszkolna';
      classificationPeriod?: ClassificationPeriod;
    }
  ) => {
    const targetSchoolYear =
      yearFilter !== 'all' && yearFilter !== 'Bez roku'
        ? yearFilter
        : state.profile.schoolYear;
    const newDoc = createDocumentByType(type, state.profile, {
      ...options,
      schoolYear: targetSchoolYear,
    });
    setState((prev) => ({
      ...prev,
      documents: [...prev.documents, newDoc],
      activeDocumentId: newDoc.id,
    }));
    setActiveTab('kreator');
  };

  const handleDuplicateDocument = (id: string) => {
    const target = state.documents.find((d) => d.id === id);
    if (!target) return;
    const copy = duplicateDocument(target);
    setState((prev) => ({
      ...prev,
      documents: [...prev.documents, copy],
      activeDocumentId: copy.id,
    }));
  };

  const handleChangeYearFilter = (nextYear: string) => {
    setYearFilter(nextYear);
    setSelectedPrintIds([]);
    if (nextYear !== 'all') {
      const firstInYear = state.documents.find(
        (d) => (d.schoolYear?.trim() || 'Bez roku') === nextYear
      );
      if (
        firstInYear &&
        activeDoc &&
        (activeDoc.schoolYear?.trim() || 'Bez roku') !== nextYear
      ) {
        setState((prev) => ({ ...prev, activeDocumentId: firstInYear.id }));
      }
    }
  };

  const handleTogglePrintSelect = (id: string) => {
    setSelectedPrintIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllFiltered = () => {
    const filteredIds = sidebarFilteredDocuments.map((d) => d.id);
    if (filteredIds.length === 0) return;
    setSelectedPrintIds(filteredIds);
  };

  const handleClearPrintSelection = () => {
    setSelectedPrintIds([]);
  };

  const handleRolloverToNewYear = (params: {
    sourceDocIds: string[];
    targetYear: string;
    targetSemester: SemesterType;
    mode: 'clean_base' | 'full_copy';
    carryOverConclusions: boolean;
  }) => {
    const sourceDocs = state.documents.filter((d) => params.sourceDocIds.includes(d.id));
    if (sourceDocs.length === 0) return;

    const clonedDocs = cloneDocumentsForNewSchoolYear(
      sourceDocs,
      {
        targetYear: params.targetYear,
        targetSemester: params.targetSemester,
        mode: params.mode,
        carryOverConclusions: params.carryOverConclusions,
      },
      state.profile
    );

    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        schoolYear: params.targetYear,
        defaultSemester: params.targetSemester,
      },
      documents: [...clonedDocs, ...prev.documents],
      activeDocumentId: clonedDocs[0]?.id ?? prev.activeDocumentId,
    }));
    setYearFilter(params.targetYear);
    setActiveTab('kreator');
  };

  const handleInsertConclusion = (text: string, mode: 'append' | 'replace') => {
    if (!activeDoc || activeDoc.isLocked) return;
    if (
      activeDoc.type === 'efekty_nauczania' ||
      activeDoc.type === 'zbiorcze_efekty' ||
      activeDoc.type === 'podsumowanie_specjalisty' ||
      activeDoc.type === 'opinia_funkcjonowania_ucznia'
    ) {
      const current = activeDoc.futureConclusions.trim();
      const nextText =
        mode === 'replace' || !current ? text : `${current}\n${text}`;
      handleUpdateDocument({
        ...activeDoc,
        futureConclusions: nextText,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const handleAddCustomWniosek = (categoryId: string, text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    setState((prev) => ({
      ...prev,
      customWnioski: [
        {
          id: createId(),
          categoryId,
          text: cleaned,
          createdAt: new Date().toISOString(),
        },
        ...prev.customWnioski,
      ],
    }));
  };

  const handleDeleteCustomWniosek = (id: string) => {
    setState((prev) => ({
      ...prev,
      customWnioski: prev.customWnioski.filter((w) => w.id !== id),
    }));
  };

  const handleAddCustomTemplate = (
    title: string,
    category: TemplateSectionCategory,
    content: string
  ) => {
    const cleanedContent = content.trim();
    if (!cleanedContent) return;
    const cleanedTitle = title.trim() || cleanedContent.slice(0, 48);
    setState((prev) => ({
      ...prev,
      customTemplates: [
        {
          id: createId(),
          title: cleanedTitle,
          category,
          content: cleanedContent,
          createdAt: new Date().toISOString(),
        },
        ...prev.customTemplates,
      ],
    }));
  };

  const handleUpdateCustomTemplate = (
    id: string,
    patch: Partial<Pick<CustomTemplateEntry, 'title' | 'category' | 'content'>>
  ) => {
    setState((prev) => ({
      ...prev,
      customTemplates: prev.customTemplates.map((tpl) =>
        tpl.id === id ? { ...tpl, ...patch } : tpl
      ),
    }));
  };

  const handleDeleteCustomTemplate = (id: string) => {
    setState((prev) => ({
      ...prev,
      customTemplates: prev.customTemplates.filter((tpl) => tpl.id !== id),
    }));
  };

  const handleImportPhrases = async (
    payload: PhrasesImportPayload
  ): Promise<PhrasesImportSummary> => {
    const snapshot = stateRef.current;
    const wnioskiSummary = payload.includeWnioski
      ? mergeImportedWnioski(snapshot.customWnioski, payload.incomingWnioski, payload.mode)
      : { entries: snapshot.customWnioski, added: 0, skippedDuplicates: 0 };
    const templatesSummary = payload.includeTemplates
      ? mergeImportedTemplates(snapshot.customTemplates, payload.incomingTemplates, payload.mode)
      : { entries: snapshot.customTemplates, added: 0, skippedDuplicates: 0 };

    const nextState: AppState = {
      ...snapshot,
      customWnioski: wnioskiSummary.entries,
      customTemplates: templatesSummary.entries,
    };

    if (storageBackend === 'indexeddb') {
      const saveRes = await saveAppStateImmediate(nextState);
      setStorageBackend(getCurrentStorageBackend());
      if (!saveRes.ok) {
        return {
          ok: false,
          error:
            saveRes.reason === 'conflict'
              ? 'Wykryto konflikt wersji z inną kartą. Wczytaj nowszą wersję z bazy przed importem.'
              : saveRes.error || 'Nie udało się trwale zapisać zaimportowanych wpisów w IndexedDB.',
          addedWnioski: 0,
          addedTemplates: 0,
          skippedDuplicates: 0,
        };
      }
    }

    setState((prev) => {
      const mergedWnioski = payload.includeWnioski
        ? mergeImportedWnioski(prev.customWnioski, payload.incomingWnioski, payload.mode).entries
        : prev.customWnioski;
      const mergedTemplates = payload.includeTemplates
        ? mergeImportedTemplates(prev.customTemplates, payload.incomingTemplates, payload.mode)
            .entries
        : prev.customTemplates;
      return {
        ...prev,
        customWnioski: mergedWnioski,
        customTemplates: mergedTemplates,
      };
    });

    return {
      ok: true,
      addedWnioski: wnioskiSummary.added,
      addedTemplates: templatesSummary.added,
      skippedDuplicates: wnioskiSummary.skippedDuplicates + templatesSummary.skippedDuplicates,
    };
  };

  const handleAcceptTerms = async () => {
    if (isAcceptingTerms) return;
    setIsAcceptingTerms(true);
    try {
      const res = await acceptTermsAndConditions(LEGAL_DOCUMENTS_VERSION);
      setRequiresTermsAcceptance(false);
      persistentStorageRequestedRef.current = true;
      void requestPersistentStorage();
      if (!res.persistedAnywhere) {
        setPersistenceNotice(
          'Przeglądarka zablokowała trwały zapis potwierdzenia regulaminu w IndexedDB oraz localStorage — przy ponownym otwarciu aplikacji zgoda może być wymagana ponownie.'
        );
      }
    } finally {
      setIsAcceptingTerms(false);
    }
  };

  const handleDownloadBackupJson = () => {
    const ok = exportStateAsJson(stateRef.current);
    if (!ok) {
      setPersistenceNotice('Nie udało się zainicjować pobierania pliku JSON w przeglądarce.');
    } else {
      setPersistenceNotice(null);
    }
  };

  const handleReloadFromDb = async () => {
    if (isResolvingConflict) return;
    setIsResolvingConflict(true);
    setPersistenceNotice(null);
    try {
      const res = await reloadAppStateFromDb();
      if (res.ok) {
        skipNextAutoSaveRef.current = true;
        setState(res.state);
        setStorageBackend('indexeddb');
        setHasExternalTabUpdate(false);
        setDbReadError(null);
        setExistingDbConflict(null);
      } else {
        setPersistenceNotice(res.error);
      }
    } finally {
      setIsResolvingConflict(false);
    }
  };

  const handleRetryPersistence = async () => {
    if (isRetryingPersistence) return;
    setIsRetryingPersistence(true);
    setPersistenceNotice(null);
    try {
      const res = await retryIndexedDbPersistence(stateRef.current);
      setStorageBackend(getCurrentStorageBackend());
      if (res.ok) {
        setDbReadError(null);
        setLegacyStatus('none');
        setExistingDbConflict(null);
      } else if (res.reason === 'existing_db_data') {
        setExistingDbConflict({
          dbRevision: res.dbRevision,
          existingDocsCount: res.existingDocsCount,
        });
        setPersistenceNotice(res.error);
      } else {
        setExistingDbConflict(null);
        setPersistenceNotice(
          res.error || 'Przeglądarka nadal blokuje trwały zapis w IndexedDB.'
        );
      }
    } finally {
      setIsRetryingPersistence(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmDialog) return;
    if (confirmDialog.kind === 'delete_doc') {
      const targetId = confirmDialog.doc.id;
      const liveDoc = stateRef.current.documents.find((d) => d.id === targetId);
      if (!liveDoc || liveDoc.isLocked) {
        setConfirmDialog(null);
        return;
      }
      setSelectedPrintIds((prev) => prev.filter((id) => id !== targetId));
      setState((prev) => {
        const remaining = prev.documents.filter(
          (d) => d.id !== targetId || Boolean(d.isLocked)
        );
        const nextActive =
          prev.activeDocumentId === targetId
            ? remaining[0]?.id ?? null
            : prev.activeDocumentId;
        return {
          ...prev,
          documents: remaining,
          activeDocumentId: nextActive,
        };
      });
    } else if (confirmDialog.kind === 'reset_doc') {
      const liveDoc = stateRef.current.documents.find((d) => d.id === confirmDialog.doc.id);
      if (!liveDoc || liveDoc.isLocked) {
        setConfirmDialog(null);
        return;
      }
      const cleared = clearDocumentFields(liveDoc, stateRef.current.profile);
      handleUpdateDocument(cleared);
    } else if (confirmDialog.kind === 'delete_supervision_pkg') {
      const targetId = confirmDialog.pkg.id;
      setState((prev) => ({
        ...prev,
        supervisionPackages: prev.supervisionPackages.filter((p) => p.id !== targetId),
      }));
      setSupervisionFeedback({
        type: 'info',
        message: `Usunięto paczkę nauczyciela „${resolvePackageTeacherName(confirmDialog.pkg)}” i przeliczono sprawozdania klas.`,
      });
    } else if (confirmDialog.kind === 'import_backup') {
      setBackupImportError(null);
      if (backupDownloadFirst) {
        const dlOk = exportStateAsJson(stateRef.current);
        if (!dlOk) {
          setBackupImportError(
            'Nie udało się pobrać kopii zapasowej bieżących danych przed nadpisaniem. Zmień opcję lub sprawdź blokadę pobierania w przeglądarce.'
          );
          return;
        }
      }
      const next = confirmDialog.nextState;
      if (storageBackend === 'indexeddb') {
        const res = await saveAppStateImmediate(next, {
          replaceAll: true,
          forceOverwriteRevision: true,
        });
        setStorageBackend(getCurrentStorageBackend());
        if (!res.ok && res.reason !== 'unavailable') {
          setBackupImportError(
            res.error ||
              'Nie udało się zapisać zaimportowanych danych w IndexedDB. Poprzednie dane zostały zachowane.'
          );
          return;
        }
      }
      skipNextAutoSaveRef.current = true;
      setState(next);
      setYearFilter('all');
      setSelectedPrintIds([]);
      setActiveTab('kreator');
      setHasExternalTabUpdate(false);
      setExistingDbConflict(null);
    } else if (confirmDialog.kind === 'overwrite_existing_db') {
      setBackupImportError(null);
      const dlOk = exportStateAsJson(stateRef.current);
      if (!dlOk) {
        setBackupImportError(
          'Nie udało się pobrać kopii zapasowej stanu z pamięci RAM przed nadpisaniem bazy. Sprawdź uprawnienia pobierania w przeglądarce lub wybierz „Wczytaj dane z bazy”.'
        );
        return;
      }
      const res = await retryIndexedDbPersistence(stateRef.current, {
        forceOverwriteExistingDb: true,
      });
      setStorageBackend(getCurrentStorageBackend());
      if (!res.ok) {
        setBackupImportError(
          res.error || 'Nie udało się zapisać danych w bazie IndexedDB.'
        );
        return;
      }
      setExistingDbConflict(null);
      setDbReadError(null);
      setLegacyStatus('none');
      setPersistenceNotice(null);
    } else if (confirmDialog.kind === 'reset_all') {
      setBackupImportError(null);
      const fresh = createInitialAppState();
      const res = await resetAllStoredState(fresh);
      setStorageBackend(getCurrentStorageBackend());
      if (!res.ok && res.reason === 'error') {
        setBackupImportError(
          res.error || 'Nie udało się wyczyścić lokalnej bazy IndexedDB.'
        );
        return;
      }
      skipNextAutoSaveRef.current = true;
      setState(fresh);
      setYearFilter('all');
      setSelectedPrintIds([]);
      setActiveTab('kreator');
      setHasExternalTabUpdate(false);
      setLegacyStatus('none');
      setDbReadError(null);
      setExistingDbConflict(null);
      setRequiresTermsAcceptance(true);
      setBackupReminderMeta(getBackupReminderMeta());
    }
    setBackupImportError(null);
    setConfirmDialog(null);
  };

  const finalizeSupervisionBatch = (
    parsedItems: Array<
      | { fileName: string; ok: true; pkg: TeacherSupervisionPackage }
      | { fileName: string; ok: false; error: string }
    >,
    decisions: Record<string, NameCollisionResolution>
  ) => {
    const batchImportedAt = new Date().toISOString();
    const summary = mergeSupervisionBatch(
      stateRef.current.supervisionPackages,
      parsedItems,
      decisions,
      batchImportedAt
    );

    if (summary.added > 0 || summary.unchanged > 0) {
      setState((prev) => ({
        ...prev,
        supervisionPackages: summary.working,
      }));
    }

    if (summary.diffs.length > 0) {
      const combined = [...diffQueueRef.current, ...summary.diffs];
      setDiffQueue(combined);
      setDiffQueueTotal(combined.length);
    }

    if (
      summary.errors.length > 0 &&
      summary.added === 0 &&
      summary.diffs.length === 0 &&
      summary.unchanged === 0
    ) {
      setSupervisionFeedback({
        type: 'error',
        message: summary.errors[0] ?? 'Nie udało się zaimportować wybranych plików.',
      });
    } else {
      const parts: string[] = [];
      if (summary.added > 0) parts.push(`dodano nowe paczki: ${summary.added}`);
      if (summary.diffs.length > 0) parts.push(`do porównania wersji: ${summary.diffs.length}`);
      if (summary.unchanged > 0) parts.push(`bez zmian w treści: ${summary.unchanged}`);
      if (summary.errors.length > 0) parts.push(`błędne pliki: ${summary.errors.length}`);
      setSupervisionFeedback({
        type: summary.errors.length > 0 ? 'info' : 'success',
        message: `Zakończono import plików (${parts.join(', ')}). Zestawienia klasowe zostały zaktualizowane.`,
      });
    }
  };

  const handleImportSupervisionFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    if (fileArray.length > MAX_SUPERVISION_BATCH_FILES) {
      setSupervisionFeedback({
        type: 'error',
        message: `Jednorazowo można zaimportować maksymalnie ${MAX_SUPERVISION_BATCH_FILES} plików paczek nadzoru (wybrano ${fileArray.length}). Podziel pliki na mniejsze partie.`,
      });
      return;
    }

    const totalBatchBytes = fileArray.reduce(
      (sum, f) => sum + (Number.isFinite(f.size) && f.size > 0 ? f.size : 0),
      0
    );
    if (totalBatchBytes > MAX_SUPERVISION_BATCH_TOTAL_BYTES) {
      setSupervisionFeedback({
        type: 'error',
        message: `Łączny rozmiar wybranej partii (${formatFileSizeMiB(totalBatchBytes)}) przekracza limit ${Math.round(MAX_SUPERVISION_BATCH_TOTAL_BYTES / (1024 * 1024))} MiB. Importuj pliki mniejszymi grupami.`,
      });
      return;
    }

    const parsedItems: Array<
      | { fileName: string; ok: true; pkg: TeacherSupervisionPackage }
      | { fileName: string; ok: false; error: string }
    > = [];

    for (const file of fileArray) {
      try {
        const precheck = validateImportFileMetadata(file, { allowZip: false });
        if (!precheck.ok) {
          parsedItems.push({
            fileName: file.name,
            ok: false,
            error: precheck.error,
          });
          continue;
        }
        const text = await file.text();
        const parsed = validateAndParseSupervisionPackageJson(text);
        if (parsed.ok) {
          parsedItems.push({
            fileName: file.name,
            ok: true,
            pkg: parsed.pkg,
          });
        } else {
          parsedItems.push({
            fileName: file.name,
            ok: false,
            error: parsed.error,
          });
        }
      } catch {
        parsedItems.push({
          fileName: file.name,
          ok: false,
          error: 'Nie udało się odczytać pliku.',
        });
      }
    }

    const workingForCheck = [...stateRef.current.supervisionPackages];
    const collisions: Array<{
      incoming: TeacherSupervisionPackage;
      existing: TeacherSupervisionPackage;
    }> = [];

    for (const item of parsedItems) {
      if (!item.ok) continue;
      const incoming = item.pkg;
      const exactMatch = workingForCheck.some((p) => p.teacherKey === incoming.teacherKey);
      if (!exactMatch) {
        const nameIdx = findNameOnlySupervisionMatchIndex(workingForCheck, incoming);
        if (nameIdx !== -1 && workingForCheck[nameIdx]) {
          collisions.push({ incoming, existing: workingForCheck[nameIdx]! });
        } else {
          workingForCheck.push(incoming);
        }
      }
    }

    if (collisions.length > 0) {
      setPendingSupervisionBatch({
        parsedItems,
        collisions,
        decisions: {},
      });
      return;
    }

    finalizeSupervisionBatch(parsedItems, {});
  };

  const handleResolveSupervisionNameCollision = (choice: NameCollisionResolution) => {
    if (!pendingSupervisionBatch) return;
    const answeredCount = Object.keys(pendingSupervisionBatch.decisions).length;
    const currentCollision = pendingSupervisionBatch.collisions[answeredCount];
    if (!currentCollision) return;

    const nextDecisions: Record<string, NameCollisionResolution> = {
      ...pendingSupervisionBatch.decisions,
      [currentCollision.incoming.id]: choice,
    };

    if (answeredCount + 1 >= pendingSupervisionBatch.collisions.length) {
      const { parsedItems } = pendingSupervisionBatch;
      setPendingSupervisionBatch(null);
      finalizeSupervisionBatch(parsedItems, nextDecisions);
    } else {
      setPendingSupervisionBatch({
        ...pendingSupervisionBatch,
        decisions: nextDecisions,
      });
    }
  };

  const handleResolveSupervisionDiff = (decisions: Record<string, 'incoming' | 'existing'>) => {
    const currentDiff = diffQueue[0];
    if (!currentDiff) return;
    const mergedPkg = applySupervisionDiffDecisions(currentDiff, decisions);
    setState((prev) => ({
      ...prev,
      supervisionPackages: prev.supervisionPackages.map((p) =>
        p.id === mergedPkg.id ? mergedPkg : p
      ),
    }));
    setDiffQueue((prev) => prev.slice(1));
    setSupervisionFeedback({
      type: 'success',
      message: `Zastosowano wybrane zmiany dla nauczyciela „${resolvePackageTeacherName(mergedPkg)}” i przeliczono klasy.`,
    });
  };

  const handleSkipSupervisionDiff = () => {
    setDiffQueue((prev) => prev.slice(1));
  };

  const handleUpdateSupervisionClassNotes = (notesKey: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      supervisionClassNotes: {
        ...prev.supervisionClassNotes,
        [notesKey]: notes,
      },
    }));
  };

  const handleTogglePrintSupervisionClass = (className: string) => {
    setSelectedPrintClasses((prev) =>
      prev.includes(className)
        ? prev.filter((item) => item !== className)
        : [...prev, className]
    );
  };

  const handleToggleSelectAllSupervisionClasses = () => {
    if (supervisionReports.length === 0) return;
    setSelectedPrintClasses(supervisionReports.map((r) => r.className));
  };

  const handleClearPrintSupervisionClasses = () => {
    setSelectedPrintClasses([]);
  };

  const handleChangeSupervisionYearFilter = (nextYear: string) => {
    setSupervisionYearFilter(nextYear);
    setSelectedPrintClasses([]);
    setSelectedSupervisionClass(null);
  };

  const handleChangeSupervisionSemesterFilter = (nextSemester: 'all' | SemesterType) => {
    setSupervisionSemesterFilter(nextSemester);
    setSelectedPrintClasses([]);
    setSelectedSupervisionClass(null);
  };

  const handlePrintSupervisionClass = (report: ClassCollectiveReport) => {
    flushSync(() => {
      setPrintInstructionRoles(null);
      setPrintOverrideDocs(null);
      setPrintSupervisionReports([report]);
    });
    const yearSuffix = supervisionYearFilter !== 'all' ? ` (${supervisionYearFilter})` : '';
    triggerWindowPrint(
      `Zbiorcze sprawozdanie - Klasa ${report.className}${yearSuffix}`,
      () => {
        setPrintSupervisionReports(null);
      }
    );
  };

  const handlePrintAllSupervisionClasses = () => {
    if (supervisionBatchReports.length === 0) return;
    flushSync(() => {
      setPrintInstructionRoles(null);
      setPrintOverrideDocs(null);
      setPrintSupervisionReports(supervisionBatchReports);
    });
    const yearSuffix =
      supervisionYearFilter !== 'all' ? ` - Rok ${supervisionYearFilter}` : '';
    const classesSummary =
      selectedPrintClasses.length > 0 && supervisionBatchReports.length <= 5
        ? ` [${supervisionBatchReports.map((r) => r.className).join(', ')}]`
        : '';
    triggerWindowPrint(
      `Zbiorcze sprawozdania klas${yearSuffix}${classesSummary} (${supervisionBatchReports.length})`,
      () => {
        setPrintSupervisionReports(null);
      }
    );
  };

  const handlePrintActiveDocument = () => {
    if (!activeDoc) return;
    flushSync(() => {
      setPrintInstructionRoles(null);
      setPrintSupervisionReports(null);
      setPrintOverrideDocs([activeDoc]);
    });
    triggerWindowPrint(activeDoc.title || 'Sprawozdanie szkolne', () => {
      setPrintOverrideDocs(null);
    });
  };

  const handlePrintBatch = () => {
    if (batchDocuments.length === 0) return;
    const yearSuffix = yearFilter !== 'all' ? ` (${yearFilter})` : '';
    flushSync(() => {
      setPrintInstructionRoles(null);
      setPrintSupervisionReports(null);
      setPrintOverrideDocs(batchDocuments);
    });
    triggerWindowPrint(
      `Komplet sprawozdań${yearSuffix} - ${batchDocuments.length} dok.`,
      () => {
        setPrintOverrideDocs(null);
      }
    );
  };

  const handleCancelPdf = () => {
    pdfAbortControllerRef.current?.abort();
  };

  const runPdfExportForRender = async (
    setupPrintState: () => void,
    filename: string,
    expectedDocCount = 1
  ) => {
    if (isGeneratingPdf) return;
    const controller = new AbortController();
    pdfAbortControllerRef.current = controller;
    setPdfNotice(null);
    setIsGeneratingPdf(true);
    setPdfProgress({
      phase: 'preparing',
      currentDocument: 0,
      totalDocuments: Math.max(1, expectedDocCount),
      pagesGenerated: 0,
      percent: 5,
    });

    try {
      flushSync(() => {
        setupPrintState();
      });

      if (typeof document !== 'undefined' && document.fonts && 'ready' in document.fonts) {
        await Promise.resolve(document.fonts.ready).catch(() => undefined);
      }

      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            resolve();
          });
        });
      });

      const container = printAreaRef.current;
      const paginatedDocs = container
        ? Array.from(container.querySelectorAll<HTMLElement>('.a4-document'))
        : [];
      const sheets =
        paginatedDocs.length > 0
          ? paginatedDocs
          : container
            ? Array.from(container.querySelectorAll<HTMLElement>('.a4-sheet'))
            : [];
      const result = await exportElementsToPdf(sheets, filename, {
        signal: controller.signal,
        onProgress: (nextProgress) => {
          setPdfProgress(nextProgress);
        },
      });

      if (result.ok) {
        if (result.skipped && result.skipped.length > 0) {
          const skippedCount = result.skipped.length;
          const previewTitles = result.skipped
            .slice(0, 3)
            .map((s) => s.title)
            .join(', ');
          const ellipsis = skippedCount > 3 ? '…' : '';
          setPdfNotice({
            type: 'warning',
            message: `Pominięto ${skippedCount} z ${sheets.length} kart podczas generowania PDF (${previewTitles}${ellipsis}) — zapisano ${result.pageCount} ${result.pageCount === 1 ? 'stronę A4' : 'stron A4'} w pliku „${result.filename}”.`,
          });
        } else {
          setPdfNotice({
            type: 'success',
            message: `Pobrano plik PDF „${result.filename}” (${result.pageCount} ${result.pageCount === 1 ? 'strona A4' : 'stron A4'}).`,
          });
        }
      } else if (result.cancelled) {
        setPdfNotice({
          type: 'warning',
          message: result.error,
        });
      } else {
        setPdfNotice({
          type: 'error',
          message: result.error,
        });
      }
    } finally {
      pdfAbortControllerRef.current = null;
      setPrintOverrideDocs(null);
      setPrintSupervisionReports(null);
      setPrintInstructionRoles(null);
      setIsGeneratingPdf(false);
      setPdfProgress(null);
    }
  };

  const getInstructionExportLabel = (roles: InstructionRole[]): string => {
    const normalized = roles.length > 0 ? roles : DEFAULT_INSTRUCTION_PRINT_ROLES;
    const firstRole = normalized[0];
    if (normalized.length === 1 && firstRole) {
      return `Instrukcja obslugi - ${INSTRUCTION_GUIDES[firstRole].tabLabel} (E-Sprawozdania v${APP_VERSION})`;
    }
    return `Instrukcja obslugi - Komplet 3 role (E-Sprawozdania v${APP_VERSION})`;
  };

  const handleDownloadInstructionPdf = (roles: InstructionRole[]) => {
    const targetRoles = roles.length > 0 ? roles : DEFAULT_INSTRUCTION_PRINT_ROLES;
    void runPdfExportForRender(
      () => {
        setPrintOverrideDocs(null);
        setPrintSupervisionReports(null);
        setPrintInstructionRoles(targetRoles);
      },
      getInstructionExportLabel(targetRoles),
      targetRoles.length
    );
  };

  const handlePrintInstructions = (roles: InstructionRole[]) => {
    const targetRoles = roles.length > 0 ? roles : DEFAULT_INSTRUCTION_PRINT_ROLES;
    flushSync(() => {
      setPrintOverrideDocs(null);
      setPrintSupervisionReports(null);
      setPrintInstructionRoles(targetRoles);
    });
    triggerWindowPrint(getInstructionExportLabel(targetRoles), () => {
      setPrintInstructionRoles(null);
    });
  };

  const openInstructions = (role: InstructionRole = 'nauczyciel') => {
    setInstructionRole(role);
    setAboutSection('instrukcja');
    setActiveTab('o_programie');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadPdfSupervisionClass = (report: ClassCollectiveReport) => {
    const yearSuffix = supervisionYearFilter !== 'all' ? ` (${supervisionYearFilter})` : '';
    void runPdfExportForRender(
      () => {
        setPrintInstructionRoles(null);
        setPrintOverrideDocs(null);
        setPrintSupervisionReports([report]);
      },
      `Zbiorcze sprawozdanie - Klasa ${report.className}${yearSuffix}`,
      1
    );
  };

  const handleDownloadPdfAllSupervisionClasses = () => {
    if (supervisionBatchReports.length === 0) return;
    const yearSuffix =
      supervisionYearFilter !== 'all' ? ` - Rok ${supervisionYearFilter}` : '';
    const classesSummary =
      selectedPrintClasses.length > 0 && supervisionBatchReports.length <= 5
        ? ` [${supervisionBatchReports.map((r) => r.className).join(', ')}]`
        : '';
    void runPdfExportForRender(
      () => {
        setPrintInstructionRoles(null);
        setPrintOverrideDocs(null);
        setPrintSupervisionReports(supervisionBatchReports);
      },
      `Zbiorcze sprawozdania klas${yearSuffix}${classesSummary} (${supervisionBatchReports.length})`,
      supervisionBatchReports.length
    );
  };

  const handleDownloadPdfActiveDocument = () => {
    if (!activeDoc) return;
    void runPdfExportForRender(
      () => {
        setPrintInstructionRoles(null);
        setPrintSupervisionReports(null);
        setPrintOverrideDocs([activeDoc]);
      },
      activeDoc.title || 'Sprawozdanie szkolne',
      1
    );
  };

  const handleDownloadPdfBatch = () => {
    if (batchDocuments.length === 0) return;
    const yearSuffix = yearFilter !== 'all' ? ` (${yearFilter})` : '';
    void runPdfExportForRender(
      () => {
        setPrintInstructionRoles(null);
        setPrintSupervisionReports(null);
        setPrintOverrideDocs(batchDocuments);
      },
      `Komplet sprawozdań${yearSuffix} - ${batchDocuments.length} dok.`,
      batchDocuments.length
    );
  };

  const handleDownloadPdf = () => {
    if (activeTab === 'o_programie' && aboutSection === 'instrukcja') {
      handleDownloadInstructionPdf([instructionRole]);
      return;
    }
    if (activeTab === 'nadzor') {
      handleDownloadPdfAllSupervisionClasses();
      return;
    }
    if (docsToPrint.length === 0) return;
    if (printMode === 'active' && activeDoc) {
      handleDownloadPdfActiveDocument();
      return;
    }
    const yearSuffix = yearFilter !== 'all' ? ` (${yearFilter})` : '';
    void runPdfExportForRender(
      () => {
        setPrintInstructionRoles(null);
        setPrintSupervisionReports(null);
        setPrintOverrideDocs(null);
      },
      `Komplet sprawozdań${yearSuffix} - ${docsToPrint.length} dok.`,
      docsToPrint.length
    );
  };

  const handlePrint = () => {
    if (activeTab === 'o_programie' && aboutSection === 'instrukcja') {
      handlePrintInstructions([instructionRole]);
      return;
    }
    if (activeTab === 'nadzor') {
      handlePrintAllSupervisionClasses();
      return;
    }
    if (docsToPrint.length === 0) return;
    if (printMode === 'active' && activeDoc) {
      handlePrintActiveDocument();
      return;
    }
    const yearSuffix = yearFilter !== 'all' ? ` (${yearFilter})` : '';
    flushSync(() => {
      setPrintInstructionRoles(null);
      setPrintSupervisionReports(null);
      setPrintOverrideDocs(null);
    });
    triggerWindowPrint(
      `Komplet sprawozdań${yearSuffix} - ${docsToPrint.length} dok.`
    );
  };

  const renderedPrintDocs = printOverrideDocs ?? docsToPrint;

  const canInsertConclusionsToActive =
    !!activeDoc &&
    !activeDoc.isLocked &&
    (activeDoc.type === 'efekty_nauczania' ||
      activeDoc.type === 'zbiorcze_efekty' ||
      activeDoc.type === 'podsumowanie_specjalisty' ||
      activeDoc.type === 'opinia_funkcjonowania_ucznia');

  const isInstructionViewActive = activeTab === 'o_programie' && aboutSection === 'instrukcja';

  const hasPrintableContent = isInstructionViewActive
    ? true
    : activeTab === 'nadzor'
      ? supervisionReports.length > 0
      : docsToPrint.length > 0;

  const backupReminder = useMemo(
    () => shouldShowBackupReminder(state, backupReminderMeta),
    [state, backupReminderMeta]
  );

  const isOnboardingLocked = !isHydrating && requiresTermsAcceptance;

  const pwaUpdateBlockReason = isGeneratingPdf
    ? 'Trwa generowanie pliku PDF — poczekaj na zakończenie lub anuluj przed aktualizacją.'
    : storageBackend === 'memory' || saveStatus === 'memory_only'
      ? 'Aplikacja działa w trybie pamięci RAM. Najpierw pobierz kopię JSON lub przywróć zapis w IndexedDB.'
      : saveStatus === 'conflict'
        ? 'Najpierw rozwiąż konflikt wersji danych między kartami.'
        : isOnboardingLocked
          ? 'Najpierw zapoznaj się z dokumentami prawnymi i zatwierdź zgodę.'
          : confirmDialog ||
              sharePhrasesModalMode !== null ||
              pendingSupervisionBatch !== null ||
              diffQueue.length > 0 ||
              rolloverOpen ||
              exportSupervisionOpen ||
              exportCoordinatorOpen
            ? 'Zamknij lub zakończ otwarte okno importu, eksportu lub potwierdzenia przed przeładowaniem.'
            : null;

  const handleApplyPwaUpdate = async () => {
    if (pwaUpdateBlockReason || isApplyingPwaUpdate) return;
    setIsApplyingPwaUpdate(true);
    try {
      const saveRes = await waitForPendingAppStateSave();
      if (!saveRes.ok) {
        setPersistenceNotice(
          saveRes.error || 'Nie udało się zapisać zmian w IndexedDB przed aktualizacją aplikacji.'
        );
        return;
      }
      markPendingPostUpdateReload(APP_VERSION);
      const applied = await applyPwaUpdate();
      if (!applied) {
        clearPendingPostUpdateReload();
      }
    } catch {
      clearPendingPostUpdateReload();
      setPersistenceNotice('Nie udało się uruchomić aktualizacji aplikacji. Spróbuj ponownie.');
    } finally {
      setIsApplyingPwaUpdate(false);
    }
  };

  const handleDismissPostUpdateNotice = () => {
    acknowledgePostUpdateNotice(APP_VERSION);
    setPostUpdateNotice({ show: false, previousVersion: null });
  };

  const handleOpenChangelogFromNotice = () => {
    acknowledgePostUpdateNotice(APP_VERSION);
    setPostUpdateNotice({ show: false, previousVersion: null });
    setAboutSection('changelog');
    setActiveTab('o_programie');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <div
        ref={appShellRef}
        aria-hidden={isOnboardingLocked || undefined}
        className="min-h-screen flex flex-col"
      >
      <TopBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onDownloadPdf={handleDownloadPdf}
        onPrint={handlePrint}
        hasDocuments={hasPrintableContent}
        isGeneratingPdf={isGeneratingPdf}
        pdfProgress={pdfProgress}
      />

      {pwaUpdateState.promptVisible && (
        <div
          role="status"
          className="no-print border-b border-blue-200 bg-blue-50 px-4 md:px-6 py-2.5 text-xs text-blue-950"
        >
          <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <RefreshCw className="w-4 h-4 text-blue-900 shrink-0" />
              <span>
                Dostępna jest nowa wersja aplikacji E-Sprawozdania.
                {pwaUpdateBlockReason ? ` ${pwaUpdateBlockReason}` : ' Zapisz zmiany i przeładuj, aby zaktualizować.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(pwaUpdateBlockReason) || isApplyingPwaUpdate}
                onClick={() => void handleApplyPwaUpdate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isApplyingPwaUpdate ? 'animate-spin' : ''}`} />
                <span>{isApplyingPwaUpdate ? 'Zapisywanie i aktualizacja…' : 'Zaktualizuj teraz'}</span>
              </button>
              <button
                type="button"
                onClick={dismissPwaUpdatePrompt}
                className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-950 hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Później
              </button>
            </div>
          </div>
        </div>
      )}

      {postUpdateNotice.show && !isOnboardingLocked && (
        <div
          role="status"
          className="no-print border-b border-emerald-200 bg-emerald-50 px-4 md:px-6 py-2.5 text-xs text-emerald-950"
        >
          <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Zaktualizowano program do wersji{' '}
                <strong className="font-mono-tabular">v{APP_VERSION}</strong>
                {postUpdateNotice.previousVersion ? (
                  <>
                    {' '}
                    (z wersji{' '}
                    <span className="font-mono-tabular">v{postUpdateNotice.previousVersion}</span>)
                  </>
                ) : null}
                . Sprawdź listę nowości i zmian.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleOpenChangelogFromNotice}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>Zobacz historię zmian</span>
              </button>
              <button
                type="button"
                onClick={handleDismissPostUpdateNotice}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-950 hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Zamknij
              </button>
            </div>
          </div>
        </div>
      )}

      {isGeneratingPdf && pdfProgress && (
        <PdfProgressBar progress={pdfProgress} onCancel={handleCancelPdf} />
      )}

      {pdfNotice && (
        <div
          role={pdfNotice.type === 'error' ? 'alert' : 'status'}
          className={`no-print border-b px-4 md:px-6 py-2.5 text-xs ${
            pdfNotice.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-950'
              : pdfNotice.type === 'warning'
                ? 'border-amber-300 bg-amber-50 text-amber-950'
                : 'border-emerald-200 bg-emerald-50 text-emerald-950'
          }`}
        >
          <div className="mx-auto max-w-[1440px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              {pdfNotice.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
              ) : pdfNotice.type === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              )}
              <span>{pdfNotice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setPdfNotice(null)}
              aria-label="Zamknij komunikat PDF"
              className="rounded p-1 text-slate-500 hover:bg-white/70 hover:text-slate-900 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {saveStatus === 'conflict' && (
        <div
          role="alert"
          className="no-print border-b border-red-300 bg-red-50 px-4 md:px-6 py-2.5 text-xs text-red-950"
        >
          <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
              <span>
                Wykryto konflikt wersji danych — baza została zaktualizowana w innej karcie. Zapis z tej karty został wstrzymany, aby nie nadpisać nowszych zmian.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadBackupJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Pobierz swoje zmiany (JSON)</span>
              </button>
              <button
                type="button"
                disabled={isResolvingConflict}
                onClick={() => void handleReloadFromDb()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isResolvingConflict ? 'Wczytywanie…' : 'Wczytaj nowszą wersję z bazy'}</span>
              </button>
            </div>
          </div>
          {persistenceNotice && (
            <p className="mx-auto max-w-[1440px] mt-1.5 text-[11px] font-medium text-red-800">
              {persistenceNotice}
            </p>
          )}
        </div>
      )}

      {saveStatus !== 'conflict' &&
        (storageBackend === 'memory' || saveStatus === 'memory_only') && (
          <div
            role="alert"
            className="no-print border-b border-amber-300 bg-amber-50 px-4 md:px-6 py-2.5 text-xs text-amber-950"
          >
            <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Tryb awaryjny — aplikacja działa wyłącznie w pamięci RAM (brak trwałego zapisu w IndexedDB). Zmiany mogą zniknąć po odświeżeniu lub zamknięciu karty.
                  {legacyStatus === 'migration_write_failed'
                    ? ' Starsze dane w localStorage nie zostały usunięte.'
                    : dbReadError
                      ? ` (${dbReadError})`
                      : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadBackupJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Pobierz kopię JSON</span>
                </button>
                {existingDbConflict ? (
                  <>
                    <button
                      type="button"
                      disabled={isResolvingConflict}
                      onClick={() => void handleReloadFromDb()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isResolvingConflict ? 'Wczytywanie…' : 'Wczytaj dane z bazy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDialog({
                          kind: 'overwrite_existing_db',
                          dbRevision: existingDbConflict.dbRevision,
                          existingDocsCount: existingDbConflict.existingDocsCount,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Nadpisz bazę (z kopią JSON)</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isRetryingPersistence}
                    onClick={() => void handleRetryPersistence()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {isRetryingPersistence ? 'Próba zapisu…' : 'Ponów zapis w IndexedDB'}
                    </span>
                  </button>
                )}
              </div>
            </div>
            {persistenceNotice && (
              <p className="mx-auto max-w-[1440px] mt-1.5 text-[11px] font-medium text-amber-900">
                {persistenceNotice}
              </p>
            )}
          </div>
        )}

      {saveStatus === 'error' && storageBackend === 'indexeddb' && (
        <div
          role="alert"
          className="no-print border-b border-red-200 bg-red-50 px-4 md:px-6 py-2.5 text-xs text-red-900"
        >
          <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
              <span>
                {legacyStatus === 'corrupted' || legacyStatus === 'read_error'
                  ? 'Wykryto problem z odczytem starszych danych z localStorage — oryginalny wpis został zachowany bez usunięcia. Pobierz kopię JSON lub kontynuuj ostrożnie.'
                  : 'Nie udało się zapisać zmian w bazie IndexedDB. Pobierz kopię JSON, aby zabezpieczyć dane.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadBackupJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Pobierz kopię JSON</span>
              </button>
              {existingDbConflict ? (
                <>
                  <button
                    type="button"
                    disabled={isResolvingConflict}
                    onClick={() => void handleReloadFromDb()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isResolvingConflict ? 'Wczytywanie…' : 'Wczytaj dane z bazy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDialog({
                        kind: 'overwrite_existing_db',
                        dbRevision: existingDbConflict.dbRevision,
                        existingDocsCount: existingDbConflict.existingDocsCount,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Nadpisz bazę (z kopią JSON)</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={isRetryingPersistence}
                  onClick={() => void handleRetryPersistence()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isRetryingPersistence ? 'Zapisywanie…' : 'Ponów zapis'}</span>
                </button>
              )}
            </div>
          </div>
          {persistenceNotice && (
            <p className="mx-auto max-w-[1440px] mt-1.5 text-[11px] font-medium text-red-800">
              {persistenceNotice}
            </p>
          )}
        </div>
      )}

      {persistenceNotice &&
        saveStatus !== 'conflict' &&
        !(saveStatus === 'error' && storageBackend === 'indexeddb') &&
        storageBackend === 'indexeddb' &&
        saveStatus !== 'memory_only' && (
          <div
            role="alert"
            className="no-print border-b border-amber-300 bg-amber-50 px-4 md:px-6 py-2.5 text-xs text-amber-950"
          >
            <div className="mx-auto max-w-[1440px] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>{persistenceNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setPersistenceNotice(null)}
                aria-label="Zamknij komunikat zapisu"
                className="rounded p-1 text-slate-500 hover:bg-white/70 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {hasExternalTabUpdate && saveStatus !== 'conflict' && (
        <div
          role="status"
          className="no-print border-b border-amber-200 bg-amber-50 px-4 md:px-6 py-2.5 text-xs text-amber-950"
        >
          <div className="mx-auto max-w-[1440px] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Dane zostały zmienione w innej karcie. Wczytaj najnowszą wersję z bazy, aby uniknąć konfliktu zapisu.
              </span>
            </div>
            <button
              type="button"
              disabled={isResolvingConflict}
              onClick={() => void handleReloadFromDb()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isResolvingConflict ? 'Wczytywanie…' : 'Wczytaj z bazy'}</span>
            </button>
          </div>
        </div>
      )}

      {!isHydrating &&
        !requiresTermsAcceptance &&
        backupReminder.show &&
        backupReminder.reason &&
        activeTab !== 'kopia_json' &&
        saveStatus !== 'conflict' &&
        storageBackend !== 'memory' && (
          <BackupReminderBanner
            reason={backupReminder.reason}
            daysSinceLastBackup={backupReminder.daysSinceLastBackup}
            onDownloadBackupNow={handleDownloadBackupJson}
            onGoToBackupTab={() => setActiveTab('kopia_json')}
            onSnooze={() => {
              void snoozeBackupReminder();
            }}
          />
        )}

      {/* Main Interactive Workspace (hidden when printing) */}
      <main className="flex-1 flex flex-col no-print">
        {isHydrating ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-blue-900 animate-spin mb-3" />
            <p className="text-sm font-medium text-slate-800">
              Wczytywanie lokalnego archiwum (IndexedDB)…
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Wszystkie dokumenty są przechowywane bezpiecznie w pamięci przeglądarki.
            </p>
          </div>
        ) : (
          <>
        {activeTab === 'profil' && (
          <ProfileView
            profile={state.profile}
            documentsCount={state.documents.length}
            onChange={updateProfile}
            onApplyToAllDocuments={applyProfileToAllDocuments}
          />
        )}

        {activeTab === 'baza_wnioskow' && (
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-600">
                Wczytywanie bazy wniosków…
              </div>
            }
          >
            <WnioskiDatabaseView
              customWnioski={state.customWnioski}
              customTemplates={state.customTemplates}
              canInsertIntoActive={canInsertConclusionsToActive}
              activeDocumentTitle={activeDoc?.title}
              activeDocumentLocked={Boolean(activeDoc?.isLocked)}
              onInsertToActive={(text) => handleInsertConclusion(text, 'append')}
              onAddCustomWniosek={handleAddCustomWniosek}
              onDeleteCustomWniosek={handleDeleteCustomWniosek}
              onAddCustomTemplate={handleAddCustomTemplate}
              onUpdateCustomTemplate={handleUpdateCustomTemplate}
              onDeleteCustomTemplate={handleDeleteCustomTemplate}
              onOpenShareModal={(mode) => setSharePhrasesModalMode(mode)}
            />
          </Suspense>
        )}

        {activeTab === 'nadzor' && (
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-600">
                Wczytywanie panelu nadzoru…
              </div>
            }
          >
            <DirectorSupervisionView
              packages={state.supervisionPackages}
              reports={supervisionReports}
              availableYears={availableSupervisionYears}
              yearFilter={supervisionYearFilter}
              semesterFilter={supervisionSemesterFilter}
              selectedClassName={selectedSupervisionClass}
              selectedPrintClasses={selectedPrintClasses}
              importFeedback={supervisionFeedback}
              onChangeYearFilter={handleChangeSupervisionYearFilter}
              onChangeSemesterFilter={handleChangeSupervisionSemesterFilter}
              onSelectClass={setSelectedSupervisionClass}
              onTogglePrintClass={handleTogglePrintSupervisionClass}
              onToggleSelectAllClasses={handleToggleSelectAllSupervisionClasses}
              onClearPrintClasses={handleClearPrintSupervisionClasses}
              onImportFiles={(files) => {
                void handleImportSupervisionFiles(files);
              }}
              onUpdateClassNotes={handleUpdateSupervisionClassNotes}
              onRequestDeletePackage={(pkg) =>
                setConfirmDialog({ kind: 'delete_supervision_pkg', pkg })
              }
              onDownloadClassPdf={handleDownloadPdfSupervisionClass}
              onPrintClass={handlePrintSupervisionClass}
              onGenerateBatchPdf={handleDownloadPdfAllSupervisionClasses}
              isGeneratingPdf={isGeneratingPdf}
              pdfProgress={pdfProgress}
              onCancelPdf={handleCancelPdf}
              onOpenInstructions={() => openInstructions('dyrektor')}
            />
          </Suspense>
        )}

        {activeTab === 'kopia_json' && (
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-600">
                Wczytywanie panelu kopii zapasowej…
              </div>
            }
          >
            <BackupJsonView
              state={state}
              lastBackupExportAt={backupReminderMeta.lastBackupExportAt}
              lastPartialBackupExportAt={backupReminderMeta.lastPartialBackupExportAt}
              onImportState={(nextState, warnings) => {
                setBackupDownloadFirst(true);
                setConfirmDialog({ kind: 'import_backup', nextState, warnings });
              }}
              onRequestFullReset={() => setConfirmDialog({ kind: 'reset_all' })}
              onOpenShareModal={(mode) => setSharePhrasesModalMode(mode)}
              onOpenSupervisionExport={() => setExportSupervisionOpen(true)}
              onGoToSupervision={() => setActiveTab('nadzor')}
            />
          </Suspense>
        )}

        {activeTab === 'o_programie' && (
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-600">
                Wczytywanie informacji o programie…
              </div>
            }
          >
            <AboutView
              activeSection={aboutSection}
              onChangeSection={setAboutSection}
              instructionRole={instructionRole}
              onChangeInstructionRole={setInstructionRole}
              onDownloadInstructionPdf={handleDownloadInstructionPdf}
              onPrintInstructions={handlePrintInstructions}
              isGeneratingPdf={isGeneratingPdf}
              pwaUpdateState={pwaUpdateState}
              pwaUpdateBlockReason={pwaUpdateBlockReason}
              isApplyingPwaUpdate={isApplyingPwaUpdate}
              onCheckPwaUpdate={checkForPwaUpdate}
              onApplyPwaUpdate={handleApplyPwaUpdate}
            />
          </Suspense>
        )}

        {activeTab === 'kreator' && (
          <div className="flex-1 flex flex-col lg:flex-row max-w-[1440px] w-full mx-auto bg-white border-x border-slate-200/80">
            <DocumentSidebar
              documents={state.documents}
              filteredDocuments={sidebarFilteredDocuments}
              activeDocumentId={activeDoc?.id ?? null}
              availableYears={availableYears}
              yearFilter={yearFilter}
              searchQuery={sidebarSearchQuery}
              sortBy={sidebarSortBy}
              currentProfileYear={state.profile.schoolYear.trim()}
              printMode={printMode}
              selectedPrintIds={selectedPrintIds}
              batchDocumentsCount={batchDocuments.length}
              selectedBatchCount={selectedBatchDocuments.length}
              onChangeYearFilter={handleChangeYearFilter}
              onChangeSearchQuery={setSidebarSearchQuery}
              onChangeSortBy={setSidebarSortBy}
              onChangePrintMode={setPrintMode}
              onTogglePrintSelect={handleTogglePrintSelect}
              onToggleSelectAllFiltered={handleToggleSelectAllFiltered}
              onClearPrintSelection={handleClearPrintSelection}
              onDownloadPdfBatch={handleDownloadPdfBatch}
              onPrintBatch={handlePrintBatch}
              isGeneratingPdf={isGeneratingPdf}
              pdfProgress={pdfProgress}
              onCancelPdf={handleCancelPdf}
              onSelectDocument={(id) =>
                setState((prev) => ({ ...prev, activeDocumentId: id }))
              }
              onAddDocument={handleAddDocument}
              onDuplicateDocument={handleDuplicateDocument}
              onToggleDocumentLock={handleToggleDocumentLock}
              onRequestDeleteDocument={(doc) => {
                if (!doc.isLocked) {
                  setConfirmDialog({ kind: 'delete_doc', doc });
                }
              }}
              onOpenNewYearModal={() => setRolloverOpen(true)}
              onOpenCoordinatorExport={() => setExportCoordinatorOpen(true)}
              onOpenSupervisionExport={() => setExportSupervisionOpen(true)}
              onOpenInstructions={() => openInstructions('nauczyciel')}
            />

            {/* Editor + Live Print Preview Workspace */}
            <div className="flex-1 flex flex-col min-w-0 bg-slate-50/40">
              {/* Workspace sub-toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 md:px-6 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  {!state.profile.fullName ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab('profil')}
                      className="inline-flex items-center gap-1.5 font-medium text-blue-900 hover:underline cursor-pointer"
                    >
                      <UserCog className="w-3.5 h-3.5" />
                      <span>Uzupełnij profil nauczyciela, aby automatycznie wypełniać karty</span>
                    </button>
                  ) : (
                    <span>
                      Profil: <strong className="text-slate-900">{state.profile.fullName}</strong>
                    </span>
                  )}
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span
                    className={
                      saveStatus === 'error' ||
                      saveStatus === 'conflict' ||
                      saveStatus === 'memory_only' ||
                      storageBackend !== 'indexeddb'
                        ? 'font-semibold text-red-700'
                        : ''
                    }
                  >
                    {storageBackend !== 'indexeddb' || saveStatus === 'memory_only'
                      ? 'Tylko w pamięci RAM (brak trwałego zapisu)'
                      : saveStatus === 'conflict'
                        ? 'Konflikt wersji — wykryto nowsze dane w bazie'
                        : saveStatus === 'saving'
                          ? 'Zapisywanie w IndexedDB…'
                          : saveStatus === 'error'
                            ? 'Błąd zapisu w IndexedDB'
                            : 'Zapisano w IndexedDB'}
                  </span>
                </div>

                {/* Layout mode segmented switcher + active document PDF/print */}
                <div className="flex flex-wrap items-center gap-2">
                  {activeDoc && (
                    <>
                      <button
                        type="button"
                        disabled={isGeneratingPdf}
                        onClick={handleDownloadPdfActiveDocument}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title="Wygeneruj i pobierz plik PDF wyłącznie dla bieżącej karty"
                      >
                        {isGeneratingPdf ? (
                          <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                        ) : (
                          <FileDown className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{isGeneratingPdf ? 'Generowanie…' : 'Pobierz PDF'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isGeneratingPdf}
                        onClick={handlePrintActiveDocument}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title="Otwórz okno drukowania wyłącznie dla bieżącej karty"
                      >
                        <Printer className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                        <span>Drukuj tę kartę</span>
                      </button>
                    </>
                  )}
                  <div className="inline-flex items-center rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setLayoutMode('editor')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        layoutMode === 'editor'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Formularz</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayoutMode('split')}
                      className={`hidden xl:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        layoutMode === 'split'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {layoutMode === 'split' ? (
                        <PanelRightClose className="w-3.5 h-3.5" />
                      ) : (
                        <PanelRightOpen className="w-3.5 h-3.5" />
                      )}
                      <span>Podgląd na żywo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayoutMode('preview')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        layoutMode === 'preview'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Podgląd A4</span>
                    </button>
                  </div>
                </div>
              </div>

              {!activeDoc ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
                  <FilePlus2 className="w-10 h-10 text-slate-300 mb-3" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Brak aktywnego dokumentu
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-slate-600">
                    Wybierz typ dokumentu z panelu po lewej stronie lub przenieś wybrane karty z poprzedniego roku szkolnego.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleAddDocument('efekty_nauczania')}
                    className="mt-4 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
                  >
                    Utwórz pierwszą kartę efektów nauczania
                  </button>
                </div>
              ) : (
                <div
                  className={`flex-1 grid min-h-0 ${
                    layoutMode === 'split'
                      ? 'grid-cols-1 xl:grid-cols-2'
                      : 'grid-cols-1'
                  }`}
                >
                  {/* Form Editor Pane */}
                  {layoutMode !== 'preview' && (
                    <div
                      className={`overflow-y-auto px-5 py-6 md:px-8 md:py-8 bg-white custom-scrollbar min-w-0 ${
                        layoutMode === 'split'
                          ? 'border-b xl:border-b-0 xl:border-r border-slate-200'
                          : ''
                      }`}
                    >
                      <div className="mx-auto max-w-2xl min-w-0">
                        <TemplatesProvider
                          value={{
                            templatesCount: state.customTemplates.length,
                            openTemplatePicker: (target) => {
                              if (!activeDoc.isLocked) {
                                setTemplatePickerTarget(target);
                              }
                            },
                            openSaveTemplate: setSaveTemplateDraft,
                          }}
                        >
                          {activeDoc.type === 'efekty_nauczania' && (
                            <EfektyNauczaniaForm
                              doc={activeDoc}
                              profile={state.profile}
                              availableYears={availableYears}
                              onChange={handleUpdateDocument}
                              onOpenConclusionsPicker={() => {
                                if (!activeDoc.isLocked) setPickerOpen(true);
                              }}
                              onToggleLock={() => handleToggleDocumentLock(activeDoc.id)}
                              onRequestReset={() => {
                                if (!activeDoc.isLocked) {
                                  setConfirmDialog({ kind: 'reset_doc', doc: activeDoc });
                                }
                              }}
                            />
                          )}
                          {activeDoc.type === 'zbiorcze_efekty' && (
                            <ZbiorczeEfektyForm
                              doc={activeDoc}
                              allDocuments={state.documents}
                              profile={state.profile}
                              availableYears={availableYears}
                              onChange={handleUpdateDocument}
                              onOpenConclusionsPicker={() => {
                                if (!activeDoc.isLocked) setPickerOpen(true);
                              }}
                              onToggleLock={() => handleToggleDocumentLock(activeDoc.id)}
                              onRequestReset={() => {
                                if (!activeDoc.isLocked) {
                                  setConfirmDialog({ kind: 'reset_doc', doc: activeDoc });
                                }
                              }}
                              onOpenInstructions={() => openInstructions('koordynator')}
                            />
                          )}
                          {activeDoc.type === 'karta_informacyjna' && (
                            <KartaInformacyjnaForm
                              doc={activeDoc}
                              profile={state.profile}
                              availableYears={availableYears}
                              onChange={handleUpdateDocument}
                              onToggleLock={() => handleToggleDocumentLock(activeDoc.id)}
                              onRequestReset={() => {
                                if (!activeDoc.isLocked) {
                                  setConfirmDialog({ kind: 'reset_doc', doc: activeDoc });
                                }
                              }}
                            />
                          )}
                          {activeDoc.type === 'podsumowanie_specjalisty' && (
                            <PodsumowanieSpecjalistyForm
                              doc={activeDoc}
                              profile={state.profile}
                              availableYears={availableYears}
                              onChange={handleUpdateDocument}
                              onOpenConclusionsPicker={() => {
                                if (!activeDoc.isLocked) setPickerOpen(true);
                              }}
                              onToggleLock={() => handleToggleDocumentLock(activeDoc.id)}
                              onRequestReset={() => {
                                if (!activeDoc.isLocked) {
                                  setConfirmDialog({ kind: 'reset_doc', doc: activeDoc });
                                }
                              }}
                            />
                          )}
                          {activeDoc.type === 'uzasadnienie_nieklasyfikowania' && (
                            <UzasadnienieNieklasyfikowaniaForm
                              doc={activeDoc}
                              profile={state.profile}
                              availableYears={availableYears}
                              onChange={handleUpdateDocument}
                              onToggleLock={() => handleToggleDocumentLock(activeDoc.id)}
                              onRequestReset={() => {
                                if (!activeDoc.isLocked) {
                                  setConfirmDialog({ kind: 'reset_doc', doc: activeDoc });
                                }
                              }}
                            />
                          )}
                          {activeDoc.type === 'uzasadnienie_ndst' && (
                            <UzasadnienieNdstForm
                              doc={activeDoc}
                              profile={state.profile}
                              availableYears={availableYears}
                              onChange={handleUpdateDocument}
                              onToggleLock={() => handleToggleDocumentLock(activeDoc.id)}
                              onRequestReset={() => {
                                if (!activeDoc.isLocked) {
                                  setConfirmDialog({ kind: 'reset_doc', doc: activeDoc });
                                }
                              }}
                            />
                          )}
                          {activeDoc.type === 'protokol_rady_pedagogicznej' && (
                            <ProtokolRadyPedagogicznejForm
                              doc={activeDoc}
                              profile={state.profile}
                              availableYears={availableYears}
                              onChange={handleUpdateDocument}
                              onToggleLock={() => handleToggleDocumentLock(activeDoc.id)}
                              onRequestReset={() => {
                                if (!activeDoc.isLocked) {
                                  setConfirmDialog({ kind: 'reset_doc', doc: activeDoc });
                                }
                              }}
                            />
                          )}
                          {activeDoc.type === 'opinia_funkcjonowania_ucznia' && (
                            <OpiniaFunkcjonowaniaUczniaForm
                              doc={activeDoc}
                              profile={state.profile}
                              availableYears={availableYears}
                              onChange={handleUpdateDocument}
                              onOpenConclusionsPicker={() => {
                                if (!activeDoc.isLocked) setPickerOpen(true);
                              }}
                              onToggleLock={() => handleToggleDocumentLock(activeDoc.id)}
                              onRequestReset={() => {
                                if (!activeDoc.isLocked) {
                                  setConfirmDialog({ kind: 'reset_doc', doc: activeDoc });
                                }
                              }}
                            />
                          )}
                        </TemplatesProvider>
                      </div>
                    </div>
                  )}

                  {/* Live Print Preview Pane */}
                  {layoutMode !== 'editor' && (
                    <div className="overflow-auto bg-slate-100/90 px-4 py-5 md:px-6 md:py-6 custom-scrollbar min-w-0">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-600 tabular-nums">
                          {(() => {
                            const totalPreviewPages = docsToPrint.reduce(
                              (sum, d) => sum + (docPageCounts[d.id] ?? 1),
                              0
                            );
                            return (
                              <>
                                Podgląd wydruku A4 (
                                {printMode === 'all'
                                  ? `komplet${yearFilter !== 'all' ? ` ${yearFilter}` : ''}: ${docsToPrint.length} dok. · ${totalPreviewPages} str. A4`
                                  : `bieżąca karta · ${totalPreviewPages} str. A4`}
                                )
                              </>
                            );
                          })()}
                        </span>
                        <div className="flex items-center gap-1 rounded-md border border-slate-300 bg-white p-0.5 text-xs">
                          {[0.5, 0.72, 0.88, 1].map((z) => (
                            <button
                              key={z}
                              type="button"
                              onClick={() => setPreviewZoom(z)}
                              className={`rounded px-2 py-0.5 font-mono-tabular transition-colors cursor-pointer ${
                                previewZoom === z
                                  ? 'bg-blue-900 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {Math.round(z * 100)}%
                            </button>
                          ))}
                        </div>
                      </div>

                      <ScaledA4PreviewStack zoom={previewZoom}>
                        {docsToPrint.map((doc, index) => (
                          <PrintDocumentRenderer
                            key={doc.id}
                            doc={doc}
                            isLast={index === docsToPrint.length - 1}
                            onPageCountChange={handleDocPageCountChange}
                          />
                        ))}
                      </ScaledA4PreviewStack>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 md:px-6 py-2.5 text-xs text-slate-500 no-print">
        <div className="mx-auto flex max-w-[1440px] flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-center sm:text-left">
            © 2026 <strong className="font-medium text-slate-700">mgr Krzysztof Jureczek</strong> · E-Sprawozdania <span className="font-mono-tabular">v{APP_VERSION}</span> · Narzędzie pomocnicze · Licencja ograniczona (WLDE)
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => {
                setAboutSection('info');
                setActiveTab('o_programie');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-blue-900 hover:underline cursor-pointer"
            >
              O programie
            </button>
            <button
              type="button"
              onClick={() => openInstructions('nauczyciel')}
              className="hover:text-blue-900 hover:underline cursor-pointer"
            >
              Instrukcja
            </button>
            <button
              type="button"
              onClick={() => {
                setAboutSection('changelog');
                setActiveTab('o_programie');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-blue-900 hover:underline cursor-pointer"
            >
              Historia zmian
            </button>
            <button
              type="button"
              onClick={() => {
                setAboutSection('regulamin');
                setActiveTab('o_programie');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-blue-900 hover:underline cursor-pointer"
            >
              Regulamin i Prywatność
            </button>
            <button
              type="button"
              onClick={() => {
                setAboutSection('licencja');
                setActiveTab('o_programie');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-blue-900 hover:underline cursor-pointer"
            >
              Licencja WLDE
            </button>
          </div>
        </div>
      </footer>

      {/* Dedicated print-only container using loaded styles & @media print */}
      <div id="print-area" ref={printAreaRef} aria-hidden="true" className="print-only-root">
        {printInstructionRoles !== null
          ? printInstructionRoles.map((role, index) => (
              <InstructionPrintSheet
                key={`instruction-print-${role}`}
                role={role}
                isLast={index === printInstructionRoles.length - 1}
              />
            ))
          : printSupervisionReports !== null
            ? printSupervisionReports.map((report, index) => (
                <ClassCollectivePrintSheet
                  key={`${report.notesKey}:${index}`}
                  report={report}
                  isLast={index === printSupervisionReports.length - 1}
                />
              ))
            : renderedPrintDocs.map((doc, index) => (
                <PrintDocumentRenderer
                  key={doc.id}
                  doc={doc}
                  isLast={index === renderedPrintDocs.length - 1}
                />
              ))}
      </div>

      <OfflineIndicator />
      </div>

      {/* Modals */}
      <ConclusionPickerModal
        isOpen={pickerOpen}
        suggestedCategoryId={suggestedCategory}
        customWnioski={state.customWnioski}
        onClose={() => setPickerOpen(false)}
        onInsert={handleInsertConclusion}
        onAddCustomWniosek={handleAddCustomWniosek}
        onDeleteCustomWniosek={handleDeleteCustomWniosek}
      />

      <TemplatePickerModal
        isOpen={templatePickerTarget !== null}
        fieldLabel={templatePickerTarget?.fieldLabel ?? ''}
        suggestedCategory={templatePickerTarget?.suggestedCategory ?? 'ogolne'}
        customTemplates={state.customTemplates}
        onClose={() => setTemplatePickerTarget(null)}
        onInsert={(text, mode) => {
          if (!activeDoc?.isLocked) {
            templatePickerTarget?.onApply(text, mode);
          }
        }}
        onAddTemplate={handleAddCustomTemplate}
        onDeleteTemplate={handleDeleteCustomTemplate}
      />

      <SaveTemplateModal
        isOpen={saveTemplateDraft !== null}
        fieldLabel={saveTemplateDraft?.fieldLabel ?? ''}
        initialContent={saveTemplateDraft?.initialContent ?? ''}
        suggestedCategory={saveTemplateDraft?.suggestedCategory ?? 'ogolne'}
        fromSelection={saveTemplateDraft?.fromSelection ?? false}
        onClose={() => setSaveTemplateDraft(null)}
        onSave={handleAddCustomTemplate}
      />

      {sharePhrasesModalMode !== null && (
        <Suspense fallback={null}>
          <SharePhrasesModal
            isOpen={true}
            initialMode={sharePhrasesModalMode}
            customWnioski={state.customWnioski}
            customTemplates={state.customTemplates}
            onClose={() => setSharePhrasesModalMode(null)}
            onImportPhrases={handleImportPhrases}
          />
        </Suspense>
      )}

      {exportSupervisionOpen && (
        <Suspense fallback={null}>
          <ExportSupervisionModal
            isOpen={true}
            profile={state.profile}
            documents={state.documents}
            availableYears={availableYears}
            defaultYearFilter={yearFilter}
            onClose={() => setExportSupervisionOpen(false)}
            onUpdateProfileName={(fullName) =>
              updateProfile({ ...state.profile, fullName })
            }
          />
        </Suspense>
      )}

      {exportCoordinatorOpen && (
        <Suspense fallback={null}>
          <ExportCoordinatorModal
            isOpen={true}
            profile={state.profile}
            documents={state.documents}
            availableYears={availableYears}
            defaultYearFilter={yearFilter}
            onClose={() => setExportCoordinatorOpen(false)}
            onUpdateProfileName={(fullName) =>
              updateProfile({ ...state.profile, fullName })
            }
          />
        </Suspense>
      )}

      {diffQueue.length > 0 && (
        <Suspense fallback={null}>
          <SupervisionDiffModal
            diff={diffQueue[0] ?? null}
            queueIndex={Math.max(0, diffQueueTotal - diffQueue.length)}
            queueTotal={diffQueueTotal}
            onResolve={handleResolveSupervisionDiff}
            onSkip={handleSkipSupervisionDiff}
          />
        </Suspense>
      )}

      <NewYearRolloverModal
        isOpen={rolloverOpen}
        documents={state.documents}
        availableYears={availableYears}
        defaultSourceYear={
          yearFilter !== 'all' ? yearFilter : state.profile.schoolYear || availableYears[0] || ''
        }
        onClose={() => setRolloverOpen(false)}
        onConfirmRollover={handleRolloverToNewYear}
      />

      <ConfirmModal
        isOpen={!!confirmDialog}
        destructive={confirmDialog?.kind !== 'import_backup'}
        title={
          confirmDialog?.kind === 'delete_doc'
            ? 'Usunąć ten dokument?'
            : confirmDialog?.kind === 'reset_doc'
              ? 'Wyczyścić formularz tej karty?'
              : confirmDialog?.kind === 'delete_supervision_pkg'
                ? 'Usunąć paczkę nauczyciela z nadzoru?'
                : confirmDialog?.kind === 'import_backup'
                  ? 'Zastąpić bieżące dane kopią z pliku?'
                  : confirmDialog?.kind === 'overwrite_existing_db'
                    ? 'Nadpisać istniejącą bazę IndexedDB?'
                    : 'Wyczyścić wszystkie dane aplikacji?'
        }
        description={
          confirmDialog?.kind === 'delete_doc'
            ? `Dokument „${confirmDialog.doc.title}” zostanie trwale usunięty z bieżącej sesji.`
            : confirmDialog?.kind === 'reset_doc'
              ? 'Wszystkie wpisane w tej karcie odpowiedzi zostaną usunięte (dane z profilu pozostaną zachowane).'
              : confirmDialog?.kind === 'delete_supervision_pkg'
                ? `Zaimportowana paczka nauczyciela „${resolvePackageTeacherName(confirmDialog.pkg)}” zostanie usunięta z panelu Nadzoru dyrektora, a sprawozdania zbiorcze klas zostaną automatycznie przeliczone.`
                : confirmDialog?.kind === 'import_backup'
                  ? 'Import pliku JSON trwale zastąpi wszystkie bieżące dokumenty, ustawienia profilu oraz własne wnioski i szablony zapisane w tej przeglądarce.'
                  : confirmDialog?.kind === 'overwrite_existing_db'
                    ? `W bazie IndexedDB wykryto już istniejące dane (${confirmDialog.existingDocsCount} dok., rewizja ${confirmDialog.dbRevision}). Potwierdzenie najpierw automatycznie pobierze kopię JSON bieżącego stanu z pamięci RAM, a następnie nadpisze lokalną bazę IndexedDB.`
                    : 'Wszystkie dokumenty oraz ustawienia profilu zapisane w przeglądarce zostaną trwale usunięte. Zalecamy wcześniej pobrać kopię JSON.'
        }
        confirmLabel={
          confirmDialog?.kind === 'delete_doc'
            ? 'Usuń dokument'
            : confirmDialog?.kind === 'reset_doc'
              ? 'Wyczyść kartę'
              : confirmDialog?.kind === 'delete_supervision_pkg'
                ? 'Usuń paczkę'
                : confirmDialog?.kind === 'import_backup'
                  ? 'Zastąp dane kopią'
                  : confirmDialog?.kind === 'overwrite_existing_db'
                    ? 'Pobierz kopię RAM i nadpisz bazę'
                    : 'Wyczyść wszystko'
        }
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => {
          setBackupImportError(null);
          setConfirmDialog(null);
        }}
      >
        {confirmDialog?.kind === 'import_backup' && (
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
              <p>
                Profil w pliku:{' '}
                <strong className="text-slate-900">
                  {confirmDialog.nextState.profile.fullName || 'Nie podano'}
                </strong>
              </p>
              <p>
                Dokumenty do wczytania:{' '}
                <strong className="font-mono-tabular text-slate-900">
                  {confirmDialog.nextState.documents.length}
                </strong>
              </p>
              <p>
                Własne wnioski / szablony:{' '}
                <strong className="font-mono-tabular text-slate-900">
                  {confirmDialog.nextState.customWnioski.length}
                </strong>{' '}
                /{' '}
                <strong className="font-mono-tabular text-slate-900">
                  {confirmDialog.nextState.customTemplates.length}
                </strong>
              </p>
            </div>

            {confirmDialog.warnings && confirmDialog.warnings.length > 0 && (
              <div
                role="status"
                className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-1"
              >
                <p className="font-semibold">Uwaga podczas odczytu pliku:</p>
                {confirmDialog.warnings.map((w, idx) => (
                  <p key={idx}>· {w}</p>
                ))}
              </div>
            )}

            <label className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={backupDownloadFirst}
                onChange={(e) => setBackupDownloadFirst(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
              />
              <span>
                <strong>Najpierw pobierz kopię bieżących danych</strong> (plik JSON z obecną sesją zostanie zapisany na dysku przed nadpisaniem)
              </span>
            </label>
          </div>
        )}
        {backupImportError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-900"
          >
            {backupImportError}
          </div>
        )}
      </ConfirmModal>

      {pendingSupervisionBatch && (() => {
        const answeredCount = Object.keys(pendingSupervisionBatch.decisions).length;
        const currentCollision = pendingSupervisionBatch.collisions[answeredCount];
        if (!currentCollision) return null;
        return (
          <div
            ref={supervisionCollisionDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="supervision-collision-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print outline-none"
          >
            <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h2
                    id="supervision-collision-title"
                    className="text-base font-bold text-slate-900"
                  >
                    Wykryto zbieżność nazwiska nauczyciela ({answeredCount + 1} z{' '}
                    {pendingSupervisionBatch.collisions.length})
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    Importowana paczka należy do nauczyciela o imieniu i nazwisku{' '}
                    <strong className="text-slate-900">
                      {resolvePackageTeacherName(currentCollision.incoming)}
                    </strong>
                    , ale ma inny identyfikator profilu (<code>teacherKey</code>) niż istniejąca paczka w nadzorze. Zdecyduj, czy scalić ją jako aktualizację, czy zachować jako osobnego nauczyciela.
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                <p>
                  Istniejąca paczka: <strong>{resolvePackageTeacherName(currentCollision.existing)}</strong>{' '}
                  ({currentCollision.existing.documents.length} dok.)
                </p>
                <p>
                  Nowa paczka: <strong>{resolvePackageTeacherName(currentCollision.incoming)}</strong>{' '}
                  ({currentCollision.incoming.documents.length} dok.)
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingSupervisionBatch(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Anuluj import partii
                </button>
                <button
                  type="button"
                  onClick={() => handleResolveSupervisionNameCollision('new_teacher')}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Dodaj jako nowego nauczyciela
                </button>
                <button
                  type="button"
                  onClick={() => handleResolveSupervisionNameCollision('same_teacher')}
                  className="rounded-lg bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                >
                  To ten sam nauczyciel
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <TermsOnboardingModal
        isOpen={isOnboardingLocked}
        isSubmitting={isAcceptingTerms}
        onAccept={() => void handleAcceptTerms()}
      />
    </div>
  );
}
