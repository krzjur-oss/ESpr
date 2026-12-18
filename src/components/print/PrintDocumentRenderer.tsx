import React, { useMemo } from 'react';
import {
  NDST_NEXT_SEMESTER_OPTIONS,
  NDST_OBSERVATION_OPTIONS,
  NDST_TEACHER_ACTION_OPTIONS,
} from '../../data/ndstOptions';
import {
  CURRICULUM_STATUS_LABELS,
  EfektyNauczaniaDoc,
  KartaInformacyjnaDoc,
  OpiniaFunkcjonowaniaUczniaDoc,
  PodsumowanieSpecjalistyDoc,
  ProtokolRadyPedagogicznejDoc,
  ReportDocument,
  SPECIALIST_ROLE_LABELS,
  UzasadnienieNdstDoc,
  UzasadnienieNieklasyfikowaniaDoc,
  ZbiorczeEfektyDoc,
} from '../../types/reports';
import { compareClassNames } from '../../utils/classSorting';
import { DEFAULT_OPINIA_BASIS, stripTrailingPercent } from '../../utils/documentFactory';
import { bindPolishOrphans } from '../../utils/polishTypography';
import { PaginatedA4Document, PaginatedFlowItem } from './PaginatedA4Document';

interface PrintDocumentRendererProps {
  doc: ReportDocument;
  isLast?: boolean;
  onPageCountChange?: (docId: string, count: number) => void;
}

interface SubTemplateProps<T extends ReportDocument> {
  doc: T;
  isLast: boolean;
  onPageCountChange?: (docId: string, count: number) => void;
}

const EmptyLine = () => <span className="text-slate-600 italic">Nie uzupełniono</span>;

const SectionHeading: React.FC<{ number?: string; title: string }> = ({ number, title }) => (
  <div className="border-b border-slate-300 pb-1 mb-1.5 flex items-baseline gap-1.5 min-w-0">
    {number && (
      <span className="font-mono-tabular text-[11px] font-semibold text-slate-700 shrink-0">
        {number}
      </span>
    )}
    <h4 className="text-[11.5px] font-bold uppercase tracking-wide text-slate-900 min-w-0 [overflow-wrap:anywhere]">
      {bindPolishOrphans(title)}
    </h4>
  </div>
);

const DottedRuleLine: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`inline-block w-full border-b border-dotted border-slate-400 h-[1.05em] align-baseline ${className}`}
  />
);

function renderBreakableDots(minDots: string): React.ReactNode {
  if (minDots.length <= 10) return minDots;
  const chunks: string[] = [];
  for (let i = 0; i < minDots.length; i += 8) {
    chunks.push(minDots.slice(i, i + 8));
  }
  return chunks.map((chunk, idx) => (
    <React.Fragment key={idx}>
      {idx > 0 && <wbr />}
      {chunk}
    </React.Fragment>
  ));
}

const DottedFill: React.FC<{ value?: string; minDots?: string; fullLine?: boolean }> = ({
  value,
  minDots = '......................',
  fullLine = false,
}) => {
  const trimmed = value?.trim();
  if (!trimmed) {
    if (fullLine) {
      return <DottedRuleLine className="flex-1 min-w-[60px]" />;
    }
    return (
      <span className="text-slate-500 tracking-wider max-w-full break-all [overflow-wrap:anywhere]">
        {renderBreakableDots(minDots)}
      </span>
    );
  }
  return (
    <span className="font-medium text-slate-950 [overflow-wrap:anywhere] break-words">
      {bindPolishOrphans(trimmed)}
    </span>
  );
};

const PrintCheckbox: React.FC<{
  checked: boolean;
  label: string;
  children?: React.ReactNode;
}> = ({ checked, label, children }) => (
  <div className="print-avoid-break flex items-start gap-2 text-[11px] leading-[1.42] text-slate-900 min-w-0">
    <span
      className={`mt-[2.5px] inline-flex h-[11px] w-[11px] shrink-0 items-center justify-center border ${
        checked
          ? 'border-slate-950 bg-slate-100 text-slate-950'
          : 'border-slate-700 bg-white'
      }`}
      aria-hidden="true"
    >
      {checked && (
        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 fill-none stroke-current" strokeWidth={2.2}>
          <polyline points="2 6.5 4.8 9.2 10 3" />
        </svg>
      )}
    </span>
    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
      <span className={checked ? 'font-medium text-slate-950' : 'text-slate-800'}>
        {bindPolishOrphans(label)}
      </span>
      {children}
    </div>
  </div>
);

const PrintChoiceBadge: React.FC<{ label: string; selected: boolean }> = ({ label, selected }) => (
  <span
    className={
      selected
        ? 'inline-block border border-slate-900 px-1 py-0 text-[10px] font-bold text-slate-950'
        : 'text-[10.5px] text-slate-500'
    }
  >
    {bindPolishOrphans(label)}
  </span>
);

const SignatureFooter: React.FC<{ roleLabel: string; name: string; date: string }> = ({
  roleLabel,
  name,
  date,
}) => (
  <div className="print-avoid-break mt-8 pt-4 border-t border-slate-200 flex items-end justify-between gap-8 text-[11px] text-slate-800">
    <div className="min-w-0">
      <p className="text-slate-500">Data sporządzenia:</p>
      <p className="mt-1 font-mono-tabular font-medium text-slate-900">
        {date ? bindPolishOrphans(date) : '......................'}
      </p>
    </div>
    <div className="text-center min-w-[210px] max-w-[260px]">
      <div className="h-8 border-b border-dotted border-slate-400 mb-1" />
      <p className="text-[10px] text-slate-600">{bindPolishOrphans(roleLabel)}</p>
      {name && (
        <p className="text-[10.5px] font-medium text-slate-800 mt-0.5 [overflow-wrap:anywhere]">
          {bindPolishOrphans(name)}
        </p>
      )}
    </div>
  </div>
);

function isLongText(value: string, threshold = 340): boolean {
  const trimmed = value.trim();
  return trimmed.length > threshold || trimmed.includes('\n');
}

