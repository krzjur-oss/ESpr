import { describe, expect, it } from 'vitest';
import {
  MeasuredPaginationUnit,
  mergeParagraphSegmentsOnPage,
  paginateMeasuredUnits,
  splitProseIntoSegments,
} from '../a4Pagination';

describe('A4 physical pagination utilities', () => {
  it('dzieli długie akapity na segmenty na granicach zdań i scala fragmenty z tej samej strony', () => {
    const sentence1 =
      'Pierwsze rozbudowane zdanie podsumowania dydaktycznego obejmuje analizę wyników nauczania oraz wnioski z realizacji podstawy programowej.';
    const sentence2 =
      'Drugie obszerne zdanie opisuje indywidualizację wymagań, współpracę z rodzicami oraz konsultacje przedmiotowe realizowane w pierwszym semestrze.';
    const sentence3 =
      'Trzecie długie zdanie zawiera szczegółowe rekomendacje metodyczne i zadania wychowawcze na kolejne półrocze roku szkolnego.';

    const longParagraph = `${sentence1} ${sentence2} ${sentence3}`;
    const rawText = `${longParagraph}\n\nKrótki końcowy wniosek.`;

    const segments = splitProseIntoSegments(rawText);
    const para0Segments = segments.filter((s) => s.paragraphIndex === 0 && !s.isSpacer);
    expect(para0Segments.length).toBeGreaterThan(1);
    expect(segments.some((s) => s.isSpacer)).toBe(true);

    // Same-page merge restores original full paragraph without losing spaces
    const mergedAll = mergeParagraphSegmentsOnPage(segments);
    expect(mergedAll[0]?.text).toBe(longParagraph);
    expect(mergedAll[1]?.isSpacer).toBe(true);
    expect(mergedAll[2]?.text).toBe('Krótki końcowy wniosek.');
  });

  it('przenosi nagłówek z flagą keepWithNext na następną stronę, gdy nie mieści się z kolejnym blokiem', () => {
    const units: MeasuredPaginationUnit[] = [
      { kind: 'block', key: 'intro', height: 850 },
      { kind: 'block', key: 'heading', height: 40, keepWithNext: true },
      { kind: 'block', key: 'body', height: 150 },
    ];

    const pages = paginateMeasuredUnits(units, 960);
    expect(pages).toHaveLength(2);
    expect(pages[0]?.map((s) => s.key)).toEqual(['intro']);
    expect(pages[1]?.map((s) => s.key)).toEqual(['heading', 'body']);
  });

  it('dzieli tabelę między wierszami i powtarza nagłówek thead na kolejnych stronach A4', () => {
    const units: MeasuredPaginationUnit[] = [
      { kind: 'block', key: 'header', height: 120 },
      {
        kind: 'table',
        key: 'subjects',
        tableHeightMargin: 16,
        headerHeight: 32,
        rowHeights: [160, 160, 160, 160, 160],
        footerHeight: 28,
      },
    ];

    // Page height = 500px: Page 1 holds header (120) + thead (32) + rows 0,1 (320) = 472px.
    // Page 2 holds thead (32) + rows 2,3 (320) = 352px.
    // Page 3 holds thead (32) + row 4 (160) + tfoot (28) + margin (16) = 236px.
    const pages = paginateMeasuredUnits(units, 500);
    expect(pages).toHaveLength(3);

    const p1Table = pages[0]?.find((s) => s.kind === 'table_slice');
    const p2Table = pages[1]?.find((s) => s.kind === 'table_slice');
    const p3Table = pages[2]?.find((s) => s.kind === 'table_slice');

    expect(p1Table).toMatchObject({
      kind: 'table_slice',
      rowIndices: [0, 1],
      includeHeader: true,
      includeFooter: false,
    });
    expect(p2Table).toMatchObject({
      kind: 'table_slice',
      rowIndices: [2, 3],
      includeHeader: true,
      includeFooter: false,
    });
    expect(p3Table).toMatchObject({
      kind: 'table_slice',
      rowIndices: [4],
      includeHeader: true,
      includeFooter: true,
    });
  });

  it('dzieli wielokrotne segmenty tekstu ciągłego na kolejne strony i pomija pusty odstęp na górze nowej strony', () => {
    const units: MeasuredPaginationUnit[] = [
      {
        kind: 'prose_segment',
        key: 's0',
        proseKey: 'wnioski',
        paragraphIndex: 0,
        height: 200,
        text: 'Pierwsza część tekstu.',
        isSpacer: false,
      },
      {
        kind: 'prose_segment',
        key: 's1',
        proseKey: 'wnioski',
        paragraphIndex: 1,
        height: 20,
        text: '',
        isSpacer: true,
      },
      {
        kind: 'prose_segment',
        key: 's2',
        proseKey: 'wnioski',
        paragraphIndex: 2,
        height: 200,
        text: 'Druga część tekstu po przerwie.',
        isSpacer: false,
      },
    ];

    const pages = paginateMeasuredUnits(units, 210);
    expect(pages).toHaveLength(2);
    expect(pages[0]?.[0]).toMatchObject({
      kind: 'prose_group',
      segments: [{ paragraphIndex: 0, text: 'Pierwsza część tekstu.', isSpacer: false }],
    });
    expect(pages[1]?.[0]).toMatchObject({
      kind: 'prose_group',
      segments: [{ paragraphIndex: 2, text: 'Druga część tekstu po przerwie.', isSpacer: false }],
    });
  });
});
