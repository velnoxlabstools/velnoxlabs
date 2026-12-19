import { PDFDocument, PDFFont, StandardFonts, degrees, rgb } from 'pdf-lib';

export type FontFamilyChoice = 'sans' | 'serif' | 'mono';

export type MarginPosition =
  'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

export type StampPosition = MarginPosition | 'center';

export type PageScopeMode = 'all' | 'skip-first' | 'odd' | 'even' | 'custom';

export type WatermarkLayoutMode = 'single' | 'diagonal-grid';
export type WatermarkSourceKind = 'text' | 'image';

export type PageNumberFormatPreset =
  'page-x-of-y' | 'x-slash-y' | 'x-only' | 'page-x' | 'dash-x' | 'custom';

export interface WatermarkConfig {
  enabled: boolean;
  kind: WatermarkSourceKind;
  text: string;
  imageDataUrl: string | null;
  imageAspect: number;
  layoutMode: WatermarkLayoutMode;
  position: StampPosition;
  /** Visual clockwise degrees (-90 to 90), matching CSS transform rotate(). */
  angleDeg: number;
  fontChoice: FontFamilyChoice;
  bold: boolean;
  fontSizePt: number;
  imageWidthPercent: number;
  color: string;
  opacity: number;
  scope: PageScopeMode;
  customRange: string;
}

export interface PageNumbersConfig {
  enabled: boolean;
  formatPreset: PageNumberFormatPreset;
  customTemplate: string;
  localizedPageWord: string;
  localizedOfWord: string;
  position: MarginPosition;
  mirrorEvenPages: boolean;
  startNumber: number;
  skipFirstPage: boolean;
  scope: PageScopeMode;
  customRange: string;
  marginPt: number;
  fontChoice: FontFamilyChoice;
  bold: boolean;
  fontSizePt: number;
  color: string;
  opacity: number;
}

export interface BatesStampConfig {
  enabled: boolean;
  prefix: string;
  digits: number;
  startNumber: number;
  suffix: string;
  position: MarginPosition;
  mirrorEvenPages: boolean;
  scope: PageScopeMode;
  customRange: string;
  marginPt: number;
  fontChoice: FontFamilyChoice;
  bold: boolean;
  fontSizePt: number;
  color: string;
  whiteBacking: boolean;
  opacity: number;
}

export interface LoadedStampPdfPageInfo {
  pageIndex: number;
  pageNumber: number;
  visualWidthPt: number;
  visualHeightPt: number;
  previewDataUrl: string;
}

export interface LoadedStampPdfData {
  fileName: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  pages: LoadedStampPdfPageInfo[];
}

export interface StampedPdfExportOptions {
  watermark: WatermarkConfig;
  pageNumbers: PageNumbersConfig;
  bates: BatesStampConfig;
  onProgress?: (cur: number, tot: number) => void;
}

export interface StampedPdfExportResult {
  pdfBytes: Uint8Array;
  pageCount: number;
  watermarkedPagesCount: number;
  numberedPagesCount: number;
  batesPagesCount: number;
  firstBatesLabel: string | null;
  lastBatesLabel: string | null;
  previewThumbDataUrls: string[];
}

/**
 * Parse a 1-based page range string such as "1-3, 5, 8-12".
 */
export function parseCustomPageRange(rangeStr: string, totalPages: number): Set<number> {
  const result = new Set<number>();
  const clean = rangeStr.trim();
  if (!clean || totalPages < 1) return result;

  for (const part of clean.split(',')) {
    const token = part.trim();
    if (!token) continue;
    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const a = Math.max(1, parseInt(rangeMatch[1], 10));
      const b = Math.min(totalPages, parseInt(rangeMatch[2], 10));
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      for (let p = lo; p <= hi; p += 1) {
        if (p >= 1 && p <= totalPages) result.add(p);
      }
      continue;
    }
    const single = parseInt(token, 10);
    if (!Number.isNaN(single) && single >= 1 && single <= totalPages) {
      result.add(single);
    }
  }
  return result;
}