const EfektyNauczaniaPrint: React.FC<SubTemplateProps<EfektyNauczaniaDoc>> = ({
  doc,
  isLast,
  onPageCountChange,
}) => {
  const items = useMemo<PaginatedFlowItem[]>(() => {
    const flow: PaginatedFlowItem[] = [
      {
        kind: 'block',
        key: 'header',
        keepWithNext: true,
        className: 'border-b-2 border-slate-900 pb-3 mb-4',
        render: () => (
          <>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-[10.5px] text-slate-600 mb-1.5">
              <span className="min-w-0 break-words">{doc.schoolName || 'Nazwa szkoły / placówki'}</span>
              <span className="font-mono-tabular shrink-0">
                Rok szkolny {doc.schoolYear || '—'} · Semestr {doc.semester}
              </span>
            </div>
            <h1 className="font-serif-doc text-lg font-bold text-slate-950 tracking-tight">
              Karta sprawozdania z efektów nauczania
            </h1>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'meta-table',
        className: 'mb-4',
        render: () => (
          <table className="w-full table-fixed border border-slate-300 text-[11px]">
            <tbody>
              <tr className="border-b border-slate-300">
                <th className="w-1/4 bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Przedmiot / zajęcia
                </th>
                <td className="w-1/4 px-2.5 py-1.5 border-r border-slate-300 font-medium">
                  {doc.subject || '—'}
                </td>
                <th className="w-1/5 bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Klasa
                </th>
                <td className="px-2.5 py-1.5 font-medium">{doc.className || '—'}</td>
              </tr>
              <tr className="border-b border-slate-300">
                <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Nauczyciel
                </th>
                <td className="px-2.5 py-1.5 border-r border-slate-300">{doc.teacherName || '—'}</td>
                <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Nr programu
                </th>
                <td className="px-2.5 py-1.5 font-mono-tabular">{doc.programNumber || '—'}</td>
              </tr>
              <tr>
                <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Podręcznik
                </th>
                <td className="px-2.5 py-1.5 border-r border-slate-300">
                  {doc.textbookTitle || '—'}
                </td>
                <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Nr podręcznika
                </th>
                <td className="px-2.5 py-1.5 font-mono-tabular">{doc.textbookNumber || '—'}</td>
              </tr>
            </tbody>
          </table>
        ),
      },
    ];

    if (isLongText(doc.curriculumNotes)) {
      flow.push(
        {
          kind: 'block',
          key: 'sec-1-head',
          keepWithNext: true,
          className: 'mb-1',
          render: () => (
            <>
              <SectionHeading number="1." title="Stopień realizacji podstawy programowej" />
              <div className="text-[11.5px] leading-[1.5] text-slate-900 whitespace-pre-line">
                <p className="font-semibold text-slate-900">
                  Stan realizacji: {CURRICULUM_STATUS_LABELS[doc.curriculumStatus]}
                </p>
                {doc.curriculumStatus !== 'na_biezaco' && doc.curriculumScope && (
                  <p className="mt-1">
                    <span className="font-medium">Zakres:</span> {doc.curriculumScope}
                  </p>
                )}
                <p className="mt-1 font-medium">Uwagi:</p>
              </div>
            </>
          ),
        },
        {
          kind: 'prose',
          key: 'sec-1-notes',
          text: doc.curriculumNotes,
        }
      );
    } else {
      flow.push({
        kind: 'block',
        key: 'sec-1',
        className: 'mb-3.5',
        render: () => (
          <>
            <SectionHeading number="1." title="Stopień realizacji podstawy programowej" />
            <div className="text-[11.5px] leading-[1.5] text-slate-900 whitespace-pre-line">
              <p className="font-semibold text-slate-900">
                Stan realizacji: {CURRICULUM_STATUS_LABELS[doc.curriculumStatus]}
              </p>
              {doc.curriculumStatus !== 'na_biezaco' && doc.curriculumScope && (
                <p className="mt-1">
                  <span className="font-medium">Zakres:</span> {doc.curriculumScope}
                </p>
              )}
              {doc.curriculumNotes && (
                <p className="mt-1">
                  <span className="font-medium">Uwagi:</span> {doc.curriculumNotes}
                </p>
              )}
            </div>
          </>
        ),
      });
    }

    if (isLongText(doc.gradesNotes)) {
      flow.push(
        {
          kind: 'block',
          key: 'sec-2-head',
          keepWithNext: true,
          className: 'mb-1.5',
          render: () => (
            <>
              <SectionHeading
                number="2."
                title="Analiza wyników klasyfikacji (oceny niedostateczne i celujące)"
              />
              <div className="grid grid-cols-2 gap-4 border border-slate-300 bg-slate-50/50 px-3 py-2 text-[11.5px] leading-[1.5] text-slate-900">
                <div>
                  Liczba ocen niedostatecznych:{' '}
                  <strong className="font-mono-tabular">{doc.failingGradesCount || '0'}</strong>
                </div>
                <div>
                  Liczba ocen celujących:{' '}
                  <strong className="font-mono-tabular">{doc.excellentGradesCount || '0'}</strong>
                </div>
              </div>
            </>
          ),
        },
        {
          kind: 'prose',
          key: 'sec-2-notes',
          text: doc.gradesNotes,
        }
      );
    } else {
      flow.push({
        kind: 'block',
        key: 'sec-2',
        className: 'mb-3.5',
        render: () => (
          <>
            <SectionHeading
              number="2."
              title="Analiza wyników klasyfikacji (oceny niedostateczne i celujące)"
            />
            <div className="text-[11.5px] leading-[1.5] text-slate-900 whitespace-pre-line">
              <div className="grid grid-cols-2 gap-4 border border-slate-300 bg-slate-50/50 px-3 py-2 mb-1.5">
                <div>
                  Liczba ocen niedostatecznych:{' '}
                  <strong className="font-mono-tabular">{doc.failingGradesCount || '0'}</strong>
                </div>
                <div>
                  Liczba ocen celujących:{' '}
                  <strong className="font-mono-tabular">{doc.excellentGradesCount || '0'}</strong>
                </div>
              </div>
              {doc.gradesNotes ? <p>{doc.gradesNotes}</p> : null}
            </div>
          </>
        ),
      });
    }

    flow.push(
      {
        kind: 'prose',
        key: 'sec-3',
        number: '3.',
        title: 'Podsumowanie efektów zindywidualizowanej ścieżki kształcenia',
        text: doc.individualPathNotApplicable ? 'Nie dotyczy.' : doc.individualPathSummary,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-4',
        number: '4.',
        title: 'Udział w konkursach, zawodach międzyszkolnych i sukcesy',
        text: doc.competitionsNone
          ? 'Brak udziału w konkursach w bieżącym okresie.'
          : doc.competitionsDetails,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-5',
        number: '5.',
        title: 'Wyjazdy edukacyjne w ramach realizacji podstawy programowej',
        text: doc.educationalTrips,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-6',
        number: '6.',
        title: 'Realizacja programu wychowawczo-profilaktycznego',
        text: doc.preventiveProgram,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-7',
        number: '7.',
        title: 'Stopień realizacji wniosków z poprzedniego roku szkolnego',
        text: doc.previousConclusionsStatus,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-8',
        number: '8.',
        title: 'Wnioski do dalszej pracy',
        text: doc.futureConclusions,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'block',
        key: 'signature',
        render: () => (
          <SignatureFooter
            roleLabel="Podpis nauczyciela"
            name={doc.teacherName}
            date={doc.signatureDate}
          />
        ),
      }
    );

    return flow;
  }, [doc]);

  return (
    <PaginatedA4Document
      docId={doc.id}
      isLast={isLast}
      items={items}
      onPageCountChange={onPageCountChange}
    />
  );
};

const ZbiorczeEfektyPrint: React.FC<SubTemplateProps<ZbiorczeEfektyDoc>> = ({
  doc,
  isLast,
  onPageCountChange,
}) => {
  const items = useMemo<PaginatedFlowItem[]>(() => {
    const sortedRows = [...doc.rows].sort((a, b) => compareClassNames(a.className, b.className));

    const flow: PaginatedFlowItem[] = [
      {
        kind: 'block',
        key: 'header',
        keepWithNext: true,
        className: 'border-b-2 border-slate-900 pb-3 mb-4',
        render: () => (
          <>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-[10.5px] text-slate-600 mb-1.5">
              <span className="min-w-0 break-words">{doc.schoolName || 'Nazwa szkoły / placówki'}</span>
              <span className="font-mono-tabular shrink-0">
                Rok szkolny {doc.schoolYear || '—'} · Semestr {doc.semester}
              </span>
            </div>
            <h1 className="font-serif-doc text-lg font-bold text-slate-950 tracking-tight">
              Karta zbiorczego sprawozdania z efektów nauczania
            </h1>
            <p className="mt-1 text-[11px] text-slate-700">
              {doc.mode === 'wczesnoszkolna'
                ? 'Zespół edukacji wczesnoszkolnej (klasy I–III)'
                : `Zespół przedmiotowy: ${doc.subjectOrStage || '—'}`}{' '}
              · Koordynator: <strong className="text-slate-900">{doc.coordinatorName || '—'}</strong>
            </p>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'sec-1-heading',
        keepWithNext: true,
        className: 'mb-1.5',
        render: () => (
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900">
            1. Zestawienie klas i realizacji podstawy programowej
          </h4>
        ),
      },
      {
        kind: 'table',
        key: 'sec-1-table',
        wrapperClassName: 'mb-4',
        tableClassName: 'w-full table-fixed border border-slate-300 text-[10.5px]',
        thead: (
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 text-left">
              <th className="px-2 py-1.5 border-r border-slate-300 w-[10%]">Klasa</th>
              <th className="px-2 py-1.5 border-r border-slate-300 w-[18%]">Nauczyciel</th>
              <th className="px-2 py-1.5 border-r border-slate-300 w-[27%]">Podstawa programowa</th>
              <th className="px-2 py-1.5 border-r border-slate-300 text-center w-[8%]">Ndst</th>
              <th className="px-2 py-1.5 border-r border-slate-300 text-center w-[8%]">Cel</th>
              <th className="px-2 py-1.5 w-[29%]">Uwagi</th>
            </tr>
          </thead>
        ),
        rows: sortedRows.map((r) => ({
          key: r.id,
          renderRow: () => (
            <tr className="border-b border-slate-200 align-top">
              <td className="px-2 py-1.5 border-r border-slate-300 font-semibold">
                {r.className || '—'}
              </td>
              <td className="px-2 py-1.5 border-r border-slate-300">{r.teacherName || '—'}</td>
              <td className="px-2 py-1.5 border-r border-slate-300">
                {CURRICULUM_STATUS_LABELS[r.curriculumStatus]}
                {r.curriculumDetails ? ` (${r.curriculumDetails})` : ''}
              </td>
              <td className="px-2 py-1.5 border-r border-slate-300 text-center font-mono-tabular">
                {r.failingCount || '0'}
              </td>
              <td className="px-2 py-1.5 border-r border-slate-300 text-center font-mono-tabular">
                {r.excellentCount || '0'}
              </td>
              <td className="px-2 py-1.5">{r.notes || '—'}</td>
            </tr>
          ),
        })),
      },
    ];

    if (doc.mode === 'wczesnoszkolna') {
      flow.push({
        kind: 'block',
        key: 'early-ed-areas',
        className: 'grid grid-cols-2 gap-4 mb-3.5',
        render: () => (
          <>
            <div className="border border-slate-300 p-2.5">
              <h4 className="text-[10.5px] font-bold uppercase text-slate-900 mb-1">
                Obszary mocne (klasy I–III)
              </h4>
              <p className="text-[11px] whitespace-pre-line">
                {doc.earlyEdStrongAreas || 'Nie uzupełniono'}
              </p>
            </div>
            <div className="border border-slate-300 p-2.5">
              <h4 className="text-[10.5px] font-bold uppercase text-slate-900 mb-1">
                Obszary słabsze / wymagające wsparcia
              </h4>
              <p className="text-[11px] whitespace-pre-line">
                {doc.earlyEdWeakAreas || 'Nie uzupełniono'}
              </p>
            </div>
          </>
        ),
      });
    }

    flow.push(
      {
        kind: 'prose',
        key: 'sec-2',
        number: '2.',
        title: 'Osiągnięcia i udział w konkursach',
        text: doc.achievements,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-3',
        number: '3.',
        title: 'Wyjazdy edukacyjne w ramach realizacji podstawy programowej',
        text: doc.educationalTrips,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-4',
        number: '4.',
        title: 'Realizacja programu wychowawczo-profilaktycznego',
        text: doc.preventiveProgram,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-5',
        number: '5.',
        title: 'Stopień realizacji wniosków z poprzedniego roku szkolnego',
        text: doc.previousConclusionsStatus,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-6',
        number: '6.',
        title: 'Wnioski do dalszej pracy',
        text: doc.futureConclusions,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'block',
        key: 'signature',
        render: () => (
          <SignatureFooter
            roleLabel="Podpis koordynatora zespołu"
            name={doc.coordinatorName}
            date={doc.signatureDate}
          />
        ),
      }
    );

    return flow;
  }, [doc]);

  return (
    <PaginatedA4Document
      docId={doc.id}
      isLast={isLast}
      items={items}
      onPageCountChange={onPageCountChange}
    />
  );
};

const KartaInformacyjnaPrint: React.FC<SubTemplateProps<KartaInformacyjnaDoc>> = ({
  doc,
  isLast,
  onPageCountChange,
}) => {
  const items = useMemo<PaginatedFlowItem[]>(() => {
    const flow: PaginatedFlowItem[] = [
      {
        kind: 'block',
        key: 'header',
        keepWithNext: true,
        className: 'border-b-2 border-slate-900 pb-3 mb-4',
        render: () => (
          <>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-[10.5px] text-slate-600 mb-1.5">
              <span className="min-w-0 break-words">{doc.schoolName || 'Nazwa szkoły / placówki'}</span>
              <span className="font-mono-tabular shrink-0">Rok szkolny {doc.schoolYear || '—'}</span>
            </div>
            <h1 className="font-serif-doc text-lg font-bold text-slate-950 tracking-tight">
              Karta informacyjna nauczyciela
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-700">
              Za okres rozliczeniowy:{' '}
              <strong className="font-mono-tabular text-slate-900">{doc.period || '—'}</strong>
            </p>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'meta-table',
        className: 'mb-4',
        render: () => (
          <table className="w-full table-fixed border border-slate-300 text-[11px]">
            <tbody>
              <tr className="border-b border-slate-300">
                <th className="w-1/3 bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Imię i nazwisko nauczyciela
                </th>
                <td className="px-2.5 py-1.5 font-medium">{doc.teacherName || '—'}</td>
              </tr>
              <tr className="border-b border-slate-300">
                <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Łączna liczba godzin w szkole
                </th>
                <td className="px-2.5 py-1.5 font-mono-tabular">{doc.totalHours || '—'}</td>
              </tr>
              <tr className="border-b border-slate-300">
                <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Wychowawstwo klasy
                </th>
                <td className="px-2.5 py-1.5">{doc.homeroomClass || 'Brak'}</td>
              </tr>
              <tr>
                <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300 align-top">
                  Wymiar godzin z przedmiotów / zajęć
                </th>
                <td className="px-2.5 py-1.5">
                  {doc.subjectHours.some((s) => s.subject.trim()) ? (
                    <ul className="space-y-0.5">
                      {doc.subjectHours
                        .filter((s) => s.subject.trim())
                        .map((s) => (
                          <li key={s.id} className="flex justify-between gap-4">
                            <span className="min-w-0 break-words">{s.subject}</span>
                            <span className="font-mono-tabular font-medium shrink-0 whitespace-nowrap">
                              {s.hours || '—'} godz.
                            </span>
                          </li>
                        ))}
                    </ul>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        ),
      },
      {
        kind: 'block',
        key: 'sec-1',
        className: 'mb-3.5',
        render: () => (
          <>
            <SectionHeading number="1." title="Podnoszenie własnych kwalifikacji" />
            <div className="space-y-1.5 text-[11.5px] leading-[1.5] text-slate-900">
              <p>
                <strong>Studia / kursy kwalifikacyjne:</strong>{' '}
                {doc.qualificationsStudies || 'Brak w okresie rozliczeniowym'}
              </p>
              <p>
                <strong>Kursy doskonalące, warsztaty, szkoleniowe RP:</strong>{' '}
                {doc.qualificationsWorkshops || 'Brak w okresie rozliczeniowym'}
              </p>
              <p>
                <strong>Zebrania metodyczne i zespoły przedmiotowe:</strong>{' '}
                {doc.qualificationsMethodical || '—'}
              </p>
            </div>
          </>
        ),
      },
      {
        kind: 'prose',
        key: 'sec-2',
        number: '2.',
        title: 'Osiągnięcia uczniów (olimpiady, konkursy, zawody)',
        text: doc.studentAchievements,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-3',
        number: '3.',
        title: 'Organizacja wycieczek szkolnych i wyjazdów (funkcja kierownika)',
        text: doc.tripsOrganization,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-4',
        number: '4.',
        title: 'Wzbogacenie bazy dydaktycznej i materiałowej szkoły',
        text: doc.didacticBaseEnrichment,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-5',
        number: '5.',
        title: 'Zajęcia statutowe',
        text: doc.statutoryActivities,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'block',
        key: 'sec-6-heading',
        keepWithNext: true,
        className: 'mb-1.5',
        render: () => (
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
            6. Realizacja zadań dodatkowych zleconych przez dyrektora
          </h4>
        ),
      },
      {
        kind: 'table',
        key: 'sec-6-table',
        wrapperClassName: 'mb-3.5',
        tableClassName: 'w-full table-fixed border border-slate-300 text-[10.5px]',
        thead: (
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 text-left">
              <th className="w-1/3 px-2 py-1 border-r border-slate-300">Rodzaj zadania</th>
              <th className="w-1/3 px-2 py-1 border-r border-slate-300">Wyniki</th>
              <th className="w-1/3 px-2 py-1">Wnioski</th>
            </tr>
          </thead>
        ),
        rows: doc.directorTasks.map((t) => ({
          key: t.id,
          renderRow: () => (
            <tr className="border-b border-slate-200 align-top">
              <td className="px-2 py-1.5 border-r border-slate-300">{t.taskType || '—'}</td>
              <td className="px-2 py-1.5 border-r border-slate-300 whitespace-pre-line">
                {t.results || '—'}
              </td>
              <td className="px-2 py-1.5 whitespace-pre-line">{t.conclusions || '—'}</td>
            </tr>
          ),
        })),
      },
      {
        kind: 'block',
        key: 'sec-7-heading',
        keepWithNext: true,
        className: 'mb-1.5',
        render: () => (
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
            7. Zadania podejmowane z inicjatywy nauczyciela
          </h4>
        ),
      },
      {
        kind: 'table',
        key: 'sec-7-table',
        wrapperClassName: 'mb-3.5',
        tableClassName: 'w-full table-fixed border border-slate-300 text-[10.5px]',
        thead: (
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 text-left">
              <th className="w-1/3 px-2 py-1 border-r border-slate-300">Rodzaj zadania</th>
              <th className="w-1/3 px-2 py-1 border-r border-slate-300">Wyniki</th>
              <th className="w-1/3 px-2 py-1">Wnioski</th>
            </tr>
          </thead>
        ),
        rows: doc.teacherInitiativeTasks.map((t) => ({
          key: t.id,
          renderRow: () => (
            <tr className="border-b border-slate-200 align-top">
              <td className="px-2 py-1.5 border-r border-slate-300">{t.taskType || '—'}</td>
              <td className="px-2 py-1.5 border-r border-slate-300 whitespace-pre-line">
                {t.results || '—'}
              </td>
              <td className="px-2 py-1.5 whitespace-pre-line">{t.conclusions || '—'}</td>
            </tr>
          ),
        })),
      },
      {
        kind: 'block',
        key: 'signature',
        render: () => (
          <SignatureFooter
            roleLabel="Podpis nauczyciela"
            name={doc.teacherName}
            date={doc.signatureDate}
          />
        ),
      },
    ];

    return flow;
  }, [doc]);

  return (
    <PaginatedA4Document
      docId={doc.id}
      isLast={isLast}
      items={items}
      onPageCountChange={onPageCountChange}
    />
  );
};

const PodsumowanieSpecjalistyPrint: React.FC<SubTemplateProps<PodsumowanieSpecjalistyDoc>> = ({
  doc,
  isLast,
  onPageCountChange,
}) => {
  const items = useMemo<PaginatedFlowItem[]>(
    () => [
      {
        kind: 'block',
        key: 'header',
        keepWithNext: true,
        className: 'border-b-2 border-slate-900 pb-3 mb-4',
        render: () => (
          <>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-[10.5px] text-slate-600 mb-1.5">
              <span className="min-w-0 break-words">{doc.schoolName || 'Nazwa szkoły / placówki'}</span>
              <span className="font-mono-tabular shrink-0">
                Rok szkolny {doc.schoolYear || '—'} · Semestr {doc.semester}
              </span>
            </div>
            <h1 className="font-serif-doc text-lg font-bold text-slate-950 tracking-tight">
              Podsumowanie efektów pracy
            </h1>
            <p className="mt-1 text-[11.5px] font-semibold text-slate-800">
              {SPECIALIST_ROLE_LABELS[doc.role]}
            </p>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'meta-table',
        className: 'mb-4',
        render: () => (
          <table className="w-full table-fixed border border-slate-300 text-[11px]">
            <tbody>
              <tr className="border-b border-slate-300">
                <th className="w-1/3 bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                  Imię i nazwisko specjalisty / osoby
                </th>
                <td className="px-2.5 py-1.5 font-medium">{doc.specialistName || '—'}</td>
              </tr>
              {doc.studentInfo && (
                <tr className="border-b border-slate-300">
                  <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300">
                    Uczeń / klasa / zakres
                  </th>
                  <td className="px-2.5 py-1.5">{doc.studentInfo}</td>
                </tr>
              )}
              {doc.plannedTasks && (
                <tr>
                  <th className="bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 border-r border-slate-300 align-top">
                    Planowane zadania
                  </th>
                  <td className="px-2.5 py-1.5 whitespace-pre-line">{doc.plannedTasks}</td>
                </tr>
              )}
            </tbody>
          </table>
        ),
      },
      {
        kind: 'prose',
        key: 'sec-1',
        number: '1.',
        title: 'Realizacja zadań',
        text: doc.tasksRealization,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-2',
        number: '2.',
        title: 'Efekty podjętych działań',
        text: doc.effects,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-3',
        number: '3.',
        title: 'Wnioski',
        text: doc.conclusions,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-4',
        number: '4.',
        title: 'Realizacja Programu Wychowawczo-Profilaktycznego',
        text: doc.preventiveProgram,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-5',
        number: '5.',
        title: 'Stopień realizacji wniosków z poprzedniego roku szkolnego',
        text: doc.previousConclusionsStatus,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'prose',
        key: 'sec-6',
        number: '6.',
        title: 'Wnioski do dalszej pracy',
        text: doc.futureConclusions,
        emptyFallback: <EmptyLine />,
      },
      {
        kind: 'block',
        key: 'signature',
        render: () => (
          <SignatureFooter
            roleLabel="Podpis specjalisty / koordynatora"
            name={doc.specialistName}
            date={doc.signatureDate}
          />
        ),
      },
    ],
    [doc]
  );

  return (
    <PaginatedA4Document
      docId={doc.id}
      isLast={isLast}
      items={items}
      onPageCountChange={onPageCountChange}
    />
  );
};

const UzasadnienieNieklasyfikowaniaPrint: React.FC<
  SubTemplateProps<UzasadnienieNieklasyfikowaniaDoc>
> = ({ doc, isLast, onPageCountChange }) => {
  const isAnnual = doc.classificationPeriod === 'roczne';
  const schoolYearText = doc.schoolYear.trim() || '..../....';
  const attachmentText = doc.attachmentNumber.trim() || '....';

  const items = useMemo<PaginatedFlowItem[]>(() => {
    const flow: PaginatedFlowItem[] = [
      {
        kind: 'block',
        key: 'top-bar',
        keepWithNext: true,
        className: 'flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-[11px] mb-5',
        render: () => (
          <>
            <span className="text-slate-600 text-[10.5px] font-sans min-w-0 break-words">
              {doc.schoolName?.trim() || ''}
            </span>
            <span className="font-mono-tabular shrink-0 text-[11.5px]">
              Załącznik nr {attachmentText}/{schoolYearText}
            </span>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'header',
        keepWithNext: true,
        className: 'text-center mb-8',
        render: () => (
          <h1 className="text-[15.5px] font-bold uppercase tracking-wide leading-[1.45] text-slate-950">
            UZASADNIENIE
            <br />
            {isAnnual
              ? `NIEKLASYFIKOWANIA UCZNIA ZA ROK SZKOLNY ${schoolYearText}`
              : 'NIEKLASYFIKOWANIA UCZNIA ZA I PÓŁROCZE'}
            <br />Z PRZEDMIOTU
          </h1>
        ),
      },
      {
        kind: 'block',
        key: 'student-info',
        className: 'space-y-2.5 text-[12px] leading-[1.6] mb-9',
        render: () => (
          <>
            <p className={!doc.studentName.trim() ? 'flex items-baseline gap-1.5' : ''}>
              <strong className="shrink-0">Nazwisko i{'\u00A0'}imię ucznia:</strong>{' '}
              <DottedFill value={doc.studentName} fullLine />
            </p>
            <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
              <span>
                <strong>Klasa:</strong> <DottedFill value={doc.className} minDots="............" />
              </span>
              <span>
                <strong>rok szkolny:</strong>{' '}
                <span className="font-mono-tabular">{schoolYearText}</span>
              </span>
              <span className="flex-1 min-w-[170px] flex items-baseline gap-1.5">
                <strong className="shrink-0">Przedmiot:</strong>
                <DottedFill value={doc.subject} fullLine />
              </span>
            </p>
            <p className={!doc.teacherName.trim() ? 'flex items-baseline gap-1.5' : ''}>
              <strong className="shrink-0">Nauczyciel prowadzący:</strong>{' '}
              <DottedFill value={doc.teacherName} fullLine />
            </p>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'body-p1',
        className: 'text-[12px] leading-[1.7] text-justify mb-4',
        render: () => (
          <p className="indent-7">
            W wyniku klasyfikacji {isAnnual ? 'rocznej' : 'śródrocznej'} uczeń/uczennica nie
            uzyskał/a podstaw do ustalenia {isAnnual ? 'rocznej' : 'śródrocznej'} oceny
            klasyfikacyjnej z powodu{' '}
            <span className="font-mono-tabular font-semibold">
              {stripTrailingPercent(doc.absencePercent) || '..........'}
            </span>{' '}
            % nieobecności na zajęciach.
          </p>
        ),
      },
      {
        kind: 'block',
        key: 'body-p2',
        className: `text-[12px] leading-[1.7] text-justify ${
          doc.additionalJustification.trim() ? 'mb-4' : 'mb-0'
        }`,
        render: () => (
          <p className="indent-7">
            Pomimo działań podjętych przez nauczyciela uczeń/uczennica nie opanował podstawowych
            umiejętności i wiadomości, które umożliwiałyby uzyskanie pozytywnej oceny{' '}
            {isAnnual
              ? `w roku szkolnym ${schoolYearText}.`
              : `w I półroczu roku szkolnego ${schoolYearText}.`}
          </p>
        ),
      },
    ];

    if (doc.additionalJustification.trim()) {
      flow.push({
        kind: 'prose',
        key: 'additional',
        text: doc.additionalJustification.trim(),
        indent: true,
        textClassName: 'text-[12px] leading-[1.7] text-justify',
        wrapperClassName: 'mb-0',
      });
    }

    flow.push({
      kind: 'block',
      key: 'signature',
      className: 'mt-16 flex items-end justify-between gap-8 text-[11px]',
      render: () => (
        <>
          <div className="text-slate-600">
            {doc.signatureDate.trim() && (
              <p className="font-mono-tabular text-[10.5px] text-slate-800">
                Data: {doc.signatureDate.trim()}
              </p>
            )}
          </div>
          <div className="text-center min-w-[270px]">
            <div className="h-7 border-b border-dotted border-slate-500 mb-1" />
            <p className="text-[10.5px] font-semibold text-slate-900">
              Podpis nauczyciela prowadzącego zajęcia edukacyjne
            </p>
            {doc.teacherName.trim() && (
              <p className="text-[10px] text-slate-600 mt-0.5">{doc.teacherName.trim()}</p>
            )}
          </div>
        </>
      ),
    });

    return flow;
  }, [attachmentText, doc, isAnnual, schoolYearText]);

  return (
    <PaginatedA4Document
      docId={doc.id}
      isLast={isLast}
      pageClassName="font-serif-doc text-slate-950"
      items={items}
      onPageCountChange={onPageCountChange}
    />
  );
};

const UzasadnienieNdstPrint: React.FC<SubTemplateProps<UzasadnienieNdstDoc>> = ({
  doc,
  isLast,
  onPageCountChange,
}) => {
  const isAnnual = doc.classificationPeriod === 'roczne';
  const schoolYearText = doc.schoolYear.trim() || '..../....';
  const attachmentText = doc.attachmentNumber.trim() || '....';

  const items = useMemo<PaginatedFlowItem[]>(() => {
    const gapLines = doc.curriculumGaps
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const cooperationLines = doc.parentsCooperation
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const flow: PaginatedFlowItem[] = [
      {
        kind: 'block',
        key: 'top-bar',
        keepWithNext: true,
        className: 'flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-[11px] mb-3',
        render: () => (
          <>
            <span className="text-slate-600 text-[10.5px] font-sans min-w-0 break-words">
              {doc.schoolName?.trim() || ''}
            </span>
            <span className="font-mono-tabular shrink-0 text-[11px]">
              Załącznik nr {attachmentText}/{schoolYearText}
            </span>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'header',
        keepWithNext: true,
        className: 'text-center mb-4',
        render: () => (
          <h1 className="text-[15px] font-bold uppercase tracking-wide leading-[1.4] text-slate-950">
            UZASADNIENIE
            <br />
            {isAnnual
              ? `OCENY NIEDOSTATECZNEJ ZA ROK SZKOLNY ${schoolYearText}`
              : 'OCENY NIEDOSTATECZNEJ ZA I PÓŁROCZE'}
            <br />Z PRZEDMIOTU
          </h1>
        ),
      },
      {
        kind: 'block',
        key: 'student-info',
        className: 'space-y-1.5 text-[11.5px] leading-[1.5] mb-3.5',
        render: () => (
          <>
            <p className={!doc.studentName.trim() ? 'flex items-baseline gap-1.5' : ''}>
              <strong className="shrink-0">Nazwisko i{'\u00A0'}imię ucznia:</strong>{' '}
              <DottedFill value={doc.studentName} fullLine />
            </p>
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
              <span>
                <strong>Klasa:</strong> <DottedFill value={doc.className} minDots="............" />
              </span>
              <span>
                <strong>rok szkolny:</strong>{' '}
                <span className="font-mono-tabular">{schoolYearText}</span>
              </span>
              <span className="flex-1 min-w-[170px] flex items-baseline gap-1.5">
                <strong className="shrink-0">Przedmiot:</strong>
                <DottedFill value={doc.subject} fullLine />
              </span>
            </p>
            <p className={!doc.teacherName.trim() ? 'flex items-baseline gap-1.5' : ''}>
              <strong className="shrink-0">Nauczyciel prowadzący:</strong>{' '}
              <DottedFill value={doc.teacherName} fullLine />
            </p>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'intro-p',
        className: 'indent-7 text-[11.5px] leading-[1.55] text-justify mb-4',
        render: () => (
          <p>
            Uczeń w wyniku klasyfikacji {isAnnual ? 'rocznej' : 'śródrocznej'} uzyskał ocenę
            niedostateczną z zajęć edukacyjnych, ponieważ nie nabył podstawowych wiadomości i
            umiejętności przewidzianych w wymaganiach edukacyjnych na ocenę co najmniej
            dopuszczającą dla klasy <DottedFill value={doc.className} minDots="...................." />
            , {doc.educationStage || 'drugiego etapu kształcenia'}.
          </p>
        ),
      },
      // Section 1
      {
        kind: 'block',
        key: 'sec-1-heading',
        keepWithNext: true,
        className: 'mb-1.5',
        render: () => (
          <h2 className="text-[11.5px] font-bold text-slate-950">
            1. Braki w umiejętnościach i wiedzy ucznia{' '}
            <em className="font-semibold">(z podstawy programowej)</em>:
          </h2>
        ),
      },
    ];

    if (gapLines.length > 0) {
      gapLines.forEach((line, idx) => {
        const isLastLine = idx === gapLines.length - 1;
        flow.push({
          kind: 'block',
          key: `sec-1-gap-${idx}`,
          className: isLastLine ? 'mb-3.5' : 'mb-1',
          render: () => (
            <ul className="list-disc pl-6 text-[11px] leading-[1.45]">
              <li>{line}</li>
            </ul>
          ),
        });
      });
    } else {
      flow.push({
        kind: 'block',
        key: 'sec-1-empty',
        className: 'mb-3.5',
        render: () => (
          <ul className="list-disc pl-6 space-y-1.5 text-[11px] text-slate-500">
            {Array.from({ length: 5 }).map((_, idx) => (
              <li key={idx}>
                <DottedRuleLine />
              </li>
            ))}
          </ul>
        ),
      });
    }

    // Section 2
    flow.push({
      kind: 'block',
      key: 'sec-2-heading',
      keepWithNext: true,
      className: 'mb-1.5',
      render: () => (
        <h2 className="text-[11.5px] font-bold text-slate-950">
          2. Obserwacja pracy i zaangażowania ucznia w trakcie zajęć{' '}
          <em className="font-semibold">(do wyboru)</em>:
        </h2>
      ),
    });

    NDST_OBSERVATION_OPTIONS.forEach((opt, idx) => {
      const isLastOpt = idx === NDST_OBSERVATION_OPTIONS.length - 1;
      flow.push({
        kind: 'block',
        key: `sec-2-opt-${opt.key}`,
        className: isLastOpt ? 'pl-1 mb-3.5' : 'pl-1 mb-1',
        render: () => (
          <PrintCheckbox checked={doc.observations.includes(opt.key)} label={opt.label} />
        ),
      });
    });

    // Section 3
    flow.push({
      kind: 'block',
      key: 'sec-3-heading',
      keepWithNext: true,
      className: 'mb-1.5',
      render: () => (
        <h2 className="text-[11.5px] font-bold text-slate-950">
          3. Działania podjęte przez nauczyciela <em className="font-semibold">(do wyboru)</em>:
        </h2>
      ),
    });

    NDST_TEACHER_ACTION_OPTIONS.forEach((opt, idx) => {
      const isLastOpt = idx === NDST_TEACHER_ACTION_OPTIONS.length - 1;
      const checked = doc.teacherActions.includes(opt.key);
      flow.push({
        kind: 'block',
        key: `sec-3-opt-${opt.key}`,
        className: isLastOpt ? 'pl-1 mb-3.5' : 'pl-1 mb-1.5',
        render: () => {
          if (opt.key === 'przedstawienie_harmonogramu_poprawy') {
            return (
              <PrintCheckbox checked={checked} label={`${opt.label}, kiedy? `}>
                <DottedFill
                  value={checked ? doc.improvementScheduleWhen : ''}
                  minDots="....................."
                />
                {', w jakiej formie? '}
                <DottedFill
                  value={checked ? doc.improvementScheduleForm : ''}
                  minDots="................................."
                />
              </PrintCheckbox>
            );
          }
          if (opt.key === 'dodatkowe_zadania') {
            return (
              <PrintCheckbox
                checked={checked}
                label={`${opt.label}, proszę podać przykłady: `}
              >
                <DottedFill
                  value={checked ? doc.additionalTasksExamples : ''}
                  minDots="........................................"
                />
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10.5px]">
                  <span>czy uczeń wywiązywał się z zadań?</span>
                  <PrintChoiceBadge
                    label="TAK"
                    selected={checked && doc.additionalTasksCompleted === 'TAK'}
                  />
                  <span>/</span>
                  <PrintChoiceBadge
                    label="NIE"
                    selected={checked && doc.additionalTasksCompleted === 'NIE'}
                  />
                </div>
              </PrintCheckbox>
            );
          }
          if (opt.key === 'skierowanie_na_zajecia_dodatkowe') {
            return (
              <PrintCheckbox checked={checked} label={opt.label}>
                <div className="mt-0.5 space-y-0.5 text-[10.5px]">
                  <div>
                    pozalekcyjne, jakie?{' '}
                    <DottedFill
                      value={checked ? doc.remedialClassesWhat : ''}
                      minDots="..........................................."
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span>czy uczeń uczestniczył w zajęciach?</span>
                    <PrintChoiceBadge
                      label="TAK"
                      selected={checked && doc.remedialClassesAttended === 'TAK'}
                    />
                    <span>,</span>
                    <PrintChoiceBadge
                      label="NIE"
                      selected={checked && doc.remedialClassesAttended === 'NIE'}
                    />
                    <span>,</span>
                    <PrintChoiceBadge
                      label="RZADKO"
                      selected={checked && doc.remedialClassesAttended === 'RZADKO'}
                    />
                  </div>
                  <div>
                    jeżeli nie, to dlaczego:{' '}
                    <DottedFill
                      value={checked ? doc.remedialClassesNotAttendedReason : ''}
                      minDots="..............................................."
                    />
                  </div>
                </div>
              </PrintCheckbox>
            );
          }
          if (opt.key === 'powiadomienie_rodzicow') {
            return (
              <PrintCheckbox checked={checked} label={`${opt.label}, kiedy? `}>
                <DottedFill
                  value={checked ? doc.parentsNotifiedDate : ''}
                  minDots="..............."
                />{' '}
                (data)
              </PrintCheckbox>
            );
          }
          if (opt.key === 'poinstruowanie_rodzicow') {
            return (
              <PrintCheckbox checked={checked} label={`${opt.label}, kiedy? `}>
                <DottedFill
                  value={checked ? doc.parentsInstructedDate : ''}
                  minDots="..............."
                />
              </PrintCheckbox>
            );
          }
          if (opt.key === 'powiadomienie_pedagoga') {
            return (
              <PrintCheckbox checked={checked} label={`${opt.label}, kiedy? `}>
                <DottedFill
                  value={checked ? doc.pedagogueNotifiedDate : ''}
                  minDots="................................."
                />
              </PrintCheckbox>
            );
          }
          if (opt.key === 'inne_dzialania') {
            return (
              <PrintCheckbox checked={checked} label={`${opt.label}: `}>
                <DottedFill
                  value={checked ? doc.otherTeacherActionsText : ''}
                  minDots="....................................................................................."
                />
              </PrintCheckbox>
            );
          }
          return <PrintCheckbox checked={checked} label={opt.label} />;
        },
      });
    });

    // Section 4
    flow.push({
      kind: 'block',
      key: 'sec-4-heading',
      keepWithNext: true,
      className: 'mb-1.5',
      render: () => (
        <h2 className="text-[11.5px] font-bold text-slate-950">
          4. Współpraca z rodzicami/prawnymi opiekunami:
        </h2>
      ),
    });

    if (cooperationLines.length > 0) {
      flow.push({
        kind: 'prose',
        key: 'sec-4-prose',
        text: doc.parentsCooperation.trim(),
        textClassName: 'pl-1 text-[11px] leading-[1.5] text-slate-950',
        wrapperClassName: 'mb-3.5',
      });
    } else {
      flow.push({
        kind: 'block',
        key: 'sec-4-empty',
        className: 'space-y-2 text-[11px] text-slate-500 pl-1 mb-3.5',
        render: () => (
          <>
            {Array.from({ length: 4 }).map((_, idx) => (
              <p key={idx}>
                <DottedRuleLine />
              </p>
            ))}
          </>
        ),
      });
    }

    // Section 5
    flow.push({
      kind: 'block',
      key: 'sec-5-heading',
      keepWithNext: true,
      className: 'mb-1.5',
      render: () => (
        <h2 className="text-[11.5px] font-bold text-slate-950">
          5. Działania, które zostaną podjęte przez nauczyciela wobec ucznia w następnym semestrze
          celem wyeliminowania trudności dydaktycznych ucznia{' '}
          <em className="font-semibold">(do wyboru)</em>:
        </h2>
      ),
    });

    NDST_NEXT_SEMESTER_OPTIONS.forEach((opt, idx) => {
      const isLastOpt = idx === NDST_NEXT_SEMESTER_OPTIONS.length - 1;
      const checked = doc.nextSemesterActions.includes(opt.key);
      flow.push({
        kind: 'block',
        key: `sec-5-opt-${opt.key}`,
        className: isLastOpt ? 'pl-1 mb-4' : 'pl-1 mb-1',
        render: () =>
          opt.key === 'inne_nastepny_semestr' ? (
            <PrintCheckbox checked={checked} label={`${opt.label}: `}>
              <DottedFill
                value={checked ? doc.nextSemesterOtherText : ''}
                minDots="....................................................................................."
              />
            </PrintCheckbox>
          ) : (
            <PrintCheckbox checked={checked} label={opt.label} />
          ),
      });
    });

    flow.push(
      {
        kind: 'block',
        key: 'closing-p',
        className: 'indent-7 text-[11.5px] leading-[1.55] text-justify',
        render: () => (
          <p>
            Pomimo działań podjętych przez nauczyciela uczeń nie opanował podstawowych umiejętności
            i wiadomości, które umożliwiałyby uzyskanie pozytywnej oceny{' '}
            {isAnnual
              ? `w roku szkolnym ${schoolYearText}.`
              : `w I półroczu roku szkolnego ${schoolYearText}.`}
          </p>
        ),
      },
      {
        kind: 'block',
        key: 'signature',
        className: 'mt-10 flex items-end justify-between gap-8 text-[11px]',
        render: () => (
          <>
            <div className="text-slate-600">
              {doc.signatureDate.trim() && (
                <p className="font-mono-tabular text-[10.5px] text-slate-800">
                  Data: {doc.signatureDate.trim()}
                </p>
              )}
            </div>
            <div className="text-center min-w-[270px]">
              <div className="h-7 border-b border-dotted border-slate-500 mb-1" />
              <p className="text-[10.5px] font-semibold text-slate-900">
                Podpis nauczyciela prowadzącego zajęcia edukacyjne
              </p>
              {doc.teacherName.trim() && (
                <p className="text-[10px] text-slate-600 mt-0.5">{doc.teacherName.trim()}</p>
              )}
            </div>
          </>
        ),
      }
    );

    return flow;
  }, [attachmentText, doc, isAnnual, schoolYearText]);

  return (
    <PaginatedA4Document
      docId={doc.id}
      isLast={isLast}
      pageClassName="font-serif-doc text-slate-950"
      items={items}
      onPageCountChange={onPageCountChange}
    />
  );
};

const ProtokolRadyPedagogicznejPrint: React.FC<SubTemplateProps<ProtokolRadyPedagogicznejDoc>> = ({
  doc,
  isLast,
  onPageCountChange,
}) => {
  const schoolHeader = [doc.schoolName.trim(), doc.schoolAddress.trim()]
    .filter(Boolean)
    .join(', ');
  const freeMotionsNumber = doc.agendaPoints.length + 2;
  const closingNumber = doc.agendaPoints.length + 3;
  const effectiveClosingTime = doc.closingTime.trim() || doc.endTime.trim();

  const items = useMemo<PaginatedFlowItem[]>(() => {
    const flow: PaginatedFlowItem[] = [
      {
        kind: 'block',
        key: 'header',
        keepWithNext: true,
        className: 'text-center mb-5',
        render: () => (
          <>
            <h1 className="text-[14px] font-bold uppercase tracking-wide text-slate-950">
              PROTOKÓŁ NR <DottedFill value={doc.protocolNumber} minDots="......" /> /{' '}
              <DottedFill value={doc.schoolYear} minDots="............" />
            </h1>
            <p className="mt-1 text-[12px] text-slate-900">
              z{'\u00A0'}
              <DottedFill value={doc.meetingType} minDots="...................................." />{' '}
              posiedzenia Rady Pedagogicznej
            </p>
            <p className="mt-1 text-[11.5px] font-semibold text-slate-900">
              {schoolHeader ? bindPolishOrphans(schoolHeader) : <DottedRuleLine />}
            </p>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'sec-1',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 mb-3',
        render: () => (
          <p>
            <span className="font-bold">1. Data i miejsce zebrania:</span>{' '}
            <DottedFill value={doc.meetingDate} minDots="...................." />, godz.{' '}
            <DottedFill value={doc.startTime} minDots=".........." />–
            <DottedFill value={doc.endTime} minDots=".........." />,{' '}
            <DottedFill value={doc.meetingPlace} minDots="...................................." />
          </p>
        ),
      },
      {
        kind: 'block',
        key: 'sec-2',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 mb-3',
        render: () => (
          <p className={!doc.chairpersonName.trim() ? 'flex items-baseline gap-1.5' : ''}>
            <span className="font-bold shrink-0">2. Przewodniczący zebrania:</span>{' '}
            <DottedFill value={doc.chairpersonName} fullLine />
          </p>
        ),
      },
      {
        kind: 'block',
        key: 'sec-3',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 mb-3',
        render: () => (
          <p className={!doc.recorderName.trim() ? 'flex items-baseline gap-1.5' : ''}>
            <span className="font-bold shrink-0">3. Protokolant:</span>{' '}
            <DottedFill value={doc.recorderName} fullLine />
          </p>
        ),
      },
      {
        kind: 'block',
        key: 'sec-4',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 mb-3',
        render: () => (
          <>
            <p className="font-bold">4. Obecność i kworum:</p>
            <ul className="mt-1 list-disc pl-6 space-y-0.5">
              <li>
                Liczba członków Rady Pedagogicznej:{' '}
                <DottedFill value={doc.membersCount} minDots="........" />
              </li>
              <li>
                Liczba obecnych: <DottedFill value={doc.presentCount} minDots="........" /> (lista
                obecności stanowi Załącznik nr 1)
              </li>
              <li>
                Liczba nieobecnych: <DottedFill value={doc.absentCount} minDots="........" />
              </li>
              <li>
                Przewodniczący stwierdził prawomocność zebrania (
                <span className="font-medium">
                  {doc.quorumStatus === 'nie_osiagnieto'
                    ? 'kworum nie osiągnięto'
                    : 'kworum osiągnięto'}
                </span>
                ).
              </li>
            </ul>
          </>
        ),
      },
      // Section 5: Porządek obrad
      {
        kind: 'block',
        key: 'sec-5-heading',
        keepWithNext: true,
        className: 'text-[11.5px] leading-[1.52] text-slate-950 mb-1',
        render: () => <p className="font-bold">5. Porządek obrad:</p>,
      },
      {
        kind: 'block',
        key: 'sec-5-pt-1',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-6 mb-0.5',
        render: () => (
          <p>1. {doc.openingPointTitle.trim() || 'Otwarcie zebrania i przyjęcie porządku obrad.'}</p>
        ),
      },
    ];

    doc.agendaPoints.forEach((pt, idx) => {
      flow.push({
        kind: 'block',
        key: `sec-5-pt-${pt.id}`,
        className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-6 mb-0.5',
        render: () => (
          <p className={!pt.title.trim() ? 'flex items-baseline gap-1.5' : ''}>
            <span className="shrink-0">{idx + 2}.</span>{' '}
            {pt.title.trim() ? bindPolishOrphans(pt.title.trim()) : <DottedRuleLine />}
          </p>
        ),
      });
    });

    flow.push(
      {
        kind: 'block',
        key: 'sec-5-free-motions',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-6 mb-0.5',
        render: () => (
          <p>
            {freeMotionsNumber}.{' '}
            {doc.freeMotionsTitle.trim() || 'Wolne wnioski i podsumowanie obrad.'}
          </p>
        ),
      },
      {
        kind: 'block',
        key: 'sec-5-closing',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-6 mb-3',
        render: () => (
          <p>
            {closingNumber}. {doc.closingTitle.trim() || 'Zakończenie zebrania.'}
          </p>
        ),
      },
      // Section 6: Przebieg obrad
      {
        kind: 'block',
        key: 'sec-6-heading',
        keepWithNext: true,
        className: 'text-[11.5px] leading-[1.52] text-slate-950 mb-1.5',
        render: () => <p className="font-bold">6. Przebieg obrad:</p>,
      },
      {
        kind: 'block',
        key: 'sec-6-ad-1',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-4 text-justify mb-2.5',
        render: () => (
          <p>
            <span className="font-bold">Ad 1.</span> Przewodniczący powitał zebranych i przedstawił
            proponowany porządek obrad.{' '}
            {doc.openingAgendaChanges.trim() ? (
              <span>{doc.openingAgendaChanges.trim()} </span>
            ) : (
              <>
                <DottedFill value="" minDots="............................................" />
                {'. '}
              </>
            )}
            Porządek obrad przyjęto w głosowaniu: za –{' '}
            <DottedFill value={doc.agendaVoteFor} minDots="......" />, przeciw –{' '}
            <DottedFill value={doc.agendaVoteAgainst} minDots="......" />, wstrzymało się –{' '}
            <DottedFill value={doc.agendaVoteAbstained} minDots="......" />.
          </p>
        ),
      }
    );

    doc.agendaPoints.forEach((pt, idx) => {
      if (isLongText(pt.summary, 380)) {
        flow.push(
          {
            kind: 'block',
            key: `sec-6-ad-${pt.id}-label`,
            keepWithNext: true,
            className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-4 mb-0.5',
            render: () => <p className="font-bold">Ad {idx + 2}.</p>,
          },
          {
            kind: 'prose',
            key: `sec-6-ad-${pt.id}-summary`,
            text: pt.summary.trim(),
            textClassName: 'pl-4 text-[11.5px] leading-[1.52] text-justify text-slate-950',
            wrapperClassName: pt.hasResolution ? 'mb-1' : 'mb-2.5',
          }
        );
        if (pt.hasResolution) {
          flow.push({
            kind: 'block',
            key: `sec-6-ad-${pt.id}-res`,
            className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-4 text-justify mb-2.5',
            render: () => (
              <p>
                Podjęto Uchwałę nr <DottedFill value={pt.resolutionNumber} minDots=".........." /> w
                sprawie{' '}
                <DottedFill
                  value={pt.resolutionTopic}
                  minDots="...................................."
                />{' '}
                – wynik głosowania: za – <DottedFill value={pt.voteFor} minDots="......" />, przeciw
                – <DottedFill value={pt.voteAgainst} minDots="......" />, wstrzymało się –{' '}
                <DottedFill value={pt.voteAbstained} minDots="......" />. (Treść uchwały stanowi
                Załącznik nr <DottedFill value={pt.resolutionAttachmentNo} minDots="......" />
                ).
              </p>
            ),
          });
        }
      } else {
        flow.push({
          kind: 'block',
          key: `sec-6-ad-${pt.id}`,
          className:
            'text-[11.5px] leading-[1.52] text-slate-950 pl-4 text-justify space-y-1 mb-2.5',
          render: () => (
            <>
              <p>
                <span className="font-bold">Ad {idx + 2}.</span>{' '}
                {pt.summary.trim() ? (
                  <span className="whitespace-pre-line">{pt.summary.trim()}</span>
                ) : (
                  <DottedFill
                    value=""
                    minDots="........................................................................................"
                  />
                )}
              </p>
              {pt.hasResolution && (
                <p>
                  Podjęto Uchwałę nr <DottedFill value={pt.resolutionNumber} minDots=".........." />{' '}
                  w sprawie{' '}
                  <DottedFill
                    value={pt.resolutionTopic}
                    minDots="...................................."
                  />{' '}
                  – wynik głosowania: za – <DottedFill value={pt.voteFor} minDots="......" />,
                  przeciw – <DottedFill value={pt.voteAgainst} minDots="......" />, wstrzymało się –{' '}
                  <DottedFill value={pt.voteAbstained} minDots="......" />. (Treść uchwały stanowi
                  Załącznik nr <DottedFill value={pt.resolutionAttachmentNo} minDots="......" />
                  ).
                </p>
              )}
            </>
          ),
        });
      }
    });

    if (isLongText(doc.freeMotionsNotes, 380)) {
      flow.push(
        {
          kind: 'block',
          key: 'sec-6-free-label',
          keepWithNext: true,
          className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-4 mb-0.5',
          render: () => <p className="font-bold">Ad {freeMotionsNumber}.</p>,
        },
        {
          kind: 'prose',
          key: 'sec-6-free-prose',
          text: doc.freeMotionsNotes.trim(),
          textClassName: 'pl-4 text-[11.5px] leading-[1.52] text-justify text-slate-950',
          wrapperClassName: 'mb-2.5',
        }
      );
    } else {
      flow.push({
        kind: 'block',
        key: 'sec-6-free',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-4 text-justify mb-2.5',
        render: () => (
          <p>
            <span className="font-bold">Ad {freeMotionsNumber}.</span>{' '}
            {doc.freeMotionsNotes.trim() ? (
              <span className="whitespace-pre-line">{doc.freeMotionsNotes.trim()}</span>
            ) : (
              <DottedFill
                value=""
                minDots="........................................................................................"
              />
            )}
          </p>
        ),
      });
    }

    flow.push(
      {
        kind: 'block',
        key: 'sec-6-closing',
        className: 'text-[11.5px] leading-[1.52] text-slate-950 pl-4 text-justify mb-3',
        render: () => (
          <p>
            <span className="font-bold">Ad {closingNumber}.</span> Po wyczerpaniu porządku obrad
            Przewodniczący podziękował za udział i zamknął posiedzenie o godz.{' '}
            <DottedFill value={effectiveClosingTime} minDots=".........." />.
          </p>
        ),
      },
      {
        kind: 'block',
        key: 'sec-7-heading',
        keepWithNext: true,
        className: 'text-[11.5px] leading-[1.52] text-slate-950 pt-1 mb-1',
        render: () => <p className="font-bold">7. Załączniki:</p>,
      },
      ...doc.attachments.map<PaginatedFlowItem>((att, idx) => ({
        kind: 'block',
        key: `sec-7-att-${att.id}`,
        className: `text-[11.5px] leading-[1.52] text-slate-950 ${
          idx === doc.attachments.length - 1 ? 'mb-3' : 'mb-0.5'
        }`,
        render: () => (
          <ul className="list-disc pl-6">
            <li>
              Załącznik nr {idx + 1} –{' '}
              <DottedFill
                value={att.description}
                minDots="........................................................"
              />
            </li>
          </ul>
        ),
      })),
      {
        kind: 'block',
        key: 'signatures',
        className: 'mt-10 space-y-5 text-[11.5px] text-slate-950',
        render: () => (
          <>
            <p className="flex items-baseline gap-2">
              <span className="shrink-0">Przewodniczący Rady Pedagogicznej:</span>
              <DottedRuleLine className="flex-1 min-w-[80px]" />
            </p>
            <p className="flex items-baseline gap-2">
              <span className="shrink-0">Protokolant:</span>
              <DottedRuleLine className="flex-1 min-w-[80px]" />
            </p>
          </>
        ),
      }
    );

    return flow;
  }, [closingNumber, doc, effectiveClosingTime, freeMotionsNumber, schoolHeader]);

  return (
    <PaginatedA4Document
      docId={doc.id}
      isLast={isLast}
      pageClassName="font-serif-doc text-slate-950"
      items={items}
      onPageCountChange={onPageCountChange}
    />
  );
};

const OpiniaSubfieldPrint: React.FC<{
  label: string;
  value: string;
}> = ({ label, value }) => {
  const trimmed = value.trim();
  const formattedLabel = bindPolishOrphans(label);
  if (!trimmed) {
    return (
      <div className="pl-4 space-y-0.5">
        <p>- {formattedLabel}:</p>
        <p>
          <DottedRuleLine />
        </p>
      </div>
    );
  }
  return (
    <p className="pl-4 [overflow-wrap:anywhere]">
      <span>- {formattedLabel}: </span>
      <span className="whitespace-pre-line font-normal text-slate-950 [overflow-wrap:anywhere]">
        {bindPolishOrphans(trimmed)}
      </span>
    </p>
  );
};

const OpiniaFunkcjonowaniaUczniaPrint: React.FC<
  SubTemplateProps<OpiniaFunkcjonowaniaUczniaDoc>
> = ({ doc, isLast, onPageCountChange }) => {
  const items = useMemo<PaginatedFlowItem[]>(() => {
    const areaRows: Array<{
      code: string;
      heading: string;
      strengths: string;
      difficulties: string;
    }> = [
      {
        code: 'a)',
        heading: 'Uczenie się i stosowanie wiedzy:',
        strengths: doc.learningStrengths,
        difficulties: doc.learningDifficulties,
      },
      {
        code: 'b)',
        heading:
          'Ogólne zadania i obowiązki (podejmowanie i realizacja zadań, samodzielność, organizacja pracy):',
        strengths: doc.tasksStrengths,
        difficulties: doc.tasksDifficulties,
      },
      {
        code: 'c)',
        heading: 'Porozumiewanie się (rozumienie i tworzenie komunikatów werbalnych i niewerbalnych):',
        strengths: doc.communicationStrengths,
        difficulties: doc.communicationDifficulties,
      },
      {
        code: 'd)',
        heading: 'Motoryka i mobilność (w tym aktywność manualna, sprawność ruchowa):',
        strengths: doc.motorStrengths,
        difficulties: doc.motorDifficulties,
      },
      {
        code: 'e)',
        heading:
          'Dbanie o siebie i samodzielność (utrzymywanie porządku wokół siebie, dbanie o mienie i bezpieczeństwo):',
        strengths: doc.selfCareStrengths,
        difficulties: doc.selfCareDifficulties,
      },
    ];

    const basisText = doc.opinionBasis.trim() || DEFAULT_OPINIA_BASIS;

    const pushSubfield = (
      flow: PaginatedFlowItem[],
      keyPrefix: string,
      label: string,
      value: string,
      wrapperMb: string,
      plClass = 'pl-4'
    ) => {
      if (isLongText(value, 380)) {
        flow.push(
          {
            kind: 'block',
            key: `${keyPrefix}-label`,
            keepWithNext: true,
            className: `${plClass} text-[11px] leading-[1.48] text-slate-950 mb-0.5`,
            render: () => <p>- {label}:</p>,
          },
          {
            kind: 'prose',
            key: `${keyPrefix}-prose`,
            text: value.trim(),
            textClassName: `${plClass} text-[11px] leading-[1.48] text-slate-950`,
            wrapperClassName: wrapperMb,
          }
        );
      } else {
        flow.push({
          kind: 'block',
          key: keyPrefix,
          className: `text-[11px] leading-[1.48] text-slate-950 ${wrapperMb}`,
          render: () => (
            <div className={plClass === 'pl-7' ? 'pl-3' : ''}>
              <OpiniaSubfieldPrint label={label} value={value} />
            </div>
          ),
        });
      }
    };

    const flow: PaginatedFlowItem[] = [
      {
        kind: 'block',
        key: 'top-header',
        keepWithNext: true,
        className: 'grid grid-cols-2 gap-8 text-[11px] leading-[1.4] mb-5',
        render: () => (
          <>
            <div>
              <p>
                {doc.issuePlaceAndDate.trim() ? (
                  <DottedFill value={doc.issuePlaceAndDate} />
                ) : (
                  <DottedRuleLine />
                )}
              </p>
              <p className="text-[9.5px] text-slate-600 mt-0.5">
                (miejscowość i data sporządzenia / wydania)
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <p>
                  <DottedRuleLine />
                </p>
                <p className="text-[9.5px] text-slate-600 mt-0.5">(pieczęć szkoły / placówki)</p>
                {doc.schoolName.trim() && (
                  <p className="text-[9.5px] text-slate-700 mt-0.5">
                    {bindPolishOrphans(doc.schoolName.trim())}
                  </p>
                )}
              </div>

              <div>
                <p className="text-[10.5px] text-slate-900">Otrzymał/a (kopię):</p>
                <p className="mt-1.5">
                  {doc.recipientAcknowledgement.trim() ? (
                    <DottedFill value={doc.recipientAcknowledgement} />
                  ) : (
                    <DottedRuleLine />
                  )}
                </p>
                <p className="text-[9.5px] text-slate-600 mt-0.5">
                  (podpis rodzica/opiekuna prawnego lub pełnoletniego ucznia, data)
                </p>
              </div>
            </div>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'title',
        keepWithNext: true,
        className: 'text-center mb-4',
        render: () => (
          <h1 className="text-[13.5px] font-bold uppercase tracking-wide text-slate-950">
            OPINIA O FUNKCJONOWANIU UCZNIA W SZKOLE
          </h1>
        ),
      },
      {
        kind: 'block',
        key: 'sec-1',
        className: 'space-y-1 text-[11px] leading-[1.48] text-slate-950 mb-3.5',
        render: () => (
          <>
            <p className="font-bold">1. Dane ucznia:</p>
            <p className={`pl-4 ${!doc.studentName.trim() ? 'flex items-baseline gap-1.5' : ''}`}>
              <span className="shrink-0">Imię i{'\u00A0'}nazwisko:</span>{' '}
              <DottedFill value={doc.studentName} fullLine />
            </p>
            <p className={`pl-4 ${!doc.className.trim() ? 'flex items-baseline gap-1.5' : ''}`}>
              <span className="shrink-0">Klasa / oddział:</span>{' '}
              <DottedFill value={doc.className} fullLine />
            </p>
            <div className="pl-4">
              <p>
                Cel sporządzenia opinii (np. na potrzeby postępowania przed zespołem orzekającym w{' '}
                <DottedFill value="" minDots="........................" />
                ):
              </p>
              <p className="mt-0.5">
                {doc.opinionPurpose.trim() ? (
                  <span className="whitespace-pre-line [overflow-wrap:anywhere]">
                    {bindPolishOrphans(doc.opinionPurpose.trim())}
                  </span>
                ) : (
                  <DottedRuleLine />
                )}
              </p>
            </div>
          </>
        ),
      },
      {
        kind: 'block',
        key: 'sec-2',
        className: 'space-y-1.5 text-[11px] leading-[1.48] text-slate-950 mb-3.5',
        render: () => (
          <>
            <p className="font-bold">2. Podstawa opracowania opinii:</p>
            <p className="pl-4 whitespace-pre-line text-justify">{basisText}</p>
            <p className="pl-4 text-[10px] text-slate-700 italic">
              [Jeśli uczeń jest objęty kształceniem specjalnym – dołącza się aktualną WOPFU; jeśli
              zajęciami rewalidacyjno-wychowawczymi – aktualną okresową ocenę funkcjonowania.]
            </p>
            {(doc.attachWopfu || doc.attachRewalidacja) && (
              <div className="pl-4 space-y-0.5 pt-0.5">
                {doc.attachWopfu && (
                  <PrintCheckbox
                    checked={true}
                    label="Dołączono aktualną WOPFU (uczeń objęty kształceniem specjalnym)."
                  />
                )}
                {doc.attachRewalidacja && (
                  <PrintCheckbox
                    checked={true}
                    label="Dołączono aktualną okresową ocenę funkcjonowania (zajęcia rewalidacyjno-wychowawcze)."
                  />
                )}
              </div>
            )}
          </>
        ),
      },
      {
        kind: 'block',
        key: 'sec-3-heading',
        keepWithNext: true,
        className: 'text-[11px] leading-[1.48] text-slate-950 mb-2',
        render: () => (
          <p className="font-bold">
            3. Funkcjonowanie ucznia w obszarach aktywności i uczestnictwa (z uwzględnieniem
            mocnych stron, uzdolnień i trudności):
          </p>
        ),
      },
    ];

    areaRows.forEach((area) => {
      const combinedLen = area.strengths.trim().length + area.difficulties.trim().length;
      if (
        combinedLen > 450 ||
        area.strengths.includes('\n') ||
        area.difficulties.includes('\n')
      ) {
        flow.push({
          kind: 'block',
          key: `sec-3-${area.code}-head`,
          keepWithNext: true,
          className: 'pl-3 text-[11px] leading-[1.48] text-slate-950 mb-0.5',
          render: () => (
            <p className="font-medium">
              {area.code} {area.heading}
            </p>
          ),
        });
        pushSubfield(
          flow,
          `sec-3-${area.code}-strengths`,
          'Mocne strony / uzdolnienia',
          area.strengths,
          'mb-0.5',
          'pl-7'
        );
        pushSubfield(
          flow,
          `sec-3-${area.code}-difficulties`,
          'Trudności i warunki sprzyjające lepszemu funkcjonowaniu',
          area.difficulties,
          'mb-2',
          'pl-7'
        );
      } else {
        flow.push({
          kind: 'block',
          key: `sec-3-${area.code}`,
          className: 'pl-3 space-y-0.5 text-[11px] leading-[1.48] text-slate-950 mb-2',
          render: () => (
            <>
              <p className="font-medium">
                {area.code} {area.heading}
              </p>
              <OpiniaSubfieldPrint label="Mocne strony / uzdolnienia" value={area.strengths} />
              <OpiniaSubfieldPrint
                label="Trudności i warunki sprzyjające lepszemu funkcjonowaniu"
                value={area.difficulties}
              />
            </>
          ),
        });
      }
    });

    // 3f
    if (isLongText(doc.homeLifeNotes, 380)) {
      flow.push(
        {
          kind: 'block',
          key: 'sec-3-f-head',
          keepWithNext: true,
          className: 'pl-3 text-[11px] leading-[1.48] text-slate-950 mb-0.5',
          render: () => (
            <p className="font-medium">
              f) Życie domowe (wyłącznie fakty potwierdzone w kontakcie z rodzicami/opiekunami ze
              wskazaniem źródła; w przypadku braku wiarygodnych informacji – wpis: „Brak danych
              potwierdzonych w szkole”):
            </p>
          ),
        },
        {
          kind: 'prose',
          key: 'sec-3-f-prose',
          text: doc.homeLifeNotes.trim(),
          textClassName: 'pl-7 text-[11px] leading-[1.48] text-slate-950',
          wrapperClassName: 'mb-2',
        }
      );
    } else {
      flow.push({
        kind: 'block',
        key: 'sec-3-f',
        className: 'pl-3 space-y-0.5 text-[11px] leading-[1.48] text-slate-950 mb-2',
        render: () => (
          <>
            <p className="font-medium">
              f) Życie domowe (wyłącznie fakty potwierdzone w kontakcie z rodzicami/opiekunami ze
              wskazaniem źródła; w przypadku braku wiarygodnych informacji – wpis: „Brak danych
              potwierdzonych w szkole”):
            </p>
            <p className="pl-4">
              {doc.homeLifeNotes.trim() ? (
                <span className="whitespace-pre-line [overflow-wrap:anywhere]">
                  {bindPolishOrphans(doc.homeLifeNotes.trim())}
                </span>
              ) : (
                <DottedRuleLine />
              )}
            </p>
          </>
        ),
      });
    }

    // 3g
    if (
      isLongText(doc.socialStrengths, 300) ||
      isLongText(doc.socialDifficulties, 300)
    ) {
      flow.push({
        kind: 'block',
        key: 'sec-3-g-head',
        keepWithNext: true,
        className: 'pl-3 text-[11px] leading-[1.48] text-slate-950 mb-0.5',
        render: () => (
          <p className="font-medium">
            g) Relacje i funkcjonowanie w społeczności szkolnej i lokalnej (współpraca z
            rówieśnikami i dorosłymi, przestrzeganie norm i zasad):
          </p>
        ),
      });
      pushSubfield(
        flow,
        'sec-3-g-strengths',
        'Mocne strony / uzdolnienia',
        doc.socialStrengths,
        'mb-0.5',
        'pl-7'
      );
      pushSubfield(
        flow,
        'sec-3-g-difficulties',
        'Trudności i warunki sprzyjające lepszemu funkcjonowaniu',
        doc.socialDifficulties,
        'mb-3.5',
        'pl-7'
      );
    } else {
      flow.push({
        kind: 'block',
        key: 'sec-3-g',
        className: 'pl-3 space-y-0.5 text-[11px] leading-[1.48] text-slate-950 mb-3.5',
        render: () => (
          <>
            <p className="font-medium">
              g) Relacje i funkcjonowanie w społeczności szkolnej i lokalnej (współpraca z
              rówieśnikami i dorosłymi, przestrzeganie norm i zasad):
            </p>
            <OpiniaSubfieldPrint label="Mocne strony / uzdolnienia" value={doc.socialStrengths} />
            <OpiniaSubfieldPrint
              label="Trudności i warunki sprzyjające lepszemu funkcjonowaniu"
              value={doc.socialDifficulties}
            />
          </>
        ),
      });
    }

    // 4. Działania podjęte przez nauczycieli i specjalistów
    flow.push({
      kind: 'block',
      key: 'sec-4-head',
      keepWithNext: true,
      className: 'text-[11px] leading-[1.48] text-slate-950 mb-1',
      render: () => (
        <p className="font-bold">
          4. Działania podjęte przez nauczycieli i specjalistów oraz udzielone wsparcie:
        </p>
      ),
    });
    pushSubfield(
      flow,
      'sec-4-forms',
      'Formy i zakres pomocy (np. pomoc psychologiczno-pedagogiczna, WWR, dostosowania wymagań)',
      doc.supportFormsAndScope,
      'mb-1',
      'pl-4'
    );
    pushSubfield(
      flow,
      'sec-4-period',
      'Okres udzielania wsparcia',
      doc.supportPeriod,
      'mb-1',
      'pl-4'
    );
    pushSubfield(
      flow,
      'sec-4-effects',
      'Efekty podjętych działań (co przyniosło poprawę, a jakie trudności nadal się utrzymują)',
      doc.supportEffects,
      'mb-3.5',
      'pl-4'
    );

    // 5. Wnioski dotyczące dalszej pracy z uczniem w szkole
    flow.push({
      kind: 'block',
      key: 'sec-5-head',
      keepWithNext: true,
      className: 'text-[11px] leading-[1.48] text-slate-950 mb-1',
      render: () => <p className="font-bold">5. Wnioski dotyczące dalszej pracy z uczniem w szkole:</p>,
    });

    if (doc.futureConclusions.trim()) {
      flow.push({
        kind: 'prose',
        key: 'sec-5-prose',
        text: doc.futureConclusions.trim(),
        textClassName: 'pl-3 text-[11px] leading-[1.48] text-slate-950',
        wrapperClassName: 'mb-0',
      });
    } else {
      flow.push({
        kind: 'block',
        key: 'sec-5-empty',
        className: 'pl-3 text-[11px] leading-[1.48] text-slate-950 mb-0',
        render: () => <DottedRuleLine />,
      });
    }

    flow.push({
      kind: 'block',
      key: 'signatures',
      className: 'mt-10 grid grid-cols-2 gap-10 text-[10.5px] text-slate-950',
      render: () => (
        <>
          <div className="text-center">
            <DottedRuleLine />
            <p className="mt-1">(podpis wychowawcy / nauczyciela / specjalisty)</p>
            {doc.teacherName.trim() && (
              <p className="text-[10px] text-slate-600 mt-0.5 [overflow-wrap:anywhere]">
                {bindPolishOrphans(doc.teacherName.trim())}
              </p>
            )}
          </div>
          <div className="text-center">
            <DottedRuleLine />
            <p className="mt-1">(podpis dyrektora szkoły)</p>
          </div>
        </>
      ),
    });

    return flow;
  }, [doc]);

  return (
    <PaginatedA4Document
      docId={doc.id}
      isLast={isLast}
      pageClassName="font-serif-doc text-slate-950"
      items={items}
      onPageCountChange={onPageCountChange}
    />
  );
};

export const PrintDocumentRenderer: React.FC<PrintDocumentRendererProps> = React.memo(
  ({ doc, isLast = true, onPageCountChange }) => {
    switch (doc.type) {
      case 'efekty_nauczania':
        return (
          <EfektyNauczaniaPrint
            doc={doc}
            isLast={isLast}
            onPageCountChange={onPageCountChange}
          />
        );
      case 'zbiorcze_efekty':
        return (
          <ZbiorczeEfektyPrint
            doc={doc}
            isLast={isLast}
            onPageCountChange={onPageCountChange}
          />
        );
      case 'karta_informacyjna':
        return (
          <KartaInformacyjnaPrint
            doc={doc}
            isLast={isLast}
            onPageCountChange={onPageCountChange}
          />
        );
      case 'podsumowanie_specjalisty':
        return (
          <PodsumowanieSpecjalistyPrint
            doc={doc}
            isLast={isLast}
            onPageCountChange={onPageCountChange}
          />
        );
      case 'uzasadnienie_nieklasyfikowania':
        return (
          <UzasadnienieNieklasyfikowaniaPrint
            doc={doc}
            isLast={isLast}
            onPageCountChange={onPageCountChange}
          />
        );
      case 'uzasadnienie_ndst':
        return (
          <UzasadnienieNdstPrint
            doc={doc}
            isLast={isLast}
            onPageCountChange={onPageCountChange}
          />
        );
      case 'protokol_rady_pedagogicznej':
        return (
          <ProtokolRadyPedagogicznejPrint
            doc={doc}
            isLast={isLast}
            onPageCountChange={onPageCountChange}
          />
        );
      case 'opinia_funkcjonowania_ucznia':
        return (
          <OpiniaFunkcjonowaniaUczniaPrint
            doc={doc}
            isLast={isLast}
            onPageCountChange={onPageCountChange}
          />
        );
    }
  }
);
PrintDocumentRenderer.displayName = 'PrintDocumentRenderer';
