import React, { useMemo } from 'react';
import { CURRICULUM_STATUS_LABELS } from '../../types/reports';
import { formatPercentLabel } from '../../utils/documentFactory';
import { ClassCollectiveReport } from '../../utils/supervision';
import { PaginatedA4Document, PaginatedFlowItem } from './PaginatedA4Document';

interface ClassCollectivePrintSheetProps {
  report: ClassCollectiveReport;
  isLast?: boolean;
  onPageCountChange?: (docId: string, count: number) => void;
}

export const ClassCollectivePrintSheet: React.FC<ClassCollectivePrintSheetProps> = React.memo(
  ({ report, isLast = true, onPageCountChange }) => {
    const semesterLabel =
      report.semesterFilter === 'all'
        ? 'Cały rok (Semestr I i II)'
        : `Semestr ${report.semesterFilter}`;

    const docId = `supervision-${report.className || 'klasa'}-${report.schoolYear || 'all'}-${report.semesterFilter}`;
    const todayFormatted = useMemo(() => new Date().toLocaleDateString('pl-PL'), []);

    const items = useMemo<PaginatedFlowItem[]>(() => {
      const individualPaths = report.subjectRows
        .filter((r) => r.individualPathSummary)
        .map((r) => `${r.subject} (${r.teacherName}): ${r.individualPathSummary}`);

      const competitions = report.subjectRows
        .filter((r) => r.competitionsDetails)
        .map((r) => `${r.subject} (${r.teacherName}): ${r.competitionsDetails}`);

      const trips = report.subjectRows
        .filter((r) => r.educationalTrips)
        .map((r) => `${r.subject} (${r.teacherName}): ${r.educationalTrips}`);

      const preventivePrograms = report.subjectRows
        .filter((r) => r.preventiveProgram)
        .map((r) => `${r.subject} (${r.teacherName}): ${r.preventiveProgram}`);

      const teacherConclusions = report.subjectRows
        .filter((r) => r.futureConclusions)
        .map((r) => ({
          subject: r.subject,
          teacherName: r.teacherName,
          semester: r.semester,
          text: r.futureConclusions,
        }));

      const homeroomTeachers = report.contributingTeachers
        .filter((t) => t.isHomeroom)
        .map((t) => t.teacherName);

      const flow: PaginatedFlowItem[] = [
        {
          kind: 'block',
          key: 'header',
          keepWithNext: true,
          className: 'border-b-2 border-slate-900 pb-3 mb-4',
          render: () => (
            <>
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 text-[10.5px] text-slate-600 mb-1.5">
                <span className="min-w-0 break-words">{report.schoolName || 'Nazwa szkoły / placówki'}</span>
                <span className="font-mono-tabular shrink-0">
                  Rok szkolny {report.schoolYear || 'wszystkie lata'} · {semesterLabel}
                </span>
              </div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                ZBIORCZE SPRAWOZDANIE KLASY — NADZÓR DYREKTORA
              </p>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="font-serif-doc text-xl font-bold text-slate-950 tracking-tight">
                  Klasa {report.className}
                </h1>
                <p className="text-[10.5px] text-slate-700">
                  Wychowawca:{' '}
                  <strong className="text-slate-950">
                    {homeroomTeachers.length > 0
                      ? homeroomTeachers.join(', ')
                      : 'Brak karty wychowawcy'}
                  </strong>
                </p>
              </div>
            </>
          ),
        },
        {
          kind: 'block',
          key: 'summary-metrics',
          className: 'mb-4',
          render: () => (
            <table className="w-full table-fixed border border-slate-300 text-[10.5px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-center text-slate-700">
                  <th className="px-2 py-1 border-r border-slate-300">Karty przedmiotów</th>
                  <th className="px-2 py-1 border-r border-slate-300">Nauczyciele</th>
                  <th className="px-2 py-1 border-r border-slate-300">Oceny ndst</th>
                  <th className="px-2 py-1 border-r border-slate-300">Oceny cel.</th>
                  <th className="px-2 py-1 border-r border-slate-300">Opóźnienia podstawy</th>
                  <th className="px-2 py-1">Wnioski NKL / NDST</th>
                </tr>
              </thead>
              <tbody>
                <tr className="text-center font-mono-tabular font-bold text-[12px] text-slate-950">
                  <td className="px-2 py-1.5 border-r border-slate-300">
                    {report.totals.subjectsCount}
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-300">
                    {report.totals.teachersCount}
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-300">
                    {report.totals.totalFailingGrades}
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-300">
                    {report.totals.totalExcellentGrades}
                  </td>
                  <td className="px-2 py-1.5 border-r border-slate-300">
                    {report.totals.delayedSubjectsCount}
                  </td>
                  <td className="px-2 py-1.5">
                    {report.totals.nklCount} / {report.totals.ndstCount}
                  </td>
                </tr>
              </tbody>
            </table>
          ),
        },
        {
          kind: 'block',
          key: 'sec-1-heading',
          keepWithNext: true,
          className: 'mb-1.5',
          render: () => (
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
              1. Zestawienie przedmiotów i realizacji podstawy programowej
            </h4>
          ),
        },
      ];

      if (report.subjectRows.length === 0) {
        flow.push({
          kind: 'block',
          key: 'sec-1-empty',
          className: 'mb-4',
          render: () => (
            <p className="text-[11px] text-slate-500 italic">
              Brak zaimportowanych kart efektów nauczania dla tej klasy.
            </p>
          ),
        });
      } else {
        flow.push({
          kind: 'table',
          key: 'sec-1-table',
          wrapperClassName: 'mb-4',
          tableClassName: 'w-full table-fixed border border-slate-300 text-[10px]',
          thead: (
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-left">
                <th className="px-2 py-1 border-r border-slate-300 w-[17%]">Przedmiot</th>
                <th className="px-2 py-1 border-r border-slate-300 w-[15%]">Nauczyciel</th>
                <th className="px-2 py-1 border-r border-slate-300 w-[23%]">Program i podręcznik</th>
                <th className="px-2 py-1 border-r border-slate-300 w-[31%]">Realizacja podstawy</th>
                <th className="px-1.5 py-1 border-r border-slate-300 text-center w-[7%]">Ndst</th>
                <th className="px-1.5 py-1 text-center w-[7%]">Cel</th>
              </tr>
            </thead>
          ),
          rows: report.subjectRows.map((row) => ({
            key: row.docId,
            renderRow: () => (
              <tr className="border-b border-slate-200 align-top">
                <td className="px-2 py-1.5 border-r border-slate-300 font-semibold">
                  {row.subject}
                  <div className="text-[9.5px] font-normal text-slate-500">
                    Sem. {row.semester}
                  </div>
                </td>
                <td className="px-2 py-1.5 border-r border-slate-300">{row.teacherName}</td>
                <td className="px-2 py-1.5 border-r border-slate-300">
                  {row.programNumber && (
                    <div className="font-mono-tabular">Prog.: {row.programNumber}</div>
                  )}
                  {row.textbookTitle && <div>{row.textbookTitle}</div>}
                  {row.textbookNumber && (
                    <div className="font-mono-tabular text-slate-600">
                      Nr dop.: {row.textbookNumber}
                    </div>
                  )}
                  {!row.programNumber && !row.textbookTitle && !row.textbookNumber && '—'}
                </td>
                <td className="px-2 py-1.5 border-r border-slate-300">
                  <span className="font-medium">
                    {CURRICULUM_STATUS_LABELS[row.curriculumStatus]}
                  </span>
                  {row.curriculumStatus !== 'na_biezaco' && row.curriculumScope && (
                    <div className="text-slate-700 mt-0.5">Zakres: {row.curriculumScope}</div>
                  )}
                  {row.curriculumNotes && (
                    <div className="text-slate-600 mt-0.5">{row.curriculumNotes}</div>
                  )}
                </td>
                <td className="px-1.5 py-1.5 border-r border-slate-300 text-center font-mono-tabular font-semibold">
                  {row.failingGradesCount}
                </td>
                <td className="px-1.5 py-1.5 text-center font-mono-tabular font-semibold">
                  {row.excellentGradesCount}
                </td>
              </tr>
            ),
          })),
        });
      }

      if (report.nklEntries.length > 0 || report.ndstEntries.length > 0) {
        flow.push(
          {
            kind: 'block',
            key: 'sec-2-heading',
            keepWithNext: true,
            className: 'mb-1.5',
            render: () => (
              <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
                2. Powiązane uzasadnienia nieklasyfikowania (NKL) i ocen niedostatecznych (NDST)
              </h4>
            ),
          },
          {
            kind: 'table',
            key: 'sec-2-table',
            wrapperClassName: 'mb-4',
            tableClassName: 'w-full table-fixed border border-slate-300 text-[10px]',
            thead: (
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-left">
                  <th className="px-2 py-1 border-r border-slate-300 w-[11%]">Typ</th>
                  <th className="px-2 py-1 border-r border-slate-300 w-[20%]">Uczeń</th>
                  <th className="px-2 py-1 border-r border-slate-300 w-[25%]">Przedmiot / nauczyciel</th>
                  <th className="px-2 py-1 w-[44%]">Szczegóły i załącznik</th>
                </tr>
              </thead>
            ),
            rows: [
              ...report.nklEntries.map((entry) => ({
                key: `nkl-${entry.docId}`,
                renderRow: () => (
                  <tr className="border-b border-slate-200 align-top">
                    <td className="px-2 py-1.5 border-r border-slate-300 font-bold">
                      NKL
                      <div className="font-normal text-[9px] text-slate-600">
                        {entry.classificationPeriod === 'roczne' ? 'Roczne' : 'Śródr.'}
                      </div>
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-300 font-medium">
                      {entry.studentName}
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-300">
                      <div>{entry.subject}</div>
                      <div className="text-slate-600">{entry.teacherName}</div>
                    </td>
                    <td className="px-2 py-1.5">
                      <div>
                        Nieobecność:{' '}
                        <strong className="font-mono-tabular">
                          {formatPercentLabel(entry.absencePercent)}
                        </strong>
                        {entry.attachmentNumber ? ` · Zał. nr ${entry.attachmentNumber}` : ''}
                      </div>
                      {entry.additionalJustification && (
                        <div className="text-slate-700 mt-0.5">{entry.additionalJustification}</div>
                      )}
                    </td>
                  </tr>
                ),
              })),
              ...report.ndstEntries.map((entry) => ({
                key: `ndst-${entry.docId}`,
                renderRow: () => (
                  <tr className="border-b border-slate-200 align-top">
                    <td className="px-2 py-1.5 border-r border-slate-300 font-bold">
                      NDST
                      <div className="font-normal text-[9px] text-slate-600">
                        {entry.classificationPeriod === 'roczne' ? 'Roczne' : 'Śródr.'}
                      </div>
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-300 font-medium">
                      {entry.studentName}
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-300">
                      <div>{entry.subject}</div>
                      <div className="text-slate-600">{entry.teacherName}</div>
                    </td>
                    <td className="px-2 py-1.5">
                      <div>
                        Obserwacje: {entry.observationsCount} · Działania:{' '}
                        {entry.teacherActionsCount}
                        {entry.attachmentNumber ? ` · Zał. nr ${entry.attachmentNumber}` : ''}
                      </div>
                      {entry.curriculumGaps && (
                        <div className="text-slate-700 mt-0.5">Braki: {entry.curriculumGaps}</div>
                      )}
                    </td>
                  </tr>
                ),
              })),
            ],
          }
        );
      }

      // Section 3: Homeroom & activities
      const activityGroups = [
        { key: 'paths', label: 'Zindywidualizowane ścieżki kształcenia:', items: individualPaths },
        { key: 'comp', label: 'Udział w konkursach i sukcesy:', items: competitions },
        { key: 'trips', label: 'Wyjazdy edukacyjne z przedmiotów:', items: trips },
        {
          key: 'prev',
          label: 'Program wychowawczo-profilaktyczny:',
          items: preventivePrograms,
        },
      ].filter((g) => g.items.length > 0);

      flow.push({
        kind: 'block',
        key: 'sec-3-heading',
        keepWithNext: true,
        className: 'mb-1.5',
        render: () => (
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
            3. Wychowawstwo klasy, konkursy, wycieczki i ścieżki indywidualne
          </h4>
        ),
      });

      if (report.homeroomEntries.length > 0) {
        report.homeroomEntries.forEach((h, idx) => {
          const isLastHomeroom = idx === report.homeroomEntries.length - 1;
          flow.push({
            kind: 'block',
            key: `sec-3-homeroom-${h.docId}`,
            className: `text-[10.5px] ${
              isLastHomeroom
                ? activityGroups.length > 0
                  ? 'mb-2.5'
                  : 'mb-4'
                : 'mb-2'
            }`,
            render: () => (
              <div className="border border-slate-300 bg-slate-50/50 p-2.5 space-y-1">
                <p className="font-semibold text-slate-900">
                  Karta informacyjna wychowawcy: {h.teacherName}
                  {h.period ? ` (${h.period})` : ''}
                </p>
                {h.studentAchievements && (
                  <p>
                    <strong>Osiągnięcia uczniów:</strong> {h.studentAchievements}
                  </p>
                )}
                {h.tripsOrganization && (
                  <p>
                    <strong>Organizacja wycieczek:</strong> {h.tripsOrganization}
                  </p>
                )}
                {h.didacticBaseEnrichment && (
                  <p>
                    <strong>Wzbogacenie bazy dydaktycznej:</strong> {h.didacticBaseEnrichment}
                  </p>
                )}
                {h.statutoryActivities && (
                  <p>
                    <strong>Zajęcia statutowe:</strong> {h.statutoryActivities}
                  </p>
                )}
                {h.directorTasksSummary.length > 0 && (
                  <p>
                    <strong>Zadania zlecone przez dyrektora:</strong>{' '}
                    {h.directorTasksSummary.join('; ')}
                  </p>
                )}
                {h.teacherInitiativeSummary.length > 0 && (
                  <p>
                    <strong>Inicjatywy własne:</strong> {h.teacherInitiativeSummary.join('; ')}
                  </p>
                )}
              </div>
            ),
          });
        });
      } else {
        flow.push({
          kind: 'block',
          key: 'sec-3-homeroom-empty',
          className: activityGroups.length > 0 ? 'mb-2' : 'mb-4',
          render: () => (
            <p className="text-[10.5px] text-slate-500 italic">
              Brak karty informacyjnej z przypisanym wychowawstwem klasy {report.className}.
            </p>
          ),
        });
      }

      activityGroups.forEach((group, groupIdx) => {
        const isLastGroup = groupIdx === activityGroups.length - 1;
        flow.push({
          kind: 'block',
          key: `sec-3-${group.key}-label`,
          keepWithNext: true,
          className: 'text-[10.5px] leading-[1.45] mb-0.5',
          render: () => <strong>{group.label}</strong>,
        });
        group.items.forEach((entryText, idx) => {
          const isLastItem = idx === group.items.length - 1;
          flow.push({
            kind: 'block',
            key: `sec-3-${group.key}-${idx}`,
            className: `text-[10.5px] leading-[1.45] ${
              isLastItem ? (isLastGroup ? 'mb-4' : 'mb-1.5') : 'mb-0.5'
            }`,
            render: () => (
              <ul className="list-disc pl-5">
                <li>{entryText}</li>
              </ul>
            ),
          });
        });
      });

      // Section 4: Conclusions & Director notes
      flow.push({
        kind: 'block',
        key: 'sec-4-heading',
        keepWithNext: true,
        className: 'mb-1.5',
        render: () => (
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300 pb-1">
            4. Zbiorcze wnioski nauczycieli oraz uwagi pokontrolne dyrektora
          </h4>
        ),
      });

      if (teacherConclusions.length > 0) {
        teacherConclusions.forEach((c, idx) => {
          const isLastConclusion = idx === teacherConclusions.length - 1;
          flow.push({
            kind: 'block',
            key: `sec-4-concl-${idx}`,
            className: `text-[10.5px] leading-[1.45] ${isLastConclusion ? 'mb-3' : 'mb-1'}`,
            render: () => (
              <ul className="list-disc pl-5">
                <li>
                  <strong>
                    {c.subject} ({c.teacherName}, Sem. {c.semester}):
                  </strong>{' '}
                  {c.text}
                </li>
              </ul>
            ),
          });
        });
      } else {
        flow.push({
          kind: 'block',
          key: 'sec-4-concl-empty',
          className: 'mb-3',
          render: () => (
            <p className="text-[10.5px] text-slate-500 italic">
              Nauczyciele nie wpisali wniosków do dalszej pracy w kartach tej klasy.
            </p>
          ),
        });
      }

      const trimmedNotes = report.directorNotes.trim();
      if (trimmedNotes.length > 360 || trimmedNotes.includes('\n')) {
        flow.push(
          {
            kind: 'block',
            key: 'sec-4-notes-head',
            keepWithNext: true,
            className:
              'border-t border-x border-slate-300 bg-slate-50/40 px-2.5 pt-2.5 pb-1 text-[10.5px]',
            render: () => <p className="font-bold text-slate-900">Uwagi i zalecenia dyrektora:</p>,
          },
          {
            kind: 'prose',
            key: 'sec-4-notes-prose',
            text: trimmedNotes,
            textClassName:
              'border-x border-b border-slate-300 bg-slate-50/40 px-2.5 pb-2.5 text-[10.5px] leading-[1.45] text-slate-900',
            wrapperClassName: 'mb-4',
          }
        );
      } else {
        flow.push({
          kind: 'block',
          key: 'sec-4-notes',
          className: 'mb-4',
          render: () => (
            <div className="border border-slate-300 bg-slate-50/40 p-2.5 text-[10.5px]">
              <p className="font-bold text-slate-900 mb-1">Uwagi i zalecenia dyrektora:</p>
              {trimmedNotes ? (
                <p className="whitespace-pre-line text-slate-900">{trimmedNotes}</p>
              ) : (
                <p className="text-slate-600 italic">Brak dodatkowych uwag dyrektora.</p>
              )}
            </div>
          ),
        });
      }

      flow.push({
        kind: 'block',
        key: 'signature',
        className:
          'mt-6 pt-3 border-t border-slate-200 flex items-end justify-between gap-8 text-[10.5px] text-slate-800',
        render: () => (
          <>
            <div>
              <p className="text-slate-500">Data zestawienia:</p>
              <p className="mt-1 font-mono-tabular font-medium text-slate-900">{todayFormatted}</p>
              <p className="mt-1 text-[9.5px] text-slate-500">
                Źródła danych: {report.contributingTeachers.length}{' '}
                {report.contributingTeachers.length === 1 ? 'nauczyciel' : 'nauczycieli'}
              </p>
            </div>
            <div className="text-center min-w-[230px]">
              <div className="h-7 border-b border-dotted border-slate-400 mb-1" />
              <p className="text-[10px] text-slate-600">
                Podpis dyrektora / osoby prowadzącej nadzór
              </p>
            </div>
          </>
        ),
      });

      return flow;
    }, [report, semesterLabel, todayFormatted]);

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
ClassCollectivePrintSheet.displayName = 'ClassCollectivePrintSheet';
