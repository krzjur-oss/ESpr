import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  MeasuredPaginationUnit,
  PageRenderSlice,
  ProseSegment,
  mergeParagraphSegmentsOnPage,
  paginateMeasuredUnits,
  splitProseIntoSegments,
} from '../../utils/a4Pagination';
import { bindPolishOrphans, formatPolishReactNode } from '../../utils/polishTypography';

export type PaginatedFlowItem =
  | {
      kind: 'block';
      key: string;
      keepWithNext?: boolean;
      className?: string;
      render: () => React.ReactNode;
    }
  | {
      kind: 'prose';
      key: string;
      number?: string;
      title?: string;
      text: string;
      emptyFallback?: React.ReactNode;
      wrapperClassName?: string;
      textClassName?: string;
      indent?: boolean;
    }
  | {
      kind: 'table';
      key: string;
      wrapperClassName?: string;
      tableClassName: string;
      thead: React.ReactNode;
      rows: Array<{ key: string; renderRow: () => React.ReactNode }>;
      tfoot?: React.ReactNode;
    };

interface PaginatedA4DocumentProps {
  docId: string;
  isLast?: boolean;
  pageClassName?: string;
  items: PaginatedFlowItem[];
  onPageCountChange?: (docId: string, count: number) => void;
}

interface PaginationSnapshot {
  pages: PageRenderSlice[][];
  colWidthsByTableKey: Record<string, string[]>;
  measured: boolean;
}

const A4_HEIGHT_MM = 297;
const PAGE_TOP_PADDING_MM = 14;
const PAGE_BOTTOM_PADDING_MM = 11;
const PAGE_SAFETY_SLACK_PX = 4;

function measureOuterHeightPx(el: HTMLElement): number {
  const rect = el.getBoundingClientRect();
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    const mt = Number.parseFloat(style.marginTop) || 0;
    const mb = Number.parseFloat(style.marginBottom) || 0;
    return rect.height + mt + mb;
  }
  return rect.height;
}

function buildUnmeasuredSinglePage(items: PaginatedFlowItem[]): PageRenderSlice[][] {
  const slices: PageRenderSlice[] = [];
  for (const item of items) {
    if (item.kind === 'block') {
      slices.push({ kind: 'block', key: item.key });
      continue;
    }
    if (item.kind === 'prose') {
      if (!item.text.trim() && item.emptyFallback) {
        slices.push({ kind: 'block', key: `${item.key}-empty-atomic` });
        continue;
      }
      if (item.title || item.number) {
        slices.push({ kind: 'block', key: `${item.key}-heading` });
      }
      const segs = splitProseIntoSegments(item.text.trim());
      if (segs.length > 0) {
        slices.push({
          kind: 'prose_group',
          key: `${item.key}-all`,
          proseKey: item.key,
          segments: segs.map((s) => ({
            paragraphIndex: s.paragraphIndex,
            text: s.text,
            isSpacer: s.isSpacer,
          })),
        });
      }
      continue;
    }
    slices.push({
      kind: 'table_slice',
      key: `${item.key}-all`,
      tableKey: item.key,
      rowIndices: item.rows.map((_, idx) => idx),
      includeHeader: true,
      includeFooter: Boolean(item.tfoot),
    });
  }
  return [slices];
}

