import { triggerBlobDownload } from './download';

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const CONTINUATION_VERTICAL_MARGIN_MM = 10;
const SINGLE_PAGE_ROUNDING_TOLERANCE_PX = 8;

export type PdfExportPhase = 'preparing' | 'rendering' | 'finalizing';

export interface PdfExportProgress {
  phase: PdfExportPhase;
  currentDocument: number;
  totalDocuments: number;
  pagesGenerated: number;
  percent: number;
}

export interface ExportElementsToPdfOptions {
  onProgress?: (progress: PdfExportProgress) => void;
  signal?: AbortSignal;
}

export const MAX_PDF_SHEETS_PER_RUN = 40;
const PDF_JPEG_QUALITY = 0.92;
const MAX_CANVAS_DIMENSION_PX = 16_384;
const MAX_CANVAS_AREA_PX = 16_000_000;

export interface SkippedPdfSheet {
  index: number;
  title: string;
}

export type PdfExportResult =
  | {
      ok: true;
      filename: string;
      pageCount: number;
      skipped?: SkippedPdfSheet[];
    }
  | {
      ok: false;
      error: string;
      cancelled?: boolean;
      skipped?: SkippedPdfSheet[];
    };

/**
 * Normalizes a document title into a safe `.pdf` filename, preserving readable
 * characters while replacing slashes (e.g. "2026/2027") and illegal path symbols.
 */
export function sanitizePdfFilename(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/[/\\]+/g, '-')
    .replace(/[<>:"|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s-]+|[.\s-]+$/g, '');

  if (!cleaned) {
    return 'sprawozdanie-szkolne.pdf';
  }

  if (/\.pdf$/i.test(cleaned)) {
    const stem = cleaned.slice(0, -4).trim();
    return stem ? `${stem}.pdf` : 'sprawozdanie-szkolne.pdf';
  }

  return `${cleaned}.pdf`;
}

/**
 * Scans upward from an ideal vertical break point for a mostly-white horizontal
 * band so text lines and table rows are not sliced mid-character across A4 pages.
 */
export function findSafeSliceHeightPx(
  canvas: HTMLCanvasElement,
  startY: number,
  idealSliceHeightPx: number
): number {
  const remaining = canvas.height - startY;
  if (remaining <= idealSliceHeightPx) {
    return remaining;
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width <= 0) {
    return idealSliceHeightPx;
  }

  const minSliceHeight = Math.max(120, Math.floor(idealSliceHeightPx * 0.65));
  const searchStartY = startY + idealSliceHeightPx;
  const searchTopY = startY + minSliceHeight;
  const bandHeight = Math.max(1, searchStartY - searchTopY);

  try {
    const imageData = ctx.getImageData(0, searchTopY, canvas.width, bandHeight);
    const data = imageData.data;
    const width = canvas.width;
    const stepX = Math.max(2, Math.floor(width / 160));

    for (let rowOffset = bandHeight - 1; rowOffset >= 0; rowOffset -= 1) {
      const rowBase = rowOffset * width * 4;
      let isWhiteRow = true;

      for (let x = 0; x < width; x += stepX) {
        const idx = rowBase + x * 4;
        const r = data[idx] ?? 255;
        const g = data[idx + 1] ?? 255;
        const b = data[idx + 2] ?? 255;
        const a = data[idx + 3] ?? 255;

        if (a > 12 && (r < 245 || g < 245 || b < 245)) {
          isWhiteRow = false;
          break;
        }
      }

      if (isWhiteRow) {
        const candidateHeight = searchTopY + rowOffset - startY;
        if (candidateHeight >= minSliceHeight) {
          return candidateHeight;
        }
      }
    }
  } catch {
    // Fallback cleanly to exact proportional height if pixel read fails
  }

  return idealSliceHeightPx;
}

function yieldForUiPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      globalThis.setTimeout(resolve, 0);
      return;
    }
    window.requestAnimationFrame(() => {
      resolve();
    });
  });
}

function waitForNextFrames(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      globalThis.setTimeout(resolve, 16);
      return;
    }
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        resolve();
      });
    });
  });
}

