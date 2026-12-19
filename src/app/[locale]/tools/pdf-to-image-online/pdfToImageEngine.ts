import JSZip from 'jszip';

export type OutputImageFormat = 'jpeg' | 'png' | 'webp';
export type DpiPreset = 72 | 150 | 300;
export type TargetSizeKb = 0 | 100 | 200 | 500;

export interface PdfThumbPage {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  thumbDataUrl: string;
}

export interface LoadedPdfImagesSource {
  fileName: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  pages: PdfThumbPage[];
}

export interface ConvertPdfToImageOptions {
  format: OutputImageFormat;
  dpi: DpiPreset;
  quality: number; // 0.5..0.98
  targetMaxKb: TargetSizeKb; // 0 = no cap
  transparentPngBg: boolean;
  onProgress?: (current: number, total: number) => void;
}

export interface ConvertedPageImage {
  pageNumber: number;
  fileName: string;
  blob: Blob;
  objectUrl: string;
  widthPx: number;
  heightPx: number;
  byteSize: number;
}

const DPI_TO_SCALE: Record<DpiPreset, number> = {
  72: 1.0,
  150: 150 / 72,
  300: 300 / 72,
};

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'page';
}

function getExtForFormat(fmt: OutputImageFormat): string {
  if (fmt === 'png') return 'png';
  if (fmt === 'webp') return 'webp';
  return 'jpg';
}

function getMimeForFormat(fmt: OutputImageFormat): string {
  if (fmt === 'png') return 'image/png';
  if (fmt === 'webp') return 'image/webp';
  return 'image/jpeg';
}

export function parsePageRangeText(input: string, maxPage: number): number[] {
  const clean = input.trim();
  if (!clean) {
    return Array.from({ length: maxPage }, (_, i) => i + 1);
  }
  const picked = new Set<number>();
  for (const part of clean.split(',')) {
    const token = part.trim();
    if (!token) continue;
    const rangeMatch = token.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, Math.min(maxPage, Number(rangeMatch[1])));
      const end = Math.max(1, Math.min(maxPage, Number(rangeMatch[2])));
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let p = lo; p <= hi; p += 1) picked.add(p);
    } else if (/^\d+$/.test(token)) {
      const p = Number(token);
      if (p >= 1 && p <= maxPage) picked.add(p);
    }
  }
  return [...picked].sort((a, b) => a - b);
}

export async function loadPdfForImageConversion(file: File): Promise<LoadedPdfImagesSource> {
  const raw = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(raw);

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const pages: PdfThumbPage[] = [];

  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const thumbScale = Math.min(0.85, 340 / Math.max(1, baseVp.width));
    const thumbVp = page.getViewport({ scale: thumbScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(thumbVp.width));
    canvas.height = Math.max(1, Math.round(thumbVp.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: thumbVp, canvas }).promise;
      pages.push({
        pageNumber: i,
        widthPt: baseVp.width,
        heightPt: baseVp.height,
        thumbDataUrl: canvas.toDataURL('image/jpeg', 0.82),
      });
    }
    canvas.width = 0;
    canvas.height = 0;
  }

  return {
    fileName: file.name,
    pdfBytes,
    pageCount: doc.numPages,
    pages,
  };
}

function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), mime, quality));
}