export function doesPageMatchScope(
  pageNumber1Based: number,
  scope: PageScopeMode,
  customRange: string,
  totalPages: number
): boolean {
  if (scope === 'all') return true;
  if (scope === 'skip-first') return pageNumber1Based >= 2;
  if (scope === 'odd') return pageNumber1Based % 2 === 1;
  if (scope === 'even') return pageNumber1Based % 2 === 0;
  const parsed = parseCustomPageRange(customRange, totalPages);
  return parsed.has(pageNumber1Based);
}

export function resolveEffectiveMarginPosition(
  pos: MarginPosition,
  pageNumber1Based: number,
  mirrorEvenPages: boolean
): MarginPosition {
  if (!mirrorEvenPages || pageNumber1Based % 2 === 1) return pos;
  if (pos === 'top-left') return 'top-right';
  if (pos === 'top-right') return 'top-left';
  if (pos === 'bottom-left') return 'bottom-right';
  if (pos === 'bottom-right') return 'bottom-left';
  return pos;
}

export function computePageNumberMap(
  cfg: PageNumbersConfig,
  totalPages: number
): Map<number, { text: string; pos: MarginPosition }> {
  const map = new Map<number, { text: string; pos: MarginPosition }>();
  if (!cfg.enabled || totalPages < 1) return map;

  const matchedPages: number[] = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (cfg.skipFirstPage && p === 1) continue;
    if (doesPageMatchScope(p, cfg.scope, cfg.customRange, totalPages)) {
      matchedPages.push(p);
    }
  }

  const startNum = Math.max(0, Math.round(cfg.startNumber));
  const totalDisplay = startNum + Math.max(0, matchedPages.length - 1);

  matchedPages.forEach((pageNum, idx) => {
    const n = startNum + idx;
    let text: string;
    switch (cfg.formatPreset) {
      case 'x-slash-y':
        text = `${n} / ${totalDisplay}`;
        break;
      case 'x-only':
        text = `${n}`;
        break;
      case 'page-x':
        text = `${cfg.localizedPageWord} ${n}`;
        break;
      case 'dash-x':
        text = `- ${n} -`;
        break;
      case 'custom': {
        const tmpl = cfg.customTemplate.trim() || '{n} / {total}';
        text = tmpl.replace(/\{n\}/gi, String(n)).replace(/\{total\}/gi, String(totalDisplay));
        break;
      }
      case 'page-x-of-y':
      default:
        text = `${cfg.localizedPageWord} ${n} ${cfg.localizedOfWord} ${totalDisplay}`;
        break;
    }

    map.set(pageNum, {
      text,
      pos: resolveEffectiveMarginPosition(cfg.position, pageNum, cfg.mirrorEvenPages),
    });
  });

  return map;
}

export function formatSingleBatesLabel(cfg: BatesStampConfig, seqNumber: number): string {
  const digits = Math.max(1, Math.min(10, Math.round(cfg.digits)));
  const padded = String(Math.max(0, Math.round(seqNumber))).padStart(digits, '0');
  return `${cfg.prefix}${padded}${cfg.suffix}`;
}

export function computeBatesStampMap(
  cfg: BatesStampConfig,
  totalPages: number
): Map<number, { text: string; pos: MarginPosition }> {
  const map = new Map<number, { text: string; pos: MarginPosition }>();
  if (!cfg.enabled || totalPages < 1) return map;

  const startNum = Math.max(0, Math.round(cfg.startNumber));
  let seqIdx = 0;

  for (let p = 1; p <= totalPages; p += 1) {
    if (!doesPageMatchScope(p, cfg.scope, cfg.customRange, totalPages)) continue;
    const text = formatSingleBatesLabel(cfg, startNum + seqIdx);
    map.set(p, {
      text,
      pos: resolveEffectiveMarginPosition(cfg.position, p, cfg.mirrorEvenPages),
    });
    seqIdx += 1;
  }

  return map;
}

/**
 * Convert any browser-supported uploaded image into a normalized PNG Data URL + aspect ratio.
 */