function createOffscreenHost(sheetElements: HTMLElement[]): {
  host: HTMLDivElement;
  clones: HTMLElement[];
} {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-100000px';
  host.style.top = '0';
  host.style.width = `${A4_WIDTH_MM}mm`;
  host.style.background = '#ffffff';
  host.style.color = '#0f172a';
  host.style.opacity = '1';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  host.style.margin = '0';
  host.style.padding = '0';

  const clones = sheetElements.map((el) => {
    const clone = el.cloneNode(true) as HTMLElement;
    clone.classList.remove('print-page-break', 'mb-8');
    clone.style.boxShadow = 'none';
    clone.style.border = 'none';
    clone.style.margin = '0';
    clone.style.gap = '0';
    clone.style.width = `${A4_WIDTH_MM}mm`;
    clone.style.maxWidth = `${A4_WIDTH_MM}mm`;
    clone.style.boxSizing = 'border-box';
    clone.style.overflowX = 'hidden';
    clone.style.background = '#ffffff';
    const pageNodes =
      typeof clone.querySelectorAll === 'function'
        ? Array.from(clone.querySelectorAll<HTMLElement>('.a4-page'))
        : [];
    if (pageNodes.length > 0) {
      clone.style.padding = '0';
      pageNodes.forEach((pageEl) => {
        pageEl.style.boxShadow = 'none';
        pageEl.style.border = 'none';
        pageEl.style.margin = '0';
        pageEl.style.width = `${A4_WIDTH_MM}mm`;
        pageEl.style.maxWidth = `${A4_WIDTH_MM}mm`;
        pageEl.style.boxSizing = 'border-box';
        pageEl.style.padding = '14mm 20mm 11mm 20mm';
        pageEl.style.overflowX = 'hidden';
        pageEl.style.background = '#ffffff';
      });
    } else if (
      typeof clone.classList?.contains === 'function' &&
      (clone.classList.contains('a4-sheet') || clone.classList.contains('a4-page'))
    ) {
      clone.style.padding = '14mm 20mm 11mm 20mm';
    }
    host.appendChild(clone);
    return clone;
  });

  document.body.appendChild(host);
  return { host, clones };
}

/**
 * Renders one or more `.a4-document` (or standalone `.a4-sheet`) DOM nodes directly
 * into a multi-page A4 PDF using html2canvas-pro + jsPDF and triggers an immediate file download.
 */
