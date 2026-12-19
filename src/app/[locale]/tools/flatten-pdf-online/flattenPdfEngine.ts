import { PDFDocument } from 'pdf-lib';

export type FlattenMode = 'vector-forms' | 'full-raster';
export type ColorConversionMode = 'original' | 'grayscale' | 'ink-saver' | 'high-contrast-bw';
export type BlankSensitivityPreset = 'off' | 'strict' | 'balanced' | 'aggressive';

export interface LoadedFlattenPageInfo {
  pageIndex: number;
  pageNumber: number;
  visualWidthPt: number;
  visualHeightPt: number;
  previewDataUrl: string;
  /** % of interior pixels with luminance < 244 (catches faint scanner marks) */
  inkPercent: number;
  /** % of interior pixels with luminance < 200 (real crisp text/lines) */
  strongInkPercent: number;
}

export interface LoadedFlattenPdfData {
  fileName: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  hasFormFields: boolean;
  formFieldCount: number;
  pages: LoadedFlattenPageInfo[];
}

export interface FlattenExportOptions {
  flattenMode: FlattenMode;
  colorMode: ColorConversionMode;
  inkSaveStrength: number; // 10..60 (% lightening applied in ink-saver mode)
  bwThreshold: number; // 125..225 for high-contrast-bw
  dpi: 150 | 200 | 240;
  jpegQuality: number; // 0.72..0.95
  removePageIndices: Set<number>;
  stripMetadata: boolean;
  onProgress?: (cur: number, tot: number) => void;
}

export interface FlattenExportResult {
  pdfBytes: Uint8Array;
  originalBytesLength: number;
  originalPageCount: number;
  outputPageCount: number;
  removedPagesCount: number;
  flattenedFormFieldsCount: number;
  previewThumbDataUrls: string[];
}

export const BLANK_SENSITIVITY_THRESHOLDS: Record<
  Exclude<BlankSensitivityPreset, 'off'>,
  { maxInkPct: number; maxStrongInkPct: number }
> = {
  strict: { maxInkPct: 0.04, maxStrongInkPct: 0.015 },
  balanced: { maxInkPct: 0.35, maxStrongInkPct: 0.12 },
  aggressive: { maxInkPct: 1.0, maxStrongInkPct: 0.35 },
};

export function isPageConsideredBlank(
  page: LoadedFlattenPageInfo,
  preset: BlankSensitivityPreset
): boolean {
  if (preset === 'off') return false;
  const limits = BLANK_SENSITIVITY_THRESHOLDS[preset];
  return page.inkPercent <= limits.maxInkPct && page.strongInkPercent <= limits.maxStrongInkPct;
}

function measureCanvasInkDensity(canvas: HTMLCanvasElement): {
  inkPercent: number;
  strongInkPercent: number;
} {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || w < 16 || h < 16) {
    return { inkPercent: 100, strongInkPercent: 100 };
  }

  const data = ctx.getImageData(0, 0, w, h).data;
  // Trim outer 2% edge margins to avoid dark scanner lid border lines triggering false ink
  const marginX = Math.max(2, Math.round(w * 0.02));
  const marginY = Math.max(2, Math.round(h * 0.02));
  const step = 2;

  let sampled = 0;
  let ink = 0;
  let strongInk = 0;

  for (let y = marginY; y < h - marginY; y += step) {
    for (let x = marginX; x < w - marginX; x += step) {
      const idx = (y * w + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      sampled += 1;
      if (lum < 244) ink += 1;
      if (lum < 200) strongInk += 1;
    }
  }

  if (sampled === 0) return { inkPercent: 0, strongInkPercent: 0 };
  return {
    inkPercent: Number(((ink / sampled) * 100).toFixed(3)),
    strongInkPercent: Number(((strongInk / sampled) * 100).toFixed(3)),
  };
}

/**
 * Apply pixel transformation in-place on a white-backed canvas.
 */
export function applyColorFilterToCanvas(
  canvas: HTMLCanvasElement,
  colorMode: ColorConversionMode,
  inkSaveStrength: number,
  bwThreshold: number
): void {
  if (colorMode === 'original') return;
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || w < 1 || h < 1) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Lift factor for Ink Saver: e.g., strength=35 lifts dark tones toward lighter slate while wiping light gray fills to pure white
  const liftFrac = Math.min(0.6, Math.max(0.08, inkSaveStrength / 100));

  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

    let out = lum;
    if (colorMode === 'ink-saver') {
      if (lum >= 218) {
        // Erase light shaded backgrounds / pale highlighter blocks to zero-ink pure white
        out = 255;
      } else {
        // Lighten midtones & solids uniformly so printed blacks & grays sip toner
        out = Math.min(255, Math.round(lum + (255 - lum) * liftFrac));
      }
    } else if (colorMode === 'high-contrast-bw') {
      out = lum >= bwThreshold ? 255 : 0;
    } else {
      // Smooth True Grayscale
      out = Math.round(lum);
    }

    d[i] = out;
    d[i + 1] = out;
    d[i + 2] = out;
  }

  ctx.putImageData(imgData, 0, 0);
}