export async function prepareWatermarkLogoImage(
  file: File
): Promise<{ dataUrl: string; aspectRatio: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file'));
      el.src = url;
    });

    const maxDim = 1000;
    const natW = Math.max(1, img.naturalWidth || 320);
    const natH = Math.max(1, img.naturalHeight || 160);
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(2, Math.round(natW * scale));
    const h = Math.max(2, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      aspectRatio: w / h,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadPdfForStamping(file: File): Promise<LoadedStampPdfData> {
  const buf = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(buf);

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const pages: LoadedStampPdfPageInfo[] = [];

  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderScale = Math.min(1.55, 820 / Math.max(1, baseVp.width));
    const vp = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      pages.push({
        pageIndex: i - 1,
        pageNumber: i,
        visualWidthPt: baseVp.width,
        visualHeightPt: baseVp.height,
        previewDataUrl: canvas.toDataURL('image/jpeg', 0.88),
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

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r || 0, g || 0, b || 0];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [r || 0, g || 0, b || 0];
  }
  return [0.1, 0.1, 0.1];
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const idx = dataUrl.indexOf(',');
  const base64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    arr[i] = raw.charCodeAt(i);
  }
  return arr;
}

function canEncodeInFont(font: PDFFont, text: string): boolean {
  try {
    font.encodeText(text);
    return true;
  } catch {
    return false;
  }
}

