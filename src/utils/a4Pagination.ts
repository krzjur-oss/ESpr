export interface ProseSegment {
  paragraphIndex: number;
  segmentIndex: number;
  text: string;
  isSpacer: boolean;
}

export type MeasuredPaginationUnit =
  | {
      kind: 'block';
      key: string;
      height: number;
      keepWithNext?: boolean;
    }
  | {
      kind: 'prose_segment';
      key: string;
      proseKey: string;
      paragraphIndex: number;
      height: number;
      text: string;
      isSpacer: boolean;
    }
  | {
      kind: 'table';
      key: string;
      tableHeightMargin: number;
      headerHeight: number;
      rowHeights: number[];
      footerHeight: number;
    };

export type PageRenderSlice =
  | {
      kind: 'block';
      key: string;
    }
  | {
      kind: 'prose_group';
      key: string;
      proseKey: string;
      segments: Array<{ paragraphIndex: number; text: string; isSpacer: boolean }>;
    }
  | {
      kind: 'table_slice';
      key: string;
      tableKey: string;
      rowIndices: number[];
      includeHeader: boolean;
      includeFooter: boolean;
    };

const MAX_CONTINUOUS_PARAGRAPH_CHARS = 340;
const TARGET_SEGMENT_CHARS = 260;

/**
 * Splits multi-line text into paragraphs, further subdividing unusually long
 * single paragraphs at sentence or word boundaries so no single text block can
 * overflow an A4 page vertically.
 */
export function splitProseIntoSegments(rawText: string): ProseSegment[] {
  const normalized = rawText.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const segments: ProseSegment[] = [];

  lines.forEach((line, paragraphIndex) => {
    const trimmedRight = line.replace(/\s+$/, '');
    if (trimmedRight.trim().length === 0) {
      segments.push({
        paragraphIndex,
        segmentIndex: 0,
        text: '',
        isSpacer: true,
      });
      return;
    }

    if (trimmedRight.length <= MAX_CONTINUOUS_PARAGRAPH_CHARS) {
      segments.push({
        paragraphIndex,
        segmentIndex: 0,
        text: trimmedRight,
        isSpacer: false,
      });
      return;
    }

    let remaining = trimmedRight;
    let segIdx = 0;
    while (remaining.length > MAX_CONTINUOUS_PARAGRAPH_CHARS) {
      const windowSlice = remaining.slice(0, TARGET_SEGMENT_CHARS + 60);
      // Prefer sentence boundary ('. ', '! ', '? ', '; ') before falling back to space
      let splitAt = -1;
      for (const sep of ['. ', '! ', '? ', '; ']) {
        const candidate = windowSlice.lastIndexOf(sep);
        if (candidate >= Math.floor(TARGET_SEGMENT_CHARS * 0.45)) {
          splitAt = Math.max(splitAt, candidate + 1);
        }
      }
      if (splitAt === -1) {
        const spaceIdx = windowSlice.lastIndexOf(' ', TARGET_SEGMENT_CHARS + 20);
        if (spaceIdx >= Math.floor(TARGET_SEGMENT_CHARS * 0.4)) {
          splitAt = spaceIdx;
        }
      }
      if (splitAt === -1) {
        splitAt = TARGET_SEGMENT_CHARS;
      }

      const chunk = remaining.slice(0, splitAt).trim();
      if (chunk.length > 0) {
        segments.push({
          paragraphIndex,
          segmentIndex: segIdx,
          text: chunk,
          isSpacer: false,
        });
        segIdx += 1;
      }
      remaining = remaining.slice(splitAt).trimStart();
    }

    if (remaining.trim().length > 0) {
      segments.push({
        paragraphIndex,
        segmentIndex: segIdx,
        text: remaining.trim(),
        isSpacer: false,
      });
    }
  });

  return segments;
}

/**
 * Merges consecutive text segments that originated from the same unbroken
 * paragraph onto a single rendered paragraph when they land on the same A4 page.
 */
