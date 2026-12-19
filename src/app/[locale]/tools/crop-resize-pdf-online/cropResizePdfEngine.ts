import { PDFDocument, degrees } from 'pdf-lib';

export type TargetPaperSize = 'keep' | 'letter' | 'a4' | 'legal' | 'label4x6';
export type CropApplyScope = 'all' | 'current' | 'odd' | 'even';
export type CropPresetKind =
  'full' | 'auto-ink' | 'top-half' | 'bottom-half' | 'left-half' | 'right-half';

export interface NormalizedCropBox {
  normX: number; // 0..1 visual left
  normY: number; // 0..1 visual top
  normW: number; // 0..1 width
  normH: number; // 0..1 height
}

export interface CropPagePreviewInfo {
  pageIndex: number;
  pageNumber: number;
  visualWidthPt: number;
  visualHeightPt: number;
  previewDataUrl: string;
  autoInkCrop: NormalizedCropBox;
}

export interface LoadedCropPdfData {
  fileName: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  pages: CropPagePreviewInfo[];
}

export interface CropResizeExportOptions {
  cropBoxesByPage: Record<number, NormalizedCropBox>;
  targetPaperSize: TargetPaperSize;
  autoRotateToFit: boolean;
  manualRotateCw: 0 | 90 | 180 | 270;
  paddingPt: number;
  fitMode: 'contain' | 'stretch';
  onProgress?: (cur: number, tot: number) => void;
}

export interface CropResizeExportResult {
  pdfBytes: Uint8Array;
  pageCount: number;
  firstPageWidthPt: number;
  firstPageHeightPt: number;
  previewThumbDataUrls: string[];
}

const TARGET_SIZE_POINTS: Record<
  Exclude<TargetPaperSize, 'keep'>,
  { width: number; height: number }
> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
  legal: { width: 612, height: 1008 },
  label4x6: { width: 288, height: 432 },
};

export function getPresetCropBox(
  kind: CropPresetKind,
  autoInk: NormalizedCropBox
): NormalizedCropBox {
  if (kind === 'auto-ink') return { ...autoInk };
  if (kind === 'top-half') return { normX: 0.02, normY: 0.02, normW: 0.96, normH: 0.48 };
  if (kind === 'bottom-half') return { normX: 0.02, normY: 0.5, normW: 0.96, normH: 0.48 };
  if (kind === 'left-half') return { normX: 0.02, normY: 0.02, normW: 0.48, normH: 0.96 };
  if (kind === 'right-half') return { normX: 0.5, normY: 0.02, normW: 0.48, normH: 0.96 };
  return { normX: 0, normY: 0, normW: 1, normH: 1 };
}

function detectTightInkBoxFromCanvas(canvas: HTMLCanvasElement): NormalizedCropBox {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || w < 20 || h < 20) {
    return { normX: 0.04, normY: 0.04, normW: 0.92, normH: 0.92 };
  }

  const data = ctx.getImageData(0, 0, w, h).data;
  // Scan in 3px steps to quickly skip tiny single-pixel scanner artifacts
  const step = 3;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let foundInk = false;

  for (let y = 2; y < h - 2; y += step) {
    for (let x = 2; x < w - 2; x += step) {
      const idx = (y * w + x) * 4;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (lum < 236) {
        // Check 1 neighbor so isolated noise specs do not expand bounds
        const idxN = (Math.min(h - 1, y + 2) * w + Math.min(w - 1, x + 2)) * 4;
        const lumN = 0.299 * data[idxN] + 0.587 * data[idxN + 1] + 0.114 * data[idxN + 2];
        if (lumN < 240) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
          foundInk = true;
        }
      }
    }
  }

  if (!foundInk || maxX <= minX + 10 || maxY <= minY + 10) {
    return { normX: 0.04, normY: 0.04, normW: 0.92, normH: 0.92 };
  }

  const padNorm = 0.018;
  const nx = Math.max(0, minX / w - padNorm);
  const ny = Math.max(0, minY / h - padNorm);
  const nw = Math.min(1 - nx, (maxX - minX) / w + padNorm * 2);
  const nh = Math.min(1 - ny, (maxY - minY) / h + padNorm * 2);

  return {
    normX: nx,
    normY: ny,
    normW: Math.max(0.08, nw),
    normH: Math.max(0.08, nh),
  };
}