export async function exportElementsToPdf(
  sheetElements: HTMLElement[],
  filename: string,
  options?: ExportElementsToPdfOptions
): Promise<PdfExportResult> {
  if (typeof document === 'undefined' || !document.body) {
    return {
      ok: false,
      error: 'Generowanie PDF jest dostępne wyłącznie w oknie przeglądarki.',
    };
  }

  if (sheetElements.length === 0) {
    return {
      ok: false,
      error: 'Brak dokumentów do wygenerowania w pliku PDF.',
    };
  }

  if (sheetElements.length > MAX_PDF_SHEETS_PER_RUN) {
    return {
      ok: false,
      error: `Jednorazowy eksport PDF obsługuje maksymalnie ${MAX_PDF_SHEETS_PER_RUN} arkuszy (wybrano ${sheetElements.length}). Zawęź zakres filtrem roku lub zaznacz mniejszą partię kart, albo skorzystaj z przycisku „Drukuj”.`,
    };
  }

  if (options?.signal?.aborted) {
    return {
      ok: false,
      cancelled: true,
      error: 'Generowanie pliku PDF zostało przerwane przez użytkownika.',
    };
  }

  const totalDocuments = sheetElements.length;
  const emitProgress = (
    phase: PdfExportPhase,
    currentDocument: number,
    pagesGenerated: number,
    percent: number
  ) => {
    options?.onProgress?.({
      phase,
      currentDocument,
      totalDocuments,
      pagesGenerated,
      percent: Math.max(0, Math.min(100, Math.round(percent))),
    });
  };

  const safeFilename = sanitizePdfFilename(filename);
  const { host, clones } = createOffscreenHost(sheetElements);

  try {
    emitProgress('preparing', 0, 0, 5);

    if (document.fonts && 'ready' in document.fonts) {
      await document.fonts.ready;
    }
    await waitForNextFrames();

    const [{ jsPDF }, html2canvasModule] = await Promise.all([
      import('jspdf'),
      import('html2canvas-pro'),
    ]);
    const html2canvas = html2canvasModule.default;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    let pageCount = 0;
    const skipped: SkippedPdfSheet[] = [];

    const releaseCanvas = (canvas: HTMLCanvasElement | null | undefined) => {
      if (!canvas) return;
      try {
        canvas.width = 0;
        canvas.height = 0;
      } catch {
        // Ignore cleanup errors on mocked canvases
      }
    };

    const encodeCanvasForPdf = (
      canvas: HTMLCanvasElement
    ): { dataUrl: string; format: 'JPEG' | 'PNG' } => {
      const dataUrl = canvas.toDataURL('image/jpeg', PDF_JPEG_QUALITY);
      if (dataUrl.startsWith('data:image/jpeg')) {
        return { dataUrl, format: 'JPEG' };
      }
      return { dataUrl, format: 'PNG' };
    };

    const abortedResult = (): PdfExportResult => ({
      ok: false,
      cancelled: true,
      error: 'Generowanie pliku PDF zostało przerwane przez użytkownika.',
    });

    if (options?.signal?.aborted) {
      return abortedResult();
    }

    const extractSheetTitle = (clone: HTMLElement, sheetIndex: number): string => {
      if (typeof clone.querySelector === 'function') {
        const heading = clone.querySelector('h1, h2');
        const headingText = heading?.textContent?.trim();
        if (headingText) return headingText;
      }
      return `Karta #${sheetIndex + 1}`;
    };

    const computeSafeCanvasScale = (renderWidth: number, renderHeight: number): number => {
      const safeW = Math.max(1, renderWidth);
      const safeH = Math.max(1, renderHeight);
      const maxScaleByW = MAX_CANVAS_DIMENSION_PX / safeW;
      const maxScaleByH = MAX_CANVAS_DIMENSION_PX / safeH;
      const maxScaleByArea = Math.sqrt(MAX_CANVAS_AREA_PX / (safeW * safeH));
      const bounded = Math.min(2, maxScaleByW, maxScaleByH, maxScaleByArea);
      if (!Number.isFinite(bounded) || bounded <= 0) {
        return 1;
      }
      if (bounded < 1) {
        return Math.max(0.25, Math.floor(bounded * 100) / 100);
      }
      return Math.floor(bounded * 100) / 100;
    };

    for (let sheetIndex = 0; sheetIndex < clones.length; sheetIndex += 1) {
      if (options?.signal?.aborted) {
        return abortedResult();
      }
      const clone = clones[sheetIndex];
      if (!clone) continue;

      const docNumber = sheetIndex + 1;
      const pageNodes =
        typeof clone.querySelectorAll === 'function'
          ? Array.from(clone.querySelectorAll<HTMLElement>('.a4-page'))
          : [];
      const captureTargets = pageNodes.length > 0 ? pageNodes : [clone];

      let docHadEmptyCanvas = false;
      let docRenderedAnyPage = false;

      for (let targetIdx = 0; targetIdx < captureTargets.length; targetIdx += 1) {
        if (options?.signal?.aborted) {
          return abortedResult();
        }
        const targetEl = captureTargets[targetIdx];
        if (!targetEl) continue;

        const targetStartFraction = targetIdx / captureTargets.length;
        const startPercent = 10 + ((sheetIndex + targetStartFraction) / totalDocuments) * 82;
        emitProgress('rendering', docNumber, pageCount, startPercent);
        await yieldForUiPaint();

        if (options?.signal?.aborted) {
          return abortedResult();
        }

        const renderWidth = targetEl.offsetWidth || targetEl.scrollWidth || 794;
        const renderHeight = targetEl.scrollHeight || targetEl.offsetHeight || 1123;
        const scale = computeSafeCanvasScale(renderWidth, renderHeight);

        let canvas: HTMLCanvasElement | null = null;
        try {
          canvas = await html2canvas(targetEl, {
            scale,
            width: renderWidth,
            backgroundColor: '#ffffff',
            useCORS: true,
            logging: false,
            windowWidth: renderWidth,
            scrollX: 0,
            scrollY: 0,
          });

          if (options?.signal?.aborted) {
            return abortedResult();
          }

          const targetMidFraction = (targetIdx + 0.75) / captureTargets.length;
          const capturedPercent = 10 + ((sheetIndex + targetMidFraction) / totalDocuments) * 82;
          emitProgress('rendering', docNumber, pageCount, capturedPercent);

          if (canvas.width === 0 || canvas.height === 0) {
            docHadEmptyCanvas = true;
            continue;
          }

          docRenderedAnyPage = true;
          const fullPageHeightPx = Math.floor((canvas.width * A4_HEIGHT_MM) / A4_WIDTH_MM);

          if (canvas.height <= fullPageHeightPx + SINGLE_PAGE_ROUNDING_TOLERANCE_PX) {
            if (pageCount > 0) {
              pdf.addPage('a4', 'portrait');
            }
            const { dataUrl, format } = encodeCanvasForPdf(canvas);
            const imgHeightMm = Math.min(
              A4_HEIGHT_MM,
              (canvas.height * A4_WIDTH_MM) / canvas.width
            );
            pdf.addImage(dataUrl, format, 0, 0, A4_WIDTH_MM, imgHeightMm, undefined, 'FAST');
            pageCount += 1;
            continue;
          }

          const continuationHeightMm = A4_HEIGHT_MM - CONTINUATION_VERTICAL_MARGIN_MM * 2;
          const continuationMaxPx = Math.floor(
            (canvas.width * continuationHeightMm) / A4_WIDTH_MM
          );

          let offsetY = 0;
          let isFirstSliceOfTarget = true;

          while (offsetY < canvas.height) {
            if (options?.signal?.aborted) {
              return abortedResult();
            }

            const remaining = canvas.height - offsetY;
            const maxSlicePx = isFirstSliceOfTarget ? fullPageHeightPx : continuationMaxPx;
            const sliceHeightPx =
              remaining <= maxSlicePx + (isFirstSliceOfTarget ? SINGLE_PAGE_ROUNDING_TOLERANCE_PX : 0)
                ? remaining
                : findSafeSliceHeightPx(canvas, offsetY, maxSlicePx);

            if (sliceHeightPx <= 0) {
              break;
            }

            const sliceCanvas = document.createElement('canvas');
            try {
              sliceCanvas.width = canvas.width;
              sliceCanvas.height = sliceHeightPx;
              const sliceCtx = sliceCanvas.getContext('2d');
              if (!sliceCtx) {
                throw new Error('Brak kontekstu Canvas 2D do podziału strony PDF.');
              }

              sliceCtx.fillStyle = '#ffffff';
              sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
              sliceCtx.drawImage(
                canvas,
                0,
                offsetY,
                canvas.width,
                sliceHeightPx,
                0,
                0,
                canvas.width,
                sliceHeightPx
              );

              if (pageCount > 0) {
                pdf.addPage('a4', 'portrait');
              }

              const { dataUrl: sliceImg, format: sliceFormat } = encodeCanvasForPdf(sliceCanvas);
              const sliceHeightMm = (sliceHeightPx * A4_WIDTH_MM) / canvas.width;
              const yMm = isFirstSliceOfTarget ? 0 : CONTINUATION_VERTICAL_MARGIN_MM;
              const maxAllowedMm = isFirstSliceOfTarget
                ? A4_HEIGHT_MM
                : A4_HEIGHT_MM - CONTINUATION_VERTICAL_MARGIN_MM;
              const fittedHeightMm = Math.min(maxAllowedMm, sliceHeightMm);

              pdf.addImage(sliceImg, sliceFormat, 0, yMm, A4_WIDTH_MM, fittedHeightMm, undefined, 'FAST');
              pageCount += 1;
              offsetY += sliceHeightPx;
              isFirstSliceOfTarget = false;
            } finally {
              releaseCanvas(sliceCanvas);
            }
          }
        } finally {
          releaseCanvas(canvas);
          canvas = null;
        }
      }

      if (docHadEmptyCanvas && !docRenderedAnyPage) {
        skipped.push({
          index: docNumber,
          title: extractSheetTitle(clone, sheetIndex),
        });
      }

      const doneSheetPercent = 10 + ((sheetIndex + 1) / totalDocuments) * 82;
      emitProgress('rendering', docNumber, pageCount, doneSheetPercent);
    }

    if (options?.signal?.aborted) {
      return abortedResult();
    }

    if (pageCount === 0) {
      return {
        ok: false,
        error:
          skipped.length > 0
            ? 'Nie udało się wyrenderować żadnej karty do pliku PDF (wszystkie arkusze miały pusty obszar roboczy).'
            : 'Nie udało się wyrenderować stron dokumentu do pliku PDF.',
        ...(skipped.length > 0 ? { skipped } : {}),
      };
    }

    emitProgress('finalizing', totalDocuments, pageCount, 96);
    await yieldForUiPaint();

    if (options?.signal?.aborted) {
      return abortedResult();
    }

    const blob = pdf.output('blob');
    const downloaded = triggerBlobDownload(blob, safeFilename);
    if (!downloaded) {
      return {
        ok: false,
        error: 'Przeglądarka zablokowała pobieranie wygenerowanego pliku PDF.',
      };
    }

    emitProgress('finalizing', totalDocuments, pageCount, 100);

    return {
      ok: true,
      filename: safeFilename,
      pageCount,
      ...(skipped.length > 0 ? { skipped } : {}),
    };
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Nieoczekiwany błąd podczas generowania pliku PDF.';
    return {
      ok: false,
      error: `Nie udało się wyrenderować pliku PDF (${message}). Możesz skorzystać z przycisku „Drukuj”.`,
    };
  } finally {
    host.textContent = '';
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    } else if (typeof host.remove === 'function') {
      host.remove();
    }
  }
}
