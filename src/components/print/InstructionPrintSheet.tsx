import React, { useMemo } from 'react';
import { APP_RELEASE_DATE, APP_VERSION } from '../../data/changelog';
import {
  DATA_SAFETY_AND_RODO_RULES,
  INSTRUCTION_GUIDES,
  InstructionRole,
  PRINT_VS_PDF_COMPARISON,
  ROLE_HANDOFF_MATRIX,
} from '../../data/instructions';
import { PaginatedA4Document, PaginatedFlowItem } from './PaginatedA4Document';

interface InstructionPrintSheetProps {
  role: InstructionRole;
  isLast?: boolean;
  onPageCountChange?: (docId: string, count: number) => void;
}

export const InstructionPrintSheet: React.FC<InstructionPrintSheetProps> = React.memo(
  ({ role, isLast = true, onPageCountChange }) => {
    const guide = INSTRUCTION_GUIDES[role];
    const docId = `instruction-${role}`;

    const items = useMemo<PaginatedFlowItem[]>(() => {
      const flow: PaginatedFlowItem[] = [
        {
          kind: 'block',
          key: 'header',
          keepWithNext: true,
          className: 'border-b-2 border-slate-900 pb-3 mb-3.5',
          render: () => (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-3 text-[10px] text-slate-600 mb-1">
                <span className="min-w-0">E-Sprawozdania — Kreator Sprawozdań Szkolnych</span>
                <span className="font-mono-tabular shrink-0">
                  Wersja v{APP_VERSION} ({APP_RELEASE_DATE}) · Rola: {guide.tabLabel}
                </span>
              </div>
              <h1 className="font-serif-doc text-[19px] font-bold text-slate-950 leading-snug tracking-tight">
                {guide.documentTitle}
              </h1>
              <p className="mt-1 text-[10.5px] leading-[1.45] text-slate-700">
                {guide.subtitle}
              </p>
              <p className="mt-1.5 text-[10px] leading-[1.4] text-slate-600">
                <strong className="text-slate-900">Odbiorcy:</strong> {guide.audience}
              </p>
            </>
          ),
        },
        {
          kind: 'block',
          key: 'overview',
          className: 'mb-3.5 border border-slate-300 bg-slate-50 px-3 py-2.5',
          render: () => (
            <div className="text-[10.5px] leading-[1.45] text-slate-800">
              <p className="font-bold text-slate-900 mb-0.5">Zakres i zasada działania</p>
              <p>{guide.overview}</p>
            </div>
          ),
        },
        {
          kind: 'block',
          key: 'steps-heading',
          keepWithNext: true,
          className: 'mb-2',
          render: () => (
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
              1. Przebieg pracy krok po kroku ({guide.tabLabel})
            </h4>
          ),
        },
      ];

      guide.steps.forEach((step, idx) => {
        const isLastStep = idx === guide.steps.length - 1;
        flow.push({
          kind: 'block',
          key: `step-${step.number}`,
          className: isLastStep
            ? 'mb-3.5 pb-1'
            : 'mb-2.5 border-b border-slate-200 pb-2.5',
          render: () => (
            <div className="space-y-1">
              <div className="space-y-0.5 min-w-0">
                <h5 className="text-[11px] font-bold text-slate-950">
                  <span className="font-mono-tabular text-blue-900 mr-1.5">{step.number}.</span>
                  {step.title}
                </h5>
                <p className="text-[9.5px] font-medium text-slate-600">
                  <span className="text-slate-500">Gdzie w programie: </span>
                  {step.location}
                </p>
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[10.2px] leading-[1.46] text-slate-800">
                {step.details.map((detail, detailIdx) => (
                  <li key={detailIdx}>{detail}</li>
                ))}
              </ul>
              {step.tip && (
                <p className="mt-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[9.8px] leading-[1.4] text-slate-700">
                  <strong className="text-slate-900">Wskazówka:</strong> {step.tip}
                </p>
              )}
              {step.warning && (
                <p className="mt-1 rounded border border-amber-300 bg-amber-50/70 px-2.5 py-1 text-[9.8px] leading-[1.4] text-amber-950">
                  <strong className="text-amber-950">Uwaga:</strong> {step.warning}
                </p>
              )}
            </div>
          ),
        });
      });

      flow.push(
        {
          kind: 'block',
          key: 'handoff-heading',
          keepWithNext: true,
          className: 'mb-1.5',
          render: () => (
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
              2. Obieg paczek .json między rolami w szkole (offline)
            </h4>
          ),
        },
        {
          kind: 'table',
          key: 'handoff-table',
          wrapperClassName: 'mb-3.5',
          tableClassName: 'w-full table-fixed border border-slate-300 text-[9.6px] leading-[1.4]',
          thead: (
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-left text-slate-800">
                <th className="px-2 py-1.5 border-r border-slate-300 w-[19%]">Etap obiegu</th>
                <th className="px-2 py-1.5 border-r border-slate-300 w-[25%]">Działanie nadawcy</th>
                <th className="px-2 py-1.5 border-r border-slate-300 w-[31%]">Gdzie wczytuje odbiorca</th>
                <th className="px-2 py-1.5 w-[25%]">Efekt w aplikacji</th>
              </tr>
            </thead>
          ),
          rows: ROLE_HANDOFF_MATRIX.map((row, idx) => ({
            key: `handoff-${idx}`,
            renderRow: () => (
              <tr className="border-b border-slate-200 align-top">
                <td className="px-2 py-1.5 border-r border-slate-200 font-semibold text-slate-900">
                  {row.stage}
                </td>
                <td className="px-2 py-1.5 border-r border-slate-200 text-slate-800">
                  {row.senderAction}
                </td>
                <td className="px-2 py-1.5 border-r border-slate-200 text-slate-800">
                  {row.receiverLocation}
                </td>
                <td className="px-2 py-1.5 text-slate-800">{row.result}</td>
              </tr>
            ),
          })),
        },
        {
          kind: 'block',
          key: 'pdf-print-heading',
          keepWithNext: true,
          className: 'mb-1.5',
          render: () => (
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
              3. Pobierz PDF a Drukuj — porównanie trybów wydruku A4
            </h4>
          ),
        },
        {
          kind: 'table',
          key: 'pdf-print-table',
          wrapperClassName: 'mb-3.5',
          tableClassName: 'w-full table-fixed border border-slate-300 text-[9.6px] leading-[1.4]',
          thead: (
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-left text-slate-800">
                <th className="px-2 py-1.5 border-r border-slate-300 w-[22%]">Kryterium</th>
                <th className="px-2 py-1.5 border-r border-slate-300 w-[39%]">
                  Pobierz PDF (bezpośredni eksport)
                </th>
                <th className="px-2 py-1.5 w-[39%]">
                  Drukuj (druk systemowy / Zapisz jako PDF)
                </th>
              </tr>
            </thead>
          ),
          rows: PRINT_VS_PDF_COMPARISON.map((row, idx) => ({
            key: `cmp-${idx}`,
            renderRow: () => (
              <tr className="border-b border-slate-200 align-top">
                <td className="px-2 py-1.5 border-r border-slate-200 font-semibold text-slate-900">
                  {row.feature}
                </td>
                <td className="px-2 py-1.5 border-r border-slate-200 text-slate-800">
                  {row.directPdf}
                </td>
                <td className="px-2 py-1.5 text-slate-800">{row.systemPrint}</td>
              </tr>
            ),
          })),
        },
        {
          kind: 'block',
          key: 'safety-heading',
          keepWithNext: true,
          className: 'mb-2',
          render: () => (
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
              4. Bezpieczeństwo danych, kopie zapasowe (.JSON / .ZIP) i RODO
            </h4>
          ),
        }
      );

      DATA_SAFETY_AND_RODO_RULES.forEach((rule, idx) => {
        const isLastRule = idx === DATA_SAFETY_AND_RODO_RULES.length - 1;
        flow.push({
          kind: 'block',
          key: `safety-rule-${idx}`,
          className: isLastRule ? 'mb-3.5' : 'mb-2',
          render: () => (
            <div className="text-[10px] leading-[1.44] text-slate-800">
              <p className="font-bold text-slate-950">{rule.title}</p>
              <p className="mt-0.5">{rule.body}</p>
            </div>
          ),
        });
      });

      flow.push({
        kind: 'block',
        key: 'faq-heading',
        keepWithNext: true,
        className: 'mb-2',
        render: () => (
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
            5. Najczęstsze pytania ({guide.tabLabel})
          </h4>
        ),
      });

      guide.faq.forEach((item, idx) => {
        const isLastFaq = idx === guide.faq.length - 1;
        flow.push({
          kind: 'block',
          key: `faq-${idx}`,
          className: isLastFaq ? 'mb-1' : 'mb-2 border-b border-slate-200 pb-2',
          render: () => (
            <div className="text-[10px] leading-[1.44] text-slate-800">
              <p className="font-bold text-slate-950">Pyt.: {item.question}</p>
              <p className="mt-0.5">Odp.: {item.answer}</p>
            </div>
          ),
        });
      });

      return flow;
    }, [guide]);

    return (
      <PaginatedA4Document
        docId={docId}
        isLast={isLast}
        items={items}
        onPageCountChange={onPageCountChange}
      />
    );
  }
);