export async function loadPdfForCropResize(file: File): Promise<LoadedCropPdfData> {
  const buf = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(buf);

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const pages: CropPagePreviewInfo[] = [];

  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderScale = Math.min(1.6, 860 / Math.max(1, baseVp.width));
    const vp = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      const autoInkCrop = detectTightInkBoxFromCanvas(canvas);
      pages.push({
        pageIndex: i - 1,
        pageNumber: i,
        visualWidthPt: baseVp.width,
        visualHeightPt: baseVp.height,
        previewDataUrl: canvas.toDataURL('image/jpeg', 0.88),
        autoInkCrop,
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

function visualBoxToRawRect(
  box: { x: number; y: number; width: number; height: number },
  rotAngle: number,
  crop: NormalizedCropBox
): {
  left: number;
  right: number;
  bottom: number;
  top: number;
  rot: 0 | 90 | 180 | 270;
  visW: number;
  visH: number;
} {
  const rotNorm = ((rotAngle % 360) + 360) % 360;
  const rot: 0 | 90 | 180 | 270 =
    rotNorm === 90 ? 90 : rotNorm === 180 ? 180 : rotNorm === 270 ? 270 : 0;

  const visW = rot === 90 || rot === 270 ? box.height : box.width;
  const visH = rot === 90 || rot === 270 ? box.width : box.height;

  const toPdfPt = (nx: number, ny: number): { x: number; y: number } => {
    const vx = nx * visW;
    const vy = ny * visH;
    if (rot === 90) return { x: box.x + vy, y: box.y + vx };
    if (rot === 180) return { x: box.x + box.width - vx, y: box.y + vy };
    if (rot === 270) return { x: box.x + box.width - vy, y: box.y + box.height - vx };
    return { x: box.x + vx, y: box.y + box.height - vy };
  };

  const p1 = toPdfPt(crop.normX, crop.normY);
  const p2 = toPdfPt(crop.normX + crop.normW, crop.normY + crop.normH);

  return {
    left: Math.min(p1.x, p2.x),
    right: Math.max(p1.x, p2.x),
    bottom: Math.min(p1.y, p2.y),
    top: Math.max(p1.y, p2.y),
    rot,
    visW,
    visH,
  };
}

export async function exportCroppedAndResizedPdf(
  docData: LoadedCropPdfData,
  options: CropResizeExportOptions
): Promise<CropResizeExportResult> {
  const srcDoc = await PDFDocument.load(docData.pdfBytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const srcPages = srcDoc.getPages();
  const total = srcPages.length;

  let firstPageWidthPt = 612;
  let firstPageHeightPt = 792;

  for (let i = 0; i < total; i += 1) {
    options.onProgress?.(i + 1, total);
    const srcPage = srcPages[i];
    const crop = options.cropBoxesByPage[i] || { normX: 0, normY: 0, normW: 1, normH: 1 };

    let box: { x: number; y: number; width: number; height: number };
    try {
      box = srcPage.getCropBox();
    } catch {
      box = srcPage.getMediaBox();
    }

    const mapped = visualBoxToRawRect(box, srcPage.getRotation().angle, crop);
    const croppedVisW = Math.max(20, mapped.visW * crop.normW);
    const croppedVisH = Math.max(20, mapped.visH * crop.normH);

    // Determine target page dimensions
    let targetW = croppedVisW;
    let targetH = croppedVisH;
    let extraRotCw = options.manualRotateCw;

    if (options.targetPaperSize === 'keep') {
      if (extraRotCw === 90 || extraRotCw === 270) {
        targetW = croppedVisH;
        targetH = croppedVisW;
      }
      if (options.paddingPt > 0) {
        targetW += options.paddingPt * 2;
        targetH += options.paddingPt * 2;
      }
    } else {
      const dims = TARGET_SIZE_POINTS[options.targetPaperSize];
      targetW = dims.width;
      targetH = dims.height;

      // Auto-rotate sideways landscape content (like eBay/PayPal shipping labels) onto portrait sheet
      if (options.autoRotateToFit) {
        const curVisW = extraRotCw === 90 || extraRotCw === 270 ? croppedVisH : croppedVisW;
        const curVisH = extraRotCw === 90 || extraRotCw === 270 ? croppedVisW : croppedVisH;
        const isCropLandscape = curVisW > curVisH * 1.06;
        const isTargetPortrait = targetH > targetW;
        if (isCropLandscape && isTargetPortrait) {
          extraRotCw = ((extraRotCw + 90) % 360) as 0 | 90 | 180 | 270;
        }
      }
    }

    if (i === 0) {
      firstPageWidthPt = targetW;
      firstPageHeightPt = targetH;
    }

    // Total clockwise visual rotation needed -> convert to pdf-lib CCW degrees
    const totalCw = (mapped.rot + extraRotCw) % 360;
    const ccwDeg = (360 - totalCw) % 360;
    const rad = (ccwDeg * Math.PI) / 180;

    // Raw bounding box inside unrotated source stream
    const embedded = await outDoc.embedPage(srcPage, {
      left: mapped.left,
      right: mapped.right,
      bottom: mapped.bottom,
      top: mapped.top,
    });

    const rawW = Math.max(1, mapped.right - mapped.left);
    const rawH = Math.max(1, mapped.top - mapped.bottom);
    const rotatedBaseW = ccwDeg === 90 || ccwDeg === 270 ? rawH : rawW;
    const rotatedBaseH = ccwDeg === 90 || ccwDeg === 270 ? rawW : rawH;

    const pad = Math.min(options.paddingPt, Math.min(targetW, targetH) * 0.25);
    const availW = Math.max(10, targetW - pad * 2);
    const availH = Math.max(10, targetH - pad * 2);

    let sx: number;
    let sy: number;

    if (options.fitMode === 'stretch') {
      const scaleX = availW / rotatedBaseW;
      const scaleY = availH / rotatedBaseH;
      if (ccwDeg === 90 || ccwDeg === 270) {
        sx = scaleY;
        sy = scaleX;
      } else {
        sx = scaleX;
        sy = scaleY;
      }
    } else {
      const uniform = Math.min(availW / rotatedBaseW, availH / rotatedBaseH);
      sx = uniform;
      sy = uniform;
    }

    const drawnRawW = rawW * sx;
    const drawnRawH = rawH * sy;
    const centerDx = (drawnRawW / 2) * Math.cos(rad) - (drawnRawH / 2) * Math.sin(rad);
    const centerDy = (drawnRawW / 2) * Math.sin(rad) + (drawnRawH / 2) * Math.cos(rad);

    const outPage = outDoc.addPage([targetW, targetH]);
    outPage.drawPage(embedded, {
      x: targetW / 2 - centerDx,
      y: targetH / 2 - centerDy,
      xScale: sx,
      yScale: sy,
      rotate: degrees(ccwDeg),
    });
  }

  const outBytes = await outDoc.save();

  // Render crisp thumbnails of the final PDF so user confirms crop + 4x6 rotation
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';
  const renderedOut = await pdfjsLib.getDocument({ data: outBytes.slice(0) }).promise;
  const maxThumbs = Math.min(8, renderedOut.numPages);
  const previewThumbDataUrls: string[] = [];

  for (let p = 1; p <= maxThumbs; p += 1) {
    const pg = await renderedOut.getPage(p);
    const vp = pg.getViewport({ scale: 1.0 });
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
    pageCount: total,
    firstPageWidthPt,
    firstPageHeightPt,
    previewThumbDataUrls,
  };
}
