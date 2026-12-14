import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Download, FileCheck2, Send, X } from 'lucide-react';
import {
  EfektyNauczaniaDoc,
  ReportDocument,
  SemesterType,
  TeacherProfile,
} from '../types/reports';
import { sortDocumentsByClass } from '../utils/classSorting';
import { exportCoordinatorPackageAsJson } from '../utils/coordinatorSync';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface ExportCoordinatorModalProps {
  isOpen: boolean;
  profile: TeacherProfile;
  documents: ReportDocument[];
  availableYears: string[];
  defaultYearFilter: string;
  onClose: () => void;
  onUpdateProfileName?: (fullName: string) => void;
}

export const ExportCoordinatorModal: React.FC<ExportCoordinatorModalProps> = ({
  isOpen,
  profile,
  documents,
  availableYears,
  defaultYearFilter,
  onClose,
  onUpdateProfileName,
}) => {
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [semesterFilter, setSemesterFilter] = useState<'all' | SemesterType>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inlineTeacherName, setInlineTeacherName] = useState('');
  const [exportedDone, setExportedDone] = useState<{
    count: number;
    filename: string;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(isOpen, dialogRef);

  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
    };
  }, []);

  const allSubjectCards = useMemo(
    () =>
      documents.filter((doc): doc is EfektyNauczaniaDoc => doc.type === 'efekty_nauczania'),
    [documents]
  );

  const availableSubjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const card of allSubjectCards) {
      const trimmed = card.subject.trim();
      if (!trimmed) continue;
      const key = trimmed.toLocaleLowerCase('pl-PL');
      if (!map.has(key)) {
        map.set(key, trimmed);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.localeCompare(b, 'pl', { sensitivity: 'base' })
    );
  }, [allSubjectCards]);

  const candidateCards = useMemo(() => {
    const normalizedSubjectFilter = subjectFilter.trim().toLocaleLowerCase('pl-PL');
    const filtered = allSubjectCards.filter((doc) => {
      if (yearFilter !== 'all') {
        const docYear = doc.schoolYear?.trim() || 'Bez roku';
        if (docYear !== yearFilter) return false;
      }
      if (semesterFilter !== 'all' && doc.semester !== semesterFilter) {
        return false;
      }
      if (subjectFilter !== 'all') {
        const docSubject = doc.subject.trim().toLocaleLowerCase('pl-PL');
        if (docSubject !== normalizedSubjectFilter) return false;
      }
      return true;
    });
    return sortDocumentsByClass(filtered) as EfektyNauczaniaDoc[];
  }, [allSubjectCards, yearFilter, semesterFilter, subjectFilter]);

  useEffect(() => {
    if (!isOpen) return;
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
    const preferredYear =
      defaultYearFilter !== 'all'
        ? defaultYearFilter
        : profile.schoolYear.trim() || availableYears[0] || 'all';
    setYearFilter(preferredYear);
    setSemesterFilter('all');
    setSubjectFilter('all');
    setInlineTeacherName(profile.fullName);
    setExportedDone(null);
    setExportError(null);
  }, [isOpen, defaultYearFilter, profile.schoolYear, profile.fullName, availableYears]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedIds(candidateCards.map((d) => d.id));
  }, [isOpen, candidateCards]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const effectiveTeacherName = profile.fullName.trim() || inlineTeacherName.trim();
  const selectedSet = new Set(selectedIds);
  const selectedCards = candidateCards.filter((d) => selectedSet.has(d.id));

  const toggleCard = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExport = () => {
    if (!effectiveTeacherName || selectedCards.length === 0) return;
    if (!profile.fullName.trim() && inlineTeacherName.trim() && onUpdateProfileName) {
      onUpdateProfileName(inlineTeacherName.trim());
    }
    const signedProfile: TeacherProfile = {
      ...profile,
      fullName: effectiveTeacherName,
    };
    const result = exportCoordinatorPackageAsJson(signedProfile, selectedCards, {
      subjectFilter,
      schoolYearFilter: yearFilter,
      semesterFilter,
    });
    if (!result.ok) {
      setExportError('Nie udało się zainicjować pobierania pliku paczki JSON w przeglądarce.');
      return;
    }
    setExportError(null);
    setExportedDone({ count: selectedCards.length, filename: result.filename });
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
    }
    exportTimerRef.current = window.setTimeout(() => {
      setExportedDone(null);
      exportTimerRef.current = null;
    }, 3500);
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-coordinator-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <Send className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
            <div>
              <h2 id="export-coordinator-title" className="text-base font-semibold text-slate-900">
                Wyślij karty przedmiotowe do koordynatora
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Przygotuj paczkę JSON ze swoich kart efektów nauczania, aby koordynator mógł wczytać ją bezpośrednio do sprawozdania zbiorczego.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 custom-scrollbar">
          {/* Sender signature */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-slate-800">Podpis nauczyciela (nadawca paczki)</p>
            {profile.fullName.trim() ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                <p>
                  Nauczyciel: <strong className="text-slate-900">{profile.fullName}</strong>
                </p>
                <p>
                  Szkoła: <strong className="text-slate-900">{profile.schoolName || 'Nie podano'}</strong>
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-start gap-2 text-xs text-amber-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    W Twoim Profilu brakuje imienia i nazwiska. Wpisz podpis przed utworzeniem pliku dla koordynatora (zostanie zapisany w Profilu):
                  </span>
                </div>
                <input
                  type="text"
                  value={inlineTeacherName}
                  onChange={(e) => setInlineTeacherName(e.target.value)}
                  placeholder="np. mgr Anna Kowalska"
                  aria-label="Imię i nazwisko nauczyciela (nadawca paczki)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Scope filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="coordinator-export-subject"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Przedmiot
              </label>
              <select
                id="coordinator-export-subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-900 focus:outline-none"
              >
                <option value="all">Wszystkie przedmioty</option>
                {availableSubjects.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="coordinator-export-sem"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Semestr
              </label>
              <select
                id="coordinator-export-sem"
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value as 'all' | SemesterType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-900 focus:outline-none"
              >
                <option value="all">Cały rok (Semestr I i II)</option>
                <option value="I">Semestr I / śródroczne</option>
                <option value="II">Semestr II / roczne</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="coordinator-export-year"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Rok szkolny
              </label>
              <select
                id="coordinator-export-year"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-900 focus:outline-none"
              >
                <option value="all">Wszystkie lata szkolne</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Rok szkolny {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Card checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 tabular-nums">
                Karty efektów nauczania ({selectedCards.length} z {candidateCards.length})
              </span>
              {candidateCards.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      selectedCards.length === candidateCards.length
                        ? []
                        : candidateCards.map((d) => d.id)
                    )
                  }
                  className="text-xs font-semibold text-blue-900 hover:underline cursor-pointer"
                >
                  {selectedCards.length === candidateCards.length
                    ? 'Odznacz wszystkie'
                    : 'Zaznacz wszystkie'}
                </button>
              )}
            </div>

            {allSubjectCards.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Brak utworzonych kart efektów nauczania w bieżącej sesji. Dodaj formularz „1. Karta efektów nauczania”, aby przygotować paczkę dla koordynatora.
              </div>
            ) : candidateCards.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Brak kart efektów nauczania dla wybranego przedmiotu, roku szkolnego i semestru.
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 custom-scrollbar">
                {candidateCards.map((card) => {
                  const checked = selectedSet.has(card.id);
                  return (
                    <label
                      key={card.id}
                      className={`flex items-start gap-3 px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
                        checked ? 'bg-blue-50/40' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCard(card.id)}
                        className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900 truncate">
                          {card.title || `${card.subject || 'Przedmiot'} · kl. ${card.className || '—'}`}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {card.subject || 'Bez przedmiotu'}
                          {' · '}
                          kl. {card.className || '—'}
                          {' · '}
                          {card.schoolYear || 'Bez roku'}
                          {' · '}
                          Semestr {card.semester}
                          {' · '}
                          <span className="font-mono-tabular">
                            ndst: {card.failingGradesCount || '0'} / cel: {card.excellentGradesCount || '0'}
                          </span>
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed">
            <strong>Uwaga RODO:</strong> Paczka zawiera pełną treść wybranych kart (w tym pola opisowe, w których mogą znaleźć się dane uczniów) oraz dane profilu. Plik nie jest szyfrowany — przekaż go koordynatorowi bezpiecznym kanałem zgodnym z procedurami szkoły (np. szkolny dysk lub nośnik, służbowa poczta, jeśli procedury na to pozwalają) i usuń z dysku po zaimportowaniu. Koordynator wczyta go w formularzu „Zbiorcze sprawozdanie koordynatora”.
          </div>

          {exportError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
              <span>{exportError}</span>
            </div>
          )}

          {exportedDone && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
            >
              <FileCheck2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Pobrano paczkę JSON dla koordynatora ({exportedDone.count}{' '}
                {exportedDone.count === 1 ? 'karta' : exportedDone.count <= 4 ? 'karty' : 'kart'}). Wyślij plik koordynatorowi zespołu.
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            Zamknij
          </button>
          <button
            type="button"
            disabled={!effectiveTeacherName || selectedCards.length === 0}
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {exportedDone ? (
              <>
                <Check className="w-4 h-4" />
                <span>Pobrano paczkę JSON</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Pobierz paczkę dla koordynatora ({selectedCards.length})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