function renderUnicodeTextStampToPng(
  text: string,
  fontSizePt: number,
  fontChoice: FontFamilyChoice,
  bold: boolean,
  color: string
): { bytes: Uint8Array; widthPt: number; heightPt: number } | null {
  const scale = 3;
  const fontStack =
    fontChoice === 'serif'
      ? '"Georgia", "Times New Roman", "Yu Mincho", "SimSun", serif'
      : fontChoice === 'mono'
        ? '"Consolas", "Courier New", monospace'
        : '"Segoe UI", "Arial", "Yu Gothic", "PingFang SC", "Microsoft YaHei", "Malgun Gothic", sans-serif';

  const weight = bold ? '700' : '400';
  const fontCss = `${weight} ${fontSizePt * scale}px ${fontStack}`;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return null;
  mCtx.font = fontCss;

  const lines = text.split(/\r?\n/);
  const lineH = fontSizePt * 1.2;
  let longest = 12;
  for (const l of lines) {
    const wPt = mCtx.measureText(l).width / scale;
    if (wPt > longest) longest = wPt;
  }

  const widthPt = Math.max(longest + 4, 16);
  const heightPt = Math.max(lineH, lines.length * lineH + 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(4, Math.ceil(widthPt * scale));
  canvas.height = Math.max(4, Math.ceil(heightPt * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontCss;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  lines.forEach((l, idx) => {
    const cy = (idx + 0.5) * lineH * scale + scale;
    ctx.fillText(l, canvas.width / 2, cy);
  });

  return {
    bytes: dataUrlToUint8Array(canvas.toDataURL('image/png')),
    widthPt,
    heightPt,
  };
}

function createRotMapper(
  box: { x: number; y: number; width: number; height: number },
  rotAngle: number
) {
  const rotNorm = ((rotAngle % 360) + 360) % 360;
  const rot: 0 | 90 | 180 | 270 =
    rotNorm === 90 ? 90 : rotNorm === 180 ? 180 : rotNorm === 270 ? 270 : 0;
  const visW = rot === 90 || rot === 270 ? box.height : box.width;
  const visH = rot === 90 || rot === 270 ? box.width : box.height;

  const toPdfPt = (vx: number, vy: number): { x: number; y: number } => {
    if (rot === 90) return { x: box.x + vy, y: box.y + vx };
    if (rot === 180) return { x: box.x + box.width - vx, y: box.y + vy };
    if (rot === 270) return { x: box.x + box.width - vy, y: box.y + box.height - vx };
    return { x: box.x + vx, y: box.y + box.height - vy };
  };

  return { rot, visW, visH, toPdfPt };
}

function computeCenteredOrigin(
  cxRaw: number,
  cyRaw: number,
  localW: number,
  localH: number,
  rawCcwDeg: number
): { x: number; y: number } {
  const rad = (rawCcwDeg * Math.PI) / 180;
  const lx = localW / 2;
  const ly = localH / 2;
  const dx = lx * Math.cos(rad) - ly * Math.sin(rad);
  const dy = lx * Math.sin(rad) + ly * Math.cos(rad);
  return { x: cxRaw - dx, y: cyRaw - dy };
}

function resolveMarginCenterPoint(
  pos: MarginPosition,
  visW: number,
  visH: number,
  marginPt: number,
  stampW: number,
  stampH: number
): { vx: number; vy: number } {
  const m = Math.max(6, Math.min(marginPt, Math.min(visW, visH) * 0.35));
  const halfW = stampW / 2;
  const halfH = stampH / 2;

  const vx = pos.endsWith('-left')
    ? Math.min(visW - halfW - 6, m + halfW)
    : pos.endsWith('-right')
      ? Math.max(halfW + 6, visW - m - halfW)
      : visW / 2;

  const vy = pos.startsWith('top-')
    ? Math.min(visH - halfH - 6, m + halfH)
    : Math.max(halfH + 6, visH - m - halfH);

  return { vx, vy };
}

export async function exportStampedPdf(
  docData: LoadedStampPdfData,
  options: StampedPdfExportOptions
): Promise<StampedPdfExportResult> {
  const pdfDoc = await PDFDocument.load(docData.pdfBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const total = pages.length;

  const fontCache = new Map<string, PDFFont>();
  const getFont = async (choice: FontFamilyChoice, bold: boolean): Promise<PDFFont> => {
    const key = `${choice}:${bold ? 'b' : 'r'}`;
    const existing = fontCache.get(key);
    if (existing) return existing;
    const std =
      choice === 'serif'
        ? bold
          ? StandardFonts.TimesRomanBold
          : StandardFonts.TimesRoman
        : choice === 'mono'
          ? bold
            ? StandardFonts.CourierBold
            : StandardFonts.Courier
          : bold
            ? StandardFonts.HelveticaBold
            : StandardFonts.Helvetica;
    const font = await pdfDoc.embedFont(std);
    fontCache.set(key, font);
    return font;
  };

  const pngCache = new Map<string, Awaited<ReturnType<PDFDocument['embedPng']>>>();
  const getOrEmbedPng = async (cacheKey: string, bytes: Uint8Array) => {
    const found = pngCache.get(cacheKey);
    if (found) return found;
    const embedded = await pdfDoc.embedPng(bytes);
    pngCache.set(cacheKey, embedded);
    return embedded;
  };

  const pageNumberMap = computePageNumberMap(options.pageNumbers, total);
  const batesMap = computeBatesStampMap(options.bates, total);

  let watermarkedPagesCount = 0;
  let watermarkLogoImg: Awaited<ReturnType<PDFDocument['embedPng']>> | null = null;
  if (
    options.watermark.enabled &&
    options.watermark.kind === 'image' &&
    options.watermark.imageDataUrl
  ) {
    watermarkLogoImg = await getOrEmbedPng(
      'wm-logo',
      dataUrlToUint8Array(options.watermark.imageDataUrl)
    );
  }

  for (let i = 0; i < total; i += 1) {
    const pageNum = i + 1;
    options.onProgress?.(pageNum, total);

    const page = pages[i];
    let box: { x: number; y: number; width: number; height: number };
    try {
      box = page.getCropBox();
    } catch {
      box = page.getMediaBox();
    }
    const mapper = createRotMapper(box, page.getRotation().angle);

    const drawCenteredTextStamp = async (
      text: string,
      vx: number,
      vy: number,
      visCwAngleDeg: number,
      fontChoice: FontFamilyChoice,
      bold: boolean,
      fontSizePt: number,
      colorHex: string,
      opacity: number,
      whiteBacking?: boolean
    ) => {
      const clean = text.trim();
      if (!clean) return;

      const font = await getFont(fontChoice, bold);
      const rawCcwDeg = (((mapper.rot - visCwAngleDeg) % 360) + 360) % 360;
      const centerRaw = mapper.toPdfPt(vx, vy);
      const [r, g, b] = hexToRgb(colorHex);

      const useVector = !clean.includes('\n') && canEncodeInFont(font, clean);

      let measuredW: number;
      let measuredH: number;
      let unicodeAsset: { bytes: Uint8Array; widthPt: number; heightPt: number } | null = null;

      if (useVector) {
        measuredW = font.widthOfTextAtSize(clean, fontSizePt);
        measuredH = Math.max(fontSizePt * 0.7, font.heightAtSize(fontSizePt, { descender: false }));
      } else {
        unicodeAsset = renderUnicodeTextStampToPng(clean, fontSizePt, fontChoice, bold, colorHex);
        if (!unicodeAsset) return;
        measuredW = unicodeAsset.widthPt;
        measuredH = unicodeAsset.heightPt;
      }

      if (whiteBacking) {
        const padX = 5;
        const padY = 3.5;
        const bgW = measuredW + padX * 2;
        const bgH = measuredH + padY * 2;
        const bgOrigin = computeCenteredOrigin(centerRaw.x, centerRaw.y, bgW, bgH, rawCcwDeg);
        page.drawRectangle({
          x: bgOrigin.x,
          y: bgOrigin.y,
          width: bgW,
          height: bgH,
          color: rgb(1, 1, 1),
          borderColor: rgb(0.78, 0.82, 0.88),
          borderWidth: 0.6,
          opacity: Math.min(1, opacity),
          rotate: degrees(rawCcwDeg),
        });
      }

      if (useVector) {
        const origin = computeCenteredOrigin(
          centerRaw.x,
          centerRaw.y,
          measuredW,
          measuredH,
          rawCcwDeg
        );
        page.drawText(clean, {
          x: origin.x,
          y: origin.y,
          size: fontSizePt,
          font,
          color: rgb(r, g, b),
          opacity,
          rotate: degrees(rawCcwDeg),
        });
      } else if (unicodeAsset) {
        const cacheKey = `u:${fontChoice}:${bold ? 1 : 0}:${fontSizePt}:${colorHex}:${clean}`;
        const imgObj = await getOrEmbedPng(cacheKey, unicodeAsset.bytes);
        const origin = computeCenteredOrigin(
          centerRaw.x,
          centerRaw.y,
          measuredW,
          measuredH,
          rawCcwDeg
        );
        page.drawImage(imgObj, {
          x: origin.x,
          y: origin.y,
          width: measuredW,
          height: measuredH,
          opacity,
          rotate: degrees(rawCcwDeg),
        });
      }
    };

    // 1. Watermark Layer
    if (
      options.watermark.enabled &&
      doesPageMatchScope(pageNum, options.watermark.scope, options.watermark.customRange, total)
    ) {
      const wm = options.watermark;
      const centers: Array<{ vx: number; vy: number; scaleFactor: number }> = [];

      if (wm.layoutMode === 'diagonal-grid') {
        const coords = [0.2, 0.5, 0.8];
        for (const ny of coords) {
          for (const nx of coords) {
            centers.push({ vx: mapper.visW * nx, vy: mapper.visH * ny, scaleFactor: 0.62 });
          }
        }
      } else {
        let nx = 0.5;
        let ny = 0.5;
        if (wm.position !== 'center') {
          if (wm.position.endsWith('-left')) nx = 0.18;
          else if (wm.position.endsWith('-right')) nx = 0.82;
          if (wm.position.startsWith('top-')) ny = 0.12;
          else if (wm.position.startsWith('bottom-')) ny = 0.88;
        }
        centers.push({ vx: mapper.visW * nx, vy: mapper.visH * ny, scaleFactor: 1 });
      }

      if (wm.kind === 'text' && wm.text.trim()) {
        watermarkedPagesCount += 1;
        for (const pt of centers) {
          await drawCenteredTextStamp(
            wm.text,
            pt.vx,
            pt.vy,
            wm.angleDeg,
            wm.fontChoice,
            wm.bold,
            Math.max(8, wm.fontSizePt * pt.scaleFactor),
            wm.color,
            wm.opacity,
            false
          );
        }
      } else if (wm.kind === 'image' && watermarkLogoImg) {
        watermarkedPagesCount += 1;
        const rawCcwDeg = (((mapper.rot - wm.angleDeg) % 360) + 360) % 360;
        for (const pt of centers) {
          const wPt = mapper.visW * (wm.imageWidthPercent / 100) * pt.scaleFactor;
          const hPt = wPt / Math.max(0.1, wm.imageAspect || 1);
          const centerRaw = mapper.toPdfPt(pt.vx, pt.vy);
          const origin = computeCenteredOrigin(centerRaw.x, centerRaw.y, wPt, hPt, rawCcwDeg);
          page.drawImage(watermarkLogoImg, {
            x: origin.x,
            y: origin.y,
            width: wPt,
            height: hPt,
            opacity: wm.opacity,
            rotate: degrees(rawCcwDeg),
          });
        }
      }
    }

    // 2. Page Numbers Layer
    const pnEntry = pageNumberMap.get(pageNum);
    if (pnEntry) {
      const font = await getFont(options.pageNumbers.fontChoice, options.pageNumbers.bold);
      const estW = canEncodeInFont(font, pnEntry.text)
        ? font.widthOfTextAtSize(pnEntry.text, options.pageNumbers.fontSizePt)
        : pnEntry.text.length * options.pageNumbers.fontSizePt * 0.65;
      const estH = options.pageNumbers.fontSizePt;
      const center = resolveMarginCenterPoint(
        pnEntry.pos,
        mapper.visW,
        mapper.visH,
        options.pageNumbers.marginPt,
        estW,
        estH
      );
      await drawCenteredTextStamp(
        pnEntry.text,
        center.vx,
        center.vy,
        0,
        options.pageNumbers.fontChoice,
        options.pageNumbers.bold,
        options.pageNumbers.fontSizePt,
        options.pageNumbers.color,
        options.pageNumbers.opacity,
        false
      );
    }

    // 3. Legal Bates Stamping Layer
    const batesEntry = batesMap.get(pageNum);
    if (batesEntry) {
      const font = await getFont(options.bates.fontChoice, options.bates.bold);
      const estW = canEncodeInFont(font, batesEntry.text)
        ? font.widthOfTextAtSize(batesEntry.text, options.bates.fontSizePt)
        : batesEntry.text.length * options.bates.fontSizePt * 0.68;
      const estH = options.bates.fontSizePt;
      const extraPad = options.bates.whiteBacking ? 10 : 0;
      const center = resolveMarginCenterPoint(
        batesEntry.pos,
        mapper.visW,
        mapper.visH,
        options.bates.marginPt,
        estW + extraPad,
        estH + (options.bates.whiteBacking ? 7 : 0)
      );
      await drawCenteredTextStamp(
        batesEntry.text,
        center.vx,
        center.vy,
        0,
        options.bates.fontChoice,
        options.bates.bold,
        options.bates.fontSizePt,
        options.bates.color,
        options.bates.opacity,
        options.bates.whiteBacking
      );
    }
  }

  const outBytes = await pdfDoc.save();

  // Render final stamped PDF thumbnails via pdfjs so user confirms Watermark + Numbers + Bates visually
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';
  const renderedOut = await pdfjsLib.getDocument({ data: outBytes.slice(0) }).promise;
  const maxThumbs = Math.min(8, renderedOut.numPages);
  const previewThumbDataUrls: string[] = [];

  for (let p = 1; p <= maxThumbs; p += 1) {
    const pg = await renderedOut.getPage(p);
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

  const batesEntries = Array.from(batesMap.values());
  return {
    pdfBytes: outBytes,
    pageCount: total,
    watermarkedPagesCount,
    numberedPagesCount: pageNumberMap.size,
    batesPagesCount: batesMap.size,
    firstBatesLabel: batesEntries[0]?.text ?? null,
    lastBatesLabel: batesEntries[batesEntries.length - 1]?.text ?? null,
    previewThumbDataUrls,
  };
}