export async function loadPdfForFlatten(file: File): Promise<LoadedFlattenPdfData> {
  const buf = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(buf);

  // Inspect AcroForm field count with pdf-lib
  let formFieldCount = 0;
  try {
    const inspectDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    formFieldCount = inspectDoc.getForm().getFields().length;
  } catch {
    formFieldCount = 0;
  }

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const pages: LoadedFlattenPageInfo[] = [];

  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const thumbScale = Math.min(1.15, 520 / Math.max(1, baseVp.width));
    const vp = page.getViewport({ scale: thumbScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

      const density = measureCanvasInkDensity(canvas);
      pages.push({
        pageIndex: i - 1,
        pageNumber: i,
        visualWidthPt: baseVp.width,
        visualHeightPt: baseVp.height,
        previewDataUrl: canvas.toDataURL('image/jpeg', 0.85),
        inkPercent: density.inkPercent,
        strongInkPercent: density.strongInkPercent,
      });
    }

    canvas.width = 0;
    canvas.height = 0;
  }

  return {
    fileName: file.name,
    pdfBytes,
    pageCount: doc.numPages,
    hasFormFields: formFieldCount > 0,
    formFieldCount,
    pages,
  };
}

async function canvasToJpegUint8Array(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas JPEG encode failed'))),
      'image/jpeg',
      quality
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function exportFlattenedPdf(
  docData: LoadedFlattenPdfData,
  options: FlattenExportOptions
): Promise<FlattenExportResult> {
  const keptIndices: number[] = [];
  for (let i = 0; i < docData.pageCount; i += 1) {
    if (!options.removePageIndices.has(i)) {
      keptIndices.push(i);
    }
  }
  if (keptIndices.length === 0) {
    keptIndices.push(0);
  }

  // Vector form flattening applies when colorMode is original AND flattenMode is vector-forms
  const useVectorFlatten =
    options.flattenMode === 'vector-forms' && options.colorMode === 'original';

  let outBytes: Uint8Array;
  let flattenedFormFieldsCount = 0;

  if (useVectorFlatten) {
    const srcDoc = await PDFDocument.load(docData.pdfBytes, { ignoreEncryption: true });
    try {
      const form = srcDoc.getForm();
      const fields = form.getFields();
      flattenedFormFieldsCount = fields.length;
      if (fields.length > 0) {
        form.flatten();
      }
    } catch {
      flattenedFormFieldsCount = 0;
    }

    const outDoc = await PDFDocument.create();
    if (options.stripMetadata) {
      outDoc.setTitle('');
      outDoc.setAuthor('');
      outDoc.setSubject('');
      outDoc.setKeywords([]);
      outDoc.setCreator('');
      outDoc.setProducer('');
    }

    const copied = await outDoc.copyPages(srcDoc, keptIndices);
    copied.forEach((pg, idx) => {
      options.onProgress?.(idx + 1, keptIndices.length);
      outDoc.addPage(pg);
    });
    outBytes = await outDoc.save();
  } else {
    // Full flat rasterization & grayscale / ink-saver / B&W pipeline
    flattenedFormFieldsCount = docData.formFieldCount;
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

    const srcRenderedDoc = await pdfjsLib.getDocument({
      data: docData.pdfBytes.slice(0),
    }).promise;

    const outDoc = await PDFDocument.create();
    if (options.stripMetadata) {
      outDoc.setTitle('');
      outDoc.setAuthor('');
      outDoc.setSubject('');
      outDoc.setKeywords([]);
      outDoc.setCreator('');
      outDoc.setProducer('');
    }

    const renderScale = options.dpi / 72;

    for (let idx = 0; idx < keptIndices.length; idx += 1) {
      const zeroIdx = keptIndices[idx];
      options.onProgress?.(idx + 1, keptIndices.length);

      const page = await srcRenderedDoc.getPage(zeroIdx + 1);
      const baseVp = page.getViewport({ scale: 1 });
      const hiVp = page.getViewport({ scale: renderScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(hiVp.width));
      canvas.height = Math.max(1, Math.round(hiVp.height));
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: hiVp, canvas }).promise;

        if (options.colorMode !== 'original') {
          applyColorFilterToCanvas(
            canvas,
            options.colorMode,
            options.inkSaveStrength,
            options.bwThreshold
          );
        }

        const jpgBytes = await canvasToJpegUint8Array(canvas, options.jpegQuality);
        const embeddedJpg = await outDoc.embedJpg(jpgBytes);

        const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
        outPage.drawImage(embeddedJpg, {
          x: 0,
          y: 0,
          width: baseVp.width,
          height: baseVp.height,
        });
      }

      canvas.width = 0;
      canvas.height = 0;
    }

    outBytes = await outDoc.save();
  }

  // Render final verification thumbnails from the actual output PDF bytes
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';
  const verifyDoc = await pdfjsLib.getDocument({ data: outBytes.slice(0) }).promise;
  const maxThumbs = Math.min(8, verifyDoc.numPages);
  const previewThumbDataUrls: string[] = [];

  for (let p = 1; p <= maxThumbs; p += 1) {
    const pg = await verifyDoc.getPage(p);
    const baseVp = pg.getViewport({ scale: 1 });
    const vp = pg.getViewport({ scale: Math.min(1.0, 420 / Math.max(1, baseVp.width)) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      previewThumbDataUrls.push(canvas.toDataURL('image/jpeg', 0.86));
    }
    canvas.width = 0;
    canvas.height = 0;
  }

  return {
    pdfBytes: outBytes,
    originalBytesLength: docData.pdfBytes.byteLength,
    originalPageCount: docData.pageCount,
    outputPageCount: keptIndices.length,
    removedPagesCount: docData.pageCount - keptIndices.length,
    flattenedFormFieldsCount,
    previewThumbDataUrls,
  };
}
