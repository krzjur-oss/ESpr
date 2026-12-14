import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, GitCompare, X } from 'lucide-react';
import { CoordinatorBatchAnalysis } from '../utils/coordinatorSync';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface CoordinatorDiffModalProps {
  analysis: CoordinatorBatchAnalysis | null;
  onResolve: (decisions: Record<string, 'incoming' | 'existing'>) => void;
  onCancel: () => void;
}

export const CoordinatorDiffModal: React.FC<CoordinatorDiffModalProps> = ({
  analysis,
  onResolve,
  onCancel,
}) => {
  const [decisions, setDecisions] = useState<Record<string, 'incoming' | 'existing'>>({});
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const isOpen = Boolean(analysis && analysis.conflicts.length > 0);
  useDialogFocus(isOpen, dialogRef);

  useEffect(() => {
    if (!analysis) return;
    const initial: Record<string, 'incoming' | 'existing'> = {};
    for (const conflict of analysis.conflicts) {
      initial[conflict.key] = 'incoming';
    }
    setDecisions(initial);
  }, [analysis]);

  useEffect(() => {
    if (!analysis) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [analysis, onCancel]);

  if (!isOpen || !analysis) return null;

  const setAll = (choice: 'incoming' | 'existing') => {
    const next: Record<string, 'incoming' | 'existing'> = {};
    for (const conflict of analysis.conflicts) {
      next[conflict.key] = choice;
    }
    setDecisions(next);
  };

  const modalContent = (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 no-print outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coordinator-diff-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <GitCompare className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
            <div>
              <h2 id="coordinator-diff-title" className="text-base font-semibold text-slate-900">
                Wykryto aktualizację kart przedmiotowych nauczycieli
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Część wczytanych kart odpowiada już otrzymanym wcześniej kartom. Porównaj różnice i zdecyduj, czy zaktualizować wpis, czy zachować poprzednią wersję.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Anuluj import"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary strip + bulk decisions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 tabular-nums">
            <span>
              Do aktualizacji: <strong className="text-amber-700">{analysis.conflicts.length}</strong>
            </span>
            {analysis.autoAddedEntries.length > 0 && (
              <span>
                Nowych kart: <strong className="text-emerald-700">{analysis.autoAddedEntries.length}</strong>
              </span>
            )}
            {analysis.unchangedCount > 0 && (
              <span>
                Bez zmian: <strong className="text-slate-900">{analysis.unchangedCount}</strong>
              </span>
            )}
            {analysis.supersededInBatchCount > 0 && (
              <span className="text-slate-700">
                Pominięto{' '}
                <strong className="text-slate-900">{analysis.supersededInBatchCount}</strong>{' '}
                starszych wersji tych samych kart z wczytanej partii (zachowano najnowsze).
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAll('incoming')}
              className="rounded-md border border-blue-900 bg-white px-2.5 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50 cursor-pointer whitespace-nowrap"
            >
              Przyjmij wszystkie zmiany
            </button>
            <button
              type="button"
              onClick={() => setAll('existing')}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              Zachowaj wszystkie obecne
            </button>
          </div>
        </div>

        {/* Diff Items List */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 custom-scrollbar">
          {analysis.conflicts.map((item) => {
            const choice = decisions[item.key] ?? 'incoming';
            const card = item.incomingEntry.card;
            const teacherDisplay =
              card.teacherName.trim() || item.incomingEntry.senderName || 'Nauczyciel';

            return (
              <div
                key={item.key}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {card.subject || 'Przedmiot'} · kl. {card.className || '—'}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="text-slate-700 font-medium">{teacherDisplay}</span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-semibold text-amber-700 tabular-nums">
                        {item.changes.length === 0
                          ? 'Inny identyfikator nadawcy'
                          : `Zmieniono ${item.changes.length} ${
                              item.changes.length === 1
                                ? 'pole'
                                : item.changes.length <= 4
                                  ? 'pola'
                                  : 'pól'
                            }`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Semestr {card.semester}
                      {' · '}
                      Poprzednia karta:{' '}
                      <span className="font-mono-tabular">
                        {new Date(item.existingEntry.exportedAt).toLocaleString('pl-PL')}
                      </span>
                      {' · '}
                      Nowy plik:{' '}
                      <span className="font-mono-tabular">
                        {new Date(item.incomingEntry.exportedAt).toLocaleString('pl-PL')}
                      </span>
                    </p>
                  </div>

                  <div className="inline-flex rounded-lg bg-slate-200/70 p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setDecisions((prev) => ({ ...prev, [item.key]: 'incoming' }))
                      }
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        choice === 'incoming'
                          ? 'bg-blue-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Przyjmij nową wersję
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDecisions((prev) => ({ ...prev, [item.key]: 'existing' }))
                      }
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        choice === 'existing'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Zachowaj obecną
                    </button>
                  </div>
                </div>

                {(item.senderKeyChanged || item.scopeWarnings.length > 0) && (
                  <div className="border-b border-amber-200 bg-amber-50/70 px-4 py-2 text-xs text-amber-900 space-y-1">
                    {item.senderKeyChanged && (
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          Uwaga: nowa karta pochodzi z innej przeglądarki / innego identyfikatora profilu nauczyciela o tym samym nazwisku.
                        </span>
                      </div>
                    )}
                    {item.scopeWarnings.map((warning) => (
                      <div key={warning} className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <span>{warning}</span>
                      </div>
                    ))}
                  </div>
                )}

                {item.changes.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/40 text-left text-[11px] font-semibold text-slate-500">
                          <th className="w-44 px-4 py-2">Pole</th>
                          <th className="px-4 py-2">Obecna karta w sprawozdaniu</th>
                          <th className="px-4 py-2">Nowa karta z pliku</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {item.changes.map((ch) => (
                          <tr key={ch.field} className="align-top">
                            <td className="px-4 py-2 font-medium text-slate-700">{ch.label}</td>
                            <td className="px-4 py-2 text-slate-600 whitespace-pre-line bg-red-50/25">
                              {ch.before}
                            </td>
                            <td className="px-4 py-2 text-slate-900 whitespace-pre-line bg-emerald-50/30 font-medium">
                              {ch.after}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >
            Anuluj import
          </button>
          <button
            type="button"
            onClick={() => onResolve(decisions)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>Zastosuj wybrane decyzje</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