export function mergeParagraphSegmentsOnPage(
  segments: Array<{ paragraphIndex: number; text: string; isSpacer: boolean }>
): Array<{ key: string; text: string; isSpacer: boolean }> {
  const merged: Array<{ paragraphIndex: number; key: string; text: string; isSpacer: boolean }> = [];

  for (const seg of segments) {
    if (seg.isSpacer) {
      merged.push({
        paragraphIndex: seg.paragraphIndex,
        key: `sp-${seg.paragraphIndex}-${merged.length}`,
        text: '',
        isSpacer: true,
      });
      continue;
    }

    const prev = merged[merged.length - 1];
    if (prev && !prev.isSpacer && prev.paragraphIndex === seg.paragraphIndex) {
      prev.text = `${prev.text} ${seg.text}`;
    } else {
      merged.push({
        paragraphIndex: seg.paragraphIndex,
        key: `p-${seg.paragraphIndex}-${merged.length}`,
        text: seg.text,
        isSpacer: false,
      });
    }
  }

  return merged.map(({ key, text, isSpacer }) => ({ key, text, isSpacer }));
}

function getMinimumRequiredHeightWithFollowers(
  units: MeasuredPaginationUnit[],
  startIndex: number
): number {
  let total = 0;
  let idx = startIndex;
  // Guard against degenerate chains of keepWithNext
  let guard = 0;

  while (idx < units.length && guard < 4) {
    const unit = units[idx];
    if (!unit) break;

    if (unit.kind === 'block') {
      total += unit.height;
      if (!unit.keepWithNext) {
        return total;
      }
      idx += 1;
      guard += 1;
      continue;
    }

    if (unit.kind === 'prose_segment') {
      total += unit.height;
      return total;
    }

    // Table requires at least its header + first row (or footer if 0 rows)
    const firstRow = unit.rowHeights[0] ?? unit.footerHeight;
    total += unit.headerHeight + firstRow + (unit.rowHeights.length <= 1 ? unit.footerHeight : 0);
    return total;
  }

  return total;
}

/**
 * Assigns measured blocks, prose segments, and splittable tables onto discrete
 * A4 pages of `maxContentHeightPx` without stranding orphan headings or cutting
 * table rows mid-line.
 */