export const PaginatedA4Document: React.FC<PaginatedA4DocumentProps> = ({
  docId,
  isLast = true,
  pageClassName = '',
  items,
  onPageCountChange,
}) => {
  const measureRootRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const footerRulerRef = useRef<HTMLElement | null>(null);

  const [fontRevision, setFontRevision] = useState(0);
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [snapshot, setSnapshot] = useState<PaginationSnapshot>(() => ({
    pages: buildUnmeasuredSinglePage(items),
    colWidthsByTableKey: {},
    measured: false,
  }));

  const preparedProseMap = useMemo(() => {
    const map = new Map<
      string,
      {
        item: Extract<PaginatedFlowItem, { kind: 'prose' }>;
        segments: ProseSegment[];
      }
    >();
    for (const item of items) {
      if (item.kind === 'prose') {
        const formattedText = bindPolishOrphans(item.text.trim());
        map.set(item.key, {
          item,
          segments: formattedText ? splitProseIntoSegments(formattedText) : [],
        });
      }
    }
    return map;
  }, [items]);

  const itemMap = useMemo(() => {
    const map = new Map<string, PaginatedFlowItem>();
    for (const item of items) {
      map.set(item.key, item);
    }
    return map;
  }, [items]);

  useLayoutEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && document.fonts && 'ready' in document.fonts) {
      void document.fonts.ready.then(() => {
        if (active) {
          setFontRevision((prev) => prev + 1);
        }
      });
    }
    return () => {
      active = false;
    };
  }, []);

  // Trigger measurement pass on client mount or whenever items/prose/fonts change.
  useLayoutEffect(() => {
    setIsMeasuring(true);
  }, [items, preparedProseMap, fontRevision]);

  // Execute DOM measurement only while the offscreen measurement host is mounted,
  // then immediately unmount it so SSR/tests/PDF cloning see clean A4 pages only.
  useLayoutEffect(() => {
    if (!isMeasuring) return;

    const measureRoot = measureRootRef.current;
    const rulerEl = rulerRef.current;
    if (!measureRoot || !rulerEl) {
      setIsMeasuring(false);
      return;
    }

    const rulerRect = rulerEl.getBoundingClientRect();
    const pxPerMm = rulerRect.height / 100;
    if (!Number.isFinite(pxPerMm) || pxPerMm <= 0.5) {
      setSnapshot({
        pages: buildUnmeasuredSinglePage(items),
        colWidthsByTableKey: {},
        measured: false,
      });
      setIsMeasuring(false);
      return;
    }

    const footerHeightPx =
      footerRulerRef.current?.getBoundingClientRect().height || 8 * pxPerMm;
    const availableHeightPx = Math.max(
      120,
      Math.floor(
        (A4_HEIGHT_MM - PAGE_TOP_PADDING_MM - PAGE_BOTTOM_PADDING_MM) * pxPerMm -
          footerHeightPx -
          PAGE_SAFETY_SLACK_PX
      )
    );

    const measuredElByKey = new Map<string, HTMLElement>();
    measureRoot.querySelectorAll<HTMLElement>('[data-measure-key]').forEach((el) => {
      const key = el.getAttribute('data-measure-key');
      if (key) measuredElByKey.set(key, el);
    });

    const units: MeasuredPaginationUnit[] = [];
    const nextColWidths: Record<string, string[]> = {};
    let totalMeasuredHeight = 0;

    for (const item of items) {
      if (item.kind === 'block') {
        const el = measuredElByKey.get(item.key);
        const h = el ? measureOuterHeightPx(el) : 0;
        totalMeasuredHeight += h;
        units.push({
          kind: 'block',
          key: item.key,
          height: h,
          keepWithNext: item.keepWithNext,
        });
        continue;
      }

      if (item.kind === 'prose') {
        if (!item.text.trim() && item.emptyFallback) {
          const el = measuredElByKey.get(`${item.key}-empty-atomic`);
          const h = el ? measureOuterHeightPx(el) : 0;
          totalMeasuredHeight += h;
          units.push({
            kind: 'block',
            key: `${item.key}-empty-atomic`,
            height: h,
          });
          continue;
        }

        if (item.title || item.number) {
          const headEl = measuredElByKey.get(`${item.key}-heading`);
          const headH = headEl ? measureOuterHeightPx(headEl) : 0;
          totalMeasuredHeight += headH;
          units.push({
            kind: 'block',
            key: `${item.key}-heading`,
            height: headH,
            keepWithNext: true,
          });
        }

        const proseEntry = preparedProseMap.get(item.key);
        const segs = proseEntry?.segments ?? [];
        segs.forEach((seg, segIdx) => {
          const segKey = `${item.key}-seg-${segIdx}`;
          const segEl = measuredElByKey.get(segKey);
          const segH = segEl ? measureOuterHeightPx(segEl) : 0;
          totalMeasuredHeight += segH;
          units.push({
            kind: 'prose_segment',
            key: segKey,
            proseKey: item.key,
            paragraphIndex: seg.paragraphIndex,
            height: segH,
            text: seg.text,
            isSpacer: seg.isSpacer,
          });
        });
        continue;
      }

      // Table item
      const tableWrapperEl = measuredElByKey.get(item.key);
      const tableEl = tableWrapperEl?.querySelector<HTMLTableElement>('table');
      const theadEl = tableEl?.querySelector<HTMLElement>('thead');
      const tfootEl = tableEl?.querySelector<HTMLElement>('tfoot');
      const rowEls = tableEl
        ? Array.from(tableEl.querySelectorAll<HTMLTableRowElement>(':scope > tbody > tr'))
        : [];

      const headerHeight = theadEl ? theadEl.getBoundingClientRect().height : 0;
      const footerHeight = tfootEl ? tfootEl.getBoundingClientRect().height : 0;
      const rowHeights = rowEls.map((r) => r.getBoundingClientRect().height);
      const wrapperMarginBottom = tableWrapperEl
        ? Number.parseFloat(window.getComputedStyle(tableWrapperEl).marginBottom) || 0
        : 0;

      if (tableEl) {
        const tableWidth = tableEl.getBoundingClientRect().width;
        const headerCells = theadEl
          ? Array.from(theadEl.querySelectorAll<HTMLElement>('th, td'))
          : [];
        if (tableWidth > 0 && headerCells.length > 0) {
          nextColWidths[item.key] = headerCells.map((cell) => {
            const pct = (cell.getBoundingClientRect().width / tableWidth) * 100;
            return `${pct.toFixed(2)}%`;
          });
        }
      }

      totalMeasuredHeight +=
        headerHeight +
        footerHeight +
        wrapperMarginBottom +
        rowHeights.reduce((sum, h) => sum + h, 0);

      units.push({
        kind: 'table',
        key: item.key,
        tableHeightMargin: wrapperMarginBottom + 2, // 2px border slack
        headerHeight,
        rowHeights,
        footerHeight,
      });
    }

    if (totalMeasuredHeight <= 0) {
      setSnapshot({
        pages: buildUnmeasuredSinglePage(items),
        colWidthsByTableKey: {},
        measured: false,
      });
      setIsMeasuring(false);
      return;
    }

    const nextPages = paginateMeasuredUnits(units, availableHeightPx);
    setSnapshot({
      pages: nextPages.length > 0 ? nextPages : buildUnmeasuredSinglePage(items),
      colWidthsByTableKey: nextColWidths,
      measured: true,
    });
    setIsMeasuring(false);
  }, [isMeasuring, items, preparedProseMap]);

  const totalPages = snapshot.pages.length;

  useLayoutEffect(() => {
    if (!isMeasuring) {
      onPageCountChange?.(docId, totalPages);
    }
  }, [docId, totalPages, isMeasuring, onPageCountChange]);

  const renderSectionHeading = (item: Extract<PaginatedFlowItem, { kind: 'prose' }>) => (
    <div className="border-b border-slate-300 pb-1 mb-1.5 flex items-baseline gap-1.5 min-w-0">
      {item.number && (
        <span className="font-mono-tabular text-[11px] font-semibold text-slate-700 shrink-0">
          {item.number}
        </span>
      )}
      {item.title && (
        <h4 className="text-[11.5px] font-bold uppercase tracking-wide text-slate-900 min-w-0 [overflow-wrap:anywhere]">
          {bindPolishOrphans(item.title)}
        </h4>
      )}
    </div>
  );

  const renderSlice = (slice: PageRenderSlice, isLastSliceOnPage: boolean) => {
    if (slice.kind === 'block') {
      if (slice.key.endsWith('-empty-atomic')) {
        const proseKey = slice.key.slice(0, -'-empty-atomic'.length);
        const item = itemMap.get(proseKey);
        if (item?.kind === 'prose') {
          return (
            <div key={slice.key} className={`${item.wrapperClassName ?? 'mb-3.5'} min-w-0 max-w-full`}>
              {(item.title || item.number) && renderSectionHeading(item)}
              <div
                className={`${
                  item.textClassName ?? 'text-[11.5px] leading-[1.5] text-slate-900'
                } min-w-0 max-w-full [overflow-wrap:anywhere]`}
              >
                {formatPolishReactNode(item.emptyFallback)}
              </div>
            </div>
          );
        }
      }

      if (slice.key.endsWith('-heading')) {
        const proseKey = slice.key.slice(0, -'-heading'.length);
        const item = itemMap.get(proseKey);
        if (item?.kind === 'prose') {
          return (
            <div key={slice.key} className="w-full min-w-0 max-w-full">
              {renderSectionHeading(item)}
            </div>
          );
        }
      }

      const item = itemMap.get(slice.key);
      if (!item || item.kind !== 'block') return null;
      return (
        <div key={slice.key} className={`${item.className ?? ''} min-w-0 max-w-full`}>
          {formatPolishReactNode(item.render())}
        </div>
      );
    }

    if (slice.kind === 'prose_group') {
      const item = itemMap.get(slice.proseKey);
      if (!item || item.kind !== 'prose') return null;
      const mergedParagraphs = mergeParagraphSegmentsOnPage(slice.segments);
      const isLastProseOnDoc =
        isLastSliceOnPage ||
        slice.segments.length === preparedProseMap.get(slice.proseKey)?.segments.length;
      return (
        <div
          key={slice.key}
          className={`${item.wrapperClassName ?? (isLastProseOnDoc ? 'mb-3.5' : 'mb-1.5')} ${
            item.textClassName ?? 'text-[11.5px] leading-[1.5] text-slate-900'
          } min-w-0 max-w-full [overflow-wrap:anywhere]`}
        >
          {mergedParagraphs.map((p) =>
            p.isSpacer ? (
              <div key={p.key} className="h-[0.65em]" aria-hidden="true" />
            ) : (
              <p
                key={p.key}
                className={`${item.indent ? 'indent-7' : ''} [overflow-wrap:anywhere]`}
              >
                {bindPolishOrphans(p.text)}
              </p>
            )
          )}
        </div>
      );
    }

    // table_slice
    const item = itemMap.get(slice.tableKey);
    if (!item || item.kind !== 'table') return null;
    const colWidths = snapshot.colWidthsByTableKey[slice.tableKey];

    return (
      <div key={slice.key} className={`${item.wrapperClassName ?? 'mb-4'} min-w-0 max-w-full`}>
        <table className={`${item.tableClassName} w-full max-w-full`}>
          {colWidths && colWidths.length > 0 && (
            <colgroup>
              {colWidths.map((w, idx) => (
                <col key={idx} style={{ width: w }} />
              ))}
            </colgroup>
          )}
          {slice.includeHeader && formatPolishReactNode(item.thead)}
          {slice.rowIndices.length > 0 && (
            <tbody>
              {slice.rowIndices.map((rowIdx) => {
                const row = item.rows[rowIdx];
                return row ? (
                  <React.Fragment key={row.key}>
                    {formatPolishReactNode(row.renderRow())}
                  </React.Fragment>
                ) : null;
              })}
            </tbody>
          )}
          {slice.includeFooter && formatPolishReactNode(item.tfoot)}
        </table>
      </div>
    );
  };

  return (
    <div
      className={`a4-document ${isLast ? 'a4-document-last mb-0' : 'mb-8 print:mb-0'}`}
      data-doc-id={docId}
      data-page-count={totalPages}
    >
      {/* Offscreen DOM measurement host (mounted transiently during synchronous client measurement) */}
      {isMeasuring && (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed left-[-120000px] top-0 opacity-0 -z-10"
          style={{ width: '210mm' }}
        >
          <div
            ref={rulerRef}
            style={{ width: '100mm', height: '100mm', position: 'absolute', visibility: 'hidden' }}
          />
          <div className={`a4-sheet a4-page ${pageClassName}`}>
            <div ref={measureRootRef} className="a4-page-body flex flex-col min-w-0 max-w-full">
              {items.map((item) => {
                if (item.kind === 'block') {
                  return (
                    <div
                      key={item.key}
                      data-measure-key={item.key}
                      className={`${item.className ?? ''} min-w-0 max-w-full`}
                    >
                      {formatPolishReactNode(item.render())}
                    </div>
                  );
                }
                if (item.kind === 'prose') {
                  if (!item.text.trim() && item.emptyFallback) {
                    return (
                      <div
                        key={`${item.key}-empty-atomic`}
                        data-measure-key={`${item.key}-empty-atomic`}
                        className={`${item.wrapperClassName ?? 'mb-3.5'} min-w-0 max-w-full`}
                      >
                        {(item.title || item.number) && renderSectionHeading(item)}
                        <div
                          className={`${
                            item.textClassName ?? 'text-[11.5px] leading-[1.5] text-slate-900'
                          } min-w-0 max-w-full [overflow-wrap:anywhere]`}
                        >
                          {formatPolishReactNode(item.emptyFallback)}
                        </div>
                      </div>
                    );
                  }

                  const segs = preparedProseMap.get(item.key)?.segments ?? [];
                  return (
                    <React.Fragment key={item.key}>
                      {(item.title || item.number) && (
                        <div data-measure-key={`${item.key}-heading`} className="min-w-0 max-w-full">
                          {renderSectionHeading(item)}
                        </div>
                      )}
                      {segs.map((seg, segIdx) => {
                        const isLastSeg = segIdx === segs.length - 1;
                        const marginCls = isLastSeg
                          ? item.wrapperClassName ?? 'mb-3.5'
                          : 'mb-0';
                        return (
                          <div
                            key={`${item.key}-seg-${segIdx}`}
                            data-measure-key={`${item.key}-seg-${segIdx}`}
                            className={`${marginCls} ${
                              item.textClassName ?? 'text-[11.5px] leading-[1.5] text-slate-900'
                            } min-w-0 max-w-full [overflow-wrap:anywhere]`}
                          >
                            {seg.isSpacer ? (
                              <div className="h-[0.65em]" />
                            ) : (
                              <p className={`${item.indent ? 'indent-7' : ''} [overflow-wrap:anywhere]`}>
                                {bindPolishOrphans(seg.text)}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </React.Fragment>
                  );
                }

                return (
                  <div
                    key={item.key}
                    data-measure-key={item.key}
                    className={`${item.wrapperClassName ?? 'mb-4'} min-w-0 max-w-full`}
                  >
                    <table className={`${item.tableClassName} w-full max-w-full`}>
                      {formatPolishReactNode(item.thead)}
                      <tbody>
                        {item.rows.map((r) => (
                          <React.Fragment key={r.key}>
                            {formatPolishReactNode(r.renderRow())}
                          </React.Fragment>
                        ))}
                      </tbody>
                      {formatPolishReactNode(item.tfoot)}
                    </table>
                  </div>
                );
              })}
            </div>
            <footer ref={footerRulerRef} className="a4-page-footer mt-auto">
              {bindPolishOrphans('str. 1 z 1')}
            </footer>
          </div>
        </div>
      )}

      {/* Rendered discrete A4 pages */}
      {snapshot.pages.map((pageSlices, pageIndex) => (
        <article
          key={`${docId}-page-${pageIndex + 1}`}
          data-page-number={pageIndex + 1}
          data-total-pages={totalPages}
          className={`a4-sheet a4-page ${
            snapshot.measured ? 'a4-page--measured' : 'a4-page--auto'
          } ${pageClassName}`}
        >
          <div className="a4-page-body flex flex-col flex-1 min-h-0 min-w-0 max-w-full">
            {pageSlices.map((slice, sliceIdx) =>
              renderSlice(slice, sliceIdx === pageSlices.length - 1)
            )}
          </div>
          <footer className="a4-page-footer mt-auto shrink-0">
            {bindPolishOrphans(`str. ${pageIndex + 1} z ${totalPages}`)}
          </footer>
        </article>
      ))}
    </div>
  );
};
