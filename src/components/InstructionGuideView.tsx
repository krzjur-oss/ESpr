import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Eye,
  FileDown,
  FileText,
  GraduationCap,
  HelpCircle,
  Info,
  Loader2,
  Printer,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  DATA_SAFETY_AND_RODO_RULES,
  DEFAULT_INSTRUCTION_PRINT_ROLES,
  INSTRUCTION_GUIDES,
  InstructionRole,
  PRINT_VS_PDF_COMPARISON,
  ROLE_HANDOFF_MATRIX,
} from '../data/instructions';
import { bindPolishOrphans } from '../utils/polishTypography';
import { InstructionPrintSheet } from './print/InstructionPrintSheet';
import { ScaledA4PreviewStack } from './print/ScaledA4PreviewStack';

interface InstructionGuideViewProps {
  activeRole: InstructionRole;
  onChangeRole: (role: InstructionRole) => void;
  onDownloadPdf: (roles: InstructionRole[]) => void;
  onPrint: (roles: InstructionRole[]) => void;
  isGeneratingPdf?: boolean;
}

const ROLE_BUTTONS: Array<{
  id: InstructionRole;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'nauczyciel', label: 'Nauczyciel', Icon: GraduationCap },
  { id: 'koordynator', label: 'Koordynator', Icon: Users },
  { id: 'dyrektor', label: 'Nadzór dyrektora', Icon: ShieldCheck },
];