export function paginateMeasuredUnits(
  units: MeasuredPaginationUnit[],
  maxContentHeightPx: number
): PageRenderSlice[][] {
  if (units.length === 0 || maxContentHeightPx <= 0) {
    return [[]];
  }

  const pages: PageRenderSlice[][] = [[]];
  let currentUsedHeight = 0;

  const currentPage = () => pages[pages.length - 1]!;
  const startNewPage = () => {
    if (currentPage().length > 0) {
      pages.push([]);
      currentUsedHeight = 0;
    }
  };

  const pushProseSegmentToCurrentPage = (
    unit: Extract<MeasuredPaginationUnit, { kind: 'prose_segment' }>
  ) => {
    const page = currentPage();
    const lastSlice = page[page.length - 1];
    if (lastSlice && lastSlice.kind === 'prose_group' && lastSlice.proseKey === unit.proseKey) {
      lastSlice.segments.push({
        paragraphIndex: unit.paragraphIndex,
        text: unit.text,
        isSpacer: unit.isSpacer,
      });
    } else {
      page.push({
        kind: 'prose_group',
        key: `${unit.proseKey}-p${pages.length}-${page.length}`,
        proseKey: unit.proseKey,
        segments: [
          {
            paragraphIndex: unit.paragraphIndex,
            text: unit.text,
            isSpacer: unit.isSpacer,
          },
        ],
      });
    }
    currentUsedHeight += unit.height;
  };

  for (let i = 0; i < units.length; i += 1) {
    const unit = units[i];
    if (!unit) continue;

    if (unit.kind === 'block') {
      const requiredWithNext = unit.keepWithNext
        ? getMinimumRequiredHeightWithFollowers(units, i)
        : unit.height;

      if (
        currentPage().length > 0 &&
        currentUsedHeight + Math.min(requiredWithNext, maxContentHeightPx) > maxContentHeightPx
      ) {
        startNewPage();
      }

      currentPage().push({
        kind: 'block',
        key: unit.key,
      });
      currentUsedHeight += unit.height;
      continue;
    }

    if (unit.kind === 'prose_segment') {
      // Do not render leading spacer at the very top of a new page
      if (unit.isSpacer && currentPage().length === 0) {
        continue;
      }

      if (currentPage().length > 0 && currentUsedHeight + unit.height > maxContentHeightPx) {
        startNewPage();
        if (unit.isSpacer) {
          continue;
        }
      }

      pushProseSegmentToCurrentPage(unit);
      continue;
    }

    // Splittable table with repeated <thead>
    const totalRows = unit.rowHeights.length;
    if (totalRows === 0) {
      const totalH = unit.headerHeight + unit.footerHeight + unit.tableHeightMargin;
      if (currentPage().length > 0 && currentUsedHeight + totalH > maxContentHeightPx) {
        startNewPage();
      }
      currentPage().push({
        kind: 'table_slice',
        key: `${unit.key}-slice-${pages.length}`,
        tableKey: unit.key,
        rowIndices: [],
        includeHeader: true,
        includeFooter: unit.footerHeight > 0,
      });
      currentUsedHeight += totalH;
      continue;
    }

    let rowCursor = 0;
    while (rowCursor < totalRows) {
      const firstRowH = unit.rowHeights[rowCursor] ?? 0;
      const minTableStartH = unit.headerHeight + firstRowH + (rowCursor === totalRows - 1 ? unit.footerHeight : 0);

      if (currentPage().length > 0 && currentUsedHeight + minTableStartH > maxContentHeightPx) {
        startNewPage();
      }

      currentUsedHeight += unit.headerHeight;
      const sliceIndices: number[] = [];

      while (rowCursor < totalRows) {
        const rowH = unit.rowHeights[rowCursor] ?? 0;
        const isLastRow = rowCursor === totalRows - 1;
        const extraEndH = isLastRow ? unit.footerHeight + unit.tableHeightMargin : 0;

        if (sliceIndices.length === 0) {
          sliceIndices.push(rowCursor);
          currentUsedHeight += rowH;
          rowCursor += 1;
          if (isLastRow) {
            currentUsedHeight += unit.tableHeightMargin;
          }
          continue;
        }

        if (currentUsedHeight + rowH + extraEndH <= maxContentHeightPx) {
          sliceIndices.push(rowCursor);
          currentUsedHeight += rowH;
          rowCursor += 1;
          if (isLastRow) {
            currentUsedHeight += unit.tableHeightMargin;
          }
        } else {
          break;
        }
      }

      const reachedEnd = rowCursor >= totalRows;
      let includeFooter = false;
      if (reachedEnd && unit.footerHeight > 0) {
        if (currentUsedHeight + unit.footerHeight <= maxContentHeightPx || currentPage().length === 0) {
          includeFooter = true;
          currentUsedHeight += unit.footerHeight;
        }
      }

      currentPage().push({
        kind: 'table_slice',
        key: `${unit.key}-slice-${pages.length}-${sliceIndices[0] ?? 0}`,
        tableKey: unit.key,
        rowIndices: sliceIndices,
        includeHeader: true,
        includeFooter,
      });

      if (reachedEnd && unit.footerHeight > 0 && !includeFooter) {
        startNewPage();
        currentPage().push({
          kind: 'table_slice',
          key: `${unit.key}-footer-${pages.length}`,
          tableKey: unit.key,
          rowIndices: [],
          includeHeader: false,
          includeFooter: true,
        });
        currentUsedHeight += unit.footerHeight + unit.tableHeightMargin;
      }

      if (!reachedEnd) {
        startNewPage();
      }
    }
  }

  return pages.filter((p) => p.length > 0);
}