async function encodeUnderTargetSize(
  sourceCanvas: HTMLCanvasElement,
  mime: string,
  initialQuality: number,
  targetBytes: number
): Promise<{ blob: Blob; width: number; height: number }> {
  const workingCanvas = sourceCanvas;
  let width = sourceCanvas.width;
  let height = sourceCanvas.height;

  // Try quality binary search at current resolution first
  let lowQ = 0.25;
  let highQ = initialQuality;
  let bestBlob = await encodeCanvasBlob(workingCanvas, mime, highQ);

  if (bestBlob && bestBlob.size <= targetBytes) {
    return { blob: bestBlob, width, height };
  }

  for (let step = 0; step < 6; step += 1) {
    const midQ = (lowQ + highQ) / 2;
    const probe = await encodeCanvasBlob(workingCanvas, mime, midQ);
    if (!probe) break;
    if (probe.size <= targetBytes) {
      bestBlob = probe;
      lowQ = midQ;
    } else {
      highQ = midQ;
    }
  }

  if (bestBlob && bestBlob.size <= targetBytes) {
    return { blob: bestBlob, width, height };
  }

  // Downscale gently in steps if pixel dimensions are still above target KB
  let scaleFactor = 0.82;
  for (let pass = 0; pass < 4; pass += 1) {
    const nextW = Math.max(120, Math.round(sourceCanvas.width * scaleFactor));
    const nextH = Math.max(120, Math.round(sourceCanvas.height * scaleFactor));
    const downCanvas = document.createElement('canvas');
    downCanvas.width = nextW;
    downCanvas.height = nextH;
    const dCtx = downCanvas.getContext('2d');
    if (dCtx) {
      dCtx.fillStyle = '#FFFFFF';
      dCtx.fillRect(0, 0, nextW, nextH);
      dCtx.imageSmoothingEnabled = true;
      dCtx.imageSmoothingQuality = 'high';
      dCtx.drawImage(sourceCanvas, 0, 0, nextW, nextH);

      let lo = 0.28;
      let hi = initialQuality;
      let candidate = await encodeCanvasBlob(downCanvas, mime, hi);

      if (candidate && candidate.size > targetBytes) {
        for (let s = 0; s < 5; s += 1) {
          const mid = (lo + hi) / 2;
          const p = await encodeCanvasBlob(downCanvas, mime, mid);
          if (!p) break;
          if (p.size <= targetBytes) {
            candidate = p;
            lo = mid;
          } else {
            hi = mid;
          }
        }
      }

      if (candidate && candidate.size <= targetBytes) {
        downCanvas.width = 0;
        downCanvas.height = 0;
        return { blob: candidate, width: nextW, height: nextH };
      }

      if (candidate && (!bestBlob || candidate.size < bestBlob.size)) {
        bestBlob = candidate;
        width = nextW;
        height = nextH;
      }
      downCanvas.width = 0;
      downCanvas.height = 0;
    }
    scaleFactor *= 0.78;
  }

  return {
    blob: bestBlob || new Blob(),
    width,
    height,
  };
}

export async function convertPdfPagesToImages(
  pdfBytes: Uint8Array,
  sourceFileName: string,
  pageNumbers: number[],
  options: ConvertPdfToImageOptions
): Promise<ConvertedPageImage[]> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const baseName = stripPdfExt(sourceFileName);
  const ext = getExtForFormat(options.format);
  const mime = getMimeForFormat(options.format);
  const results: ConvertedPageImage[] = [];
  const targetMaxBytes = options.targetMaxKb > 0 ? options.targetMaxKb * 1024 : 0;

  for (let idx = 0; idx < pageNumbers.length; idx += 1) {
    const pageNum = pageNumbers[idx];
    if (pageNum < 1 || pageNum > doc.numPages) continue;
    options.onProgress?.(idx + 1, pageNumbers.length);

    const page = await doc.getPage(pageNum);
    const baseVp = page.getViewport({ scale: 1 });
    const desiredScale = DPI_TO_SCALE[options.dpi];
    // Prevent exceeding browser max canvas edge (~4096px) on oversized CAD/poster PDFs
    const maxEdgeScale = 4096 / Math.max(1, baseVp.width, baseVp.height);
    const finalScale = Math.min(desiredScale, maxEdgeScale);
    const vp = page.getViewport({ scale: finalScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');

    if (ctx) {
      if (options.format === 'png' && options.transparentPngBg) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

      if (options.format === 'png' && options.transparentPngBg) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let p = 0; p < d.length; p += 4) {
          const lum = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
          if (lum >= 246) {
            d[p + 3] = 0;
          } else if (lum >= 225) {
            const factor = (246 - lum) / 21;
            d[p + 3] = Math.round(d[p + 3] * factor);
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      let outBlob: Blob | null = null;
      let outW = canvas.width;
      let outH = canvas.height;

      if (targetMaxBytes > 0 && (options.format === 'jpeg' || options.format === 'webp')) {
        const compressed = await encodeUnderTargetSize(
          canvas,
          mime,
          options.quality,
          targetMaxBytes
        );
        outBlob = compressed.blob;
        outW = compressed.width;
        outH = compressed.height;
      } else {
        outBlob = await encodeCanvasBlob(canvas, mime, options.quality);
      }

      if (outBlob) {
        const objectUrl = URL.createObjectURL(outBlob);
        results.push({
          pageNumber: pageNum,
          fileName: `${baseName}-page-${pageNum}.${ext}`,
          blob: outBlob,
          objectUrl,
          widthPx: outW,
          heightPx: outH,
          byteSize: outBlob.size,
        });
      }
    }

    canvas.width = 0;
    canvas.height = 0;
  }

  return results;
}

export async function buildImagesZipArchive(images: ConvertedPageImage[]): Promise<Blob> {
  const zip = new JSZip();
  for (const item of images) {
    zip.file(item.fileName, item.blob);
  }
  return zip.generateAsync({ type: 'blob' });
}