export const InstructionGuideView: React.FC<InstructionGuideViewProps> = ({
  activeRole,
  onChangeRole,
  onDownloadPdf,
  onPrint,
  isGeneratingPdf = false,
}) => {
  const [viewMode, setViewMode] = useState<'guide' | 'preview'>('guide');
  const [previewScope, setPreviewScope] = useState<'single' | 'all'>('single');
  const [previewZoom, setPreviewZoom] = useState<number>(0.72);
  const [sheetPageCounts, setSheetPageCounts] = useState<Record<string, number>>({});

  const guide = INSTRUCTION_GUIDES[activeRole];

  const handlePageCountChange = useCallback((docId: string, count: number) => {
    setSheetPageCounts((prev) => (prev[docId] === count ? prev : { ...prev, [docId]: count }));
  }, []);

  const previewRoles = useMemo(
    () => (previewScope === 'all' ? DEFAULT_INSTRUCTION_PRINT_ROLES : [activeRole]),
    [previewScope, activeRole]
  );

  const totalPreviewPages = useMemo(
    () =>
      previewRoles.reduce(
        (sum, role) => sum + (sheetPageCounts[`instruction-${role}`] ?? 1),
        0
      ),
    [previewRoles, sheetPageCounts]
  );

  return (
    <div className="space-y-6">
      {/* Control Header: Role Switcher + Print/PDF Actions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">
              {bindPolishOrphans('Centrum instrukcji obsługi programu')}
            </h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed [overflow-wrap:anywhere]">
              {bindPolishOrphans(
                'Wybierz swoją rolę w szkole, aby zobaczyć kompletny obieg pracy krok po kroku albo wydrukuj lub zapisz jako PDF instrukcję dla rady pedagogicznej.'
              )}
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 w-fit shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('guide')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'guide'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Przewodnik</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Podgląd A4</span>
            </button>
          </div>
        </div>

        {/* Role switcher + Print/PDF toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div
            role="tablist"
            aria-label="Wybór roli w instrukcji obsługi"
            className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 w-fit"
          >
            {ROLE_BUTTONS.map(({ id, label, Icon }) => {
              const isSelected = activeRole === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onChangeRole(id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white text-blue-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={() => onDownloadPdf([activeRole])}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={`Pobierz plik PDF z instrukcją dla roli: ${guide.tabLabel}`}
            >
              {isGeneratingPdf ? (
                <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isGeneratingPdf ? 'Generowanie PDF…' : `Pobierz PDF (${guide.tabLabel})`}</span>
            </button>

            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={() => onPrint([activeRole])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={`Wydrukuj instrukcję A4 dla roli: ${guide.tabLabel}`}
            >
              <Printer className="w-3.5 h-3.5 text-blue-900 shrink-0" />
              <span>Drukuj ({guide.tabLabel})</span>
            </button>

            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={() => onDownloadPdf(DEFAULT_INSTRUCTION_PRINT_ROLES)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-semibold text-blue-950 hover:bg-blue-100 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Pobierz komplet wszystkich 3 instrukcji w jednym pliku PDF (Nauczyciel, Koordynator, Nadzór dyrektora)"
            >
              <FileText className="w-3.5 h-3.5 text-blue-900 shrink-0" />
              <span>PDF kompletu (3 role)</span>
            </button>

            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={() => onPrint(DEFAULT_INSTRUCTION_PRINT_ROLES)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Wydrukuj komplet wszystkich 3 instrukcji dla rady pedagogicznej"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>Drukuj komplet (3 role)</span>
            </button>
          </div>
        </div>
      </section>

      {viewMode === 'preview' ? (
        <section className="rounded-xl border border-slate-200 bg-slate-100/80 p-4 md:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg bg-white border border-slate-200 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewScope('single')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    previewScope === 'single'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {`Tylko ${guide.tabLabel}`}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewScope('all')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    previewScope === 'all'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Komplet 3 ról
                </button>
              </div>
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                {previewRoles.length === 1
                  ? `${guide.tabLabel} · ${totalPreviewPages} str. A4`
                  : `Komplet 3 ról · ${totalPreviewPages} str. A4`}
              </span>
            </div>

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
            {previewRoles.map((role, index) => (
              <InstructionPrintSheet
                key={role}
                role={role}
                isLast={index === previewRoles.length - 1}
                onPageCountChange={handlePageCountChange}
              />
            ))}
          </ScaledA4PreviewStack>
        </section>
      ) : (
        <div role="tabpanel" aria-label={guide.documentTitle} className="space-y-6">
          {/* Role Intro */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <h3 className="text-lg font-bold tracking-tight text-slate-950 [overflow-wrap:anywhere]">
              {bindPolishOrphans(guide.documentTitle)}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed [overflow-wrap:anywhere]">
              {bindPolishOrphans(guide.subtitle)}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
              <div>
                <p className="font-semibold text-slate-900 mb-1">Dla kogo przeznaczona</p>
                <p className="text-slate-600 leading-relaxed [overflow-wrap:anywhere]">
                  {bindPolishOrphans(guide.audience)}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900 mb-1">Ogólny schemat działania</p>
                <p className="text-slate-600 leading-relaxed [overflow-wrap:anywhere]">
                  {bindPolishOrphans(guide.overview)}
                </p>
              </div>
            </div>
          </section>

          {/* Step-by-step workflow */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
              {bindPolishOrphans(`Przebieg pracy krok po kroku (${guide.tabLabel})`)}
            </h3>

            <ol className="divide-y divide-slate-200">
              {guide.steps.map((step) => (
                <li key={step.number} className="py-5 first:pt-4 last:pb-1 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                    <h4 className="text-sm font-semibold text-slate-950 [overflow-wrap:anywhere]">
                      <span className="font-mono-tabular font-bold text-blue-900 mr-2">
                        {step.number}.
                      </span>
                      {bindPolishOrphans(step.title)}
                    </h4>
                    <span className="text-xs font-medium text-slate-500 shrink-0">
                      {bindPolishOrphans(step.location)}
                    </span>
                  </div>

                  <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                    {step.details.map((detail, dIdx) => (
                      <li key={dIdx} className="[overflow-wrap:anywhere]">
                        {bindPolishOrphans(detail)}
                      </li>
                    ))}
                  </ul>

                  {step.tip && (
                    <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                      <Info className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
                      <span className="[overflow-wrap:anywhere]">
                        <strong className="text-slate-900">Wskazówka: </strong>
                        {bindPolishOrphans(step.tip)}
                      </span>
                    </div>
                  )}

                  {step.warning && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span className="[overflow-wrap:anywhere]">
                        <strong className="text-amber-950">Uwaga: </strong>
                        {bindPolishOrphans(step.warning)}
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </section>

          {/* Cross-role handoff map */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {bindPolishOrphans('Mapa obiegu paczek .json między rolami w szkole')}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 [overflow-wrap:anywhere]">
                {bindPolishOrphans(
                  'Każda paczka przekazywana między nauczycielem, koordynatorem i dyrektorem ma swoje dedykowane miejsce importu — nie mieszaj ich z pełną kopią w „Kopia JSON”.'
                )}
              </p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                    <th className="px-3.5 py-2.5 font-semibold w-[20%]">Etap obiegu</th>
                    <th className="px-3.5 py-2.5 font-semibold w-[26%]">Działanie nadawcy</th>
                    <th className="px-3.5 py-2.5 font-semibold w-[30%]">Gdzie wczytuje odbiorca</th>
                    <th className="px-3.5 py-2.5 font-semibold w-[24%]">Efekt w aplikacji</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {ROLE_HANDOFF_MATRIX.map((row, idx) => (
                    <tr key={idx} className="align-top">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900 [overflow-wrap:anywhere]">
                        {bindPolishOrphans(row.stage)}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700 leading-relaxed [overflow-wrap:anywhere]">
                        {bindPolishOrphans(row.senderAction)}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700 leading-relaxed [overflow-wrap:anywhere]">
                        {bindPolishOrphans(row.receiverLocation)}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700 leading-relaxed [overflow-wrap:anywhere]">
                        {bindPolishOrphans(row.result)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* PDF vs Drukuj comparison */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {bindPolishOrphans('„Pobierz PDF” a „Drukuj” — wybór trybu eksportu A4')}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 [overflow-wrap:anywhere]">
                {bindPolishOrphans(
                  'Oba tryby zachowują symetryczne marginesy 20 mm z obu stron i numerację „str. X z Y” dla każdego dokumentu.'
                )}
              </p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                    <th className="px-3.5 py-2.5 font-semibold w-[22%]">Kryterium</th>
                    <th className="px-3.5 py-2.5 font-semibold w-[39%]">
                      Pobierz PDF (bezpośredni eksport)
                    </th>
                    <th className="px-3.5 py-2.5 font-semibold w-[39%]">
                      Drukuj (druk systemowy / Zapisz jako PDF)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {PRINT_VS_PDF_COMPARISON.map((row, idx) => (
                    <tr key={idx} className="align-top">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900 [overflow-wrap:anywhere]">
                        {bindPolishOrphans(row.feature)}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700 leading-relaxed [overflow-wrap:anywhere]">
                        {bindPolishOrphans(row.directPdf)}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700 leading-relaxed [overflow-wrap:anywhere]">
                        {bindPolishOrphans(row.systemPrint)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Backup, RODO & Updates */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              {bindPolishOrphans('Kopie zapasowe (.JSON / .ZIP), trwałość danych i RODO')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DATA_SAFETY_AND_RODO_RULES.map((rule, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-1.5"
                >
                  <h4 className="text-xs font-semibold text-slate-900 [overflow-wrap:anywhere]">
                    {bindPolishOrphans(rule.title)}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed [overflow-wrap:anywhere]">
                    {bindPolishOrphans(rule.body)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Role FAQ */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-blue-900 shrink-0" />
              <h3 className="text-base font-semibold text-slate-900">
                {bindPolishOrphans(`Najczęstsze pytania (${guide.tabLabel})`)}
              </h3>
            </div>

            <div className="divide-y divide-slate-200">
              {guide.faq.map((item, idx) => (
                <div key={idx} className="py-3.5 first:pt-2 last:pb-1 space-y-1">
                  <p className="text-xs font-semibold text-slate-950 [overflow-wrap:anywhere]">
                    {bindPolishOrphans(item.question)}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed [overflow-wrap:anywhere]">
                    {bindPolishOrphans(item.answer)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
