import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFFont,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';

export type EditorToolMode =
  'select' | 'text' | 'check' | 'cross' | 'dot' | 'date' | 'whiteout' | 'sign';
export type FontChoice = 'sans' | 'serif' | 'mono';

export interface TextAnnotationItem {
  id: string;
  kind: 'text' | 'date';
  pageIndex: number; // 0-based
  normX: number; // 0..1 from visual left
  normY: number; // 0..1 from visual top
  normW: number; // relative box width
  normH: number; // relative box height
  text: string;
  fontSizePt: number;
  fontChoice: FontChoice;
  bold: boolean;
  color: string; // '#RRGGBB'
}

export interface MarkAnnotationItem {
  id: string;
  kind: 'mark';
  markType: 'check' | 'cross' | 'dot';
  pageIndex: number;
  normX: number;
  normY: number;
  normW: number;
  normH: number;
  color: string;
}

export interface WhiteoutAnnotationItem {
  id: string;
  kind: 'whiteout';
  pageIndex: number;
  normX: number;
  normY: number;
  normW: number;
  normH: number;
}

export interface SignatureAnnotationItem {
  id: string;
  kind: 'signature';
  pageIndex: number;
  normX: number;
  normY: number;
  normW: number;
  normH: number;
  dataUrl: string; // transparent PNG data URL
  aspectRatio: number; // width / height
}

export type PdfOverlayItem =
  TextAnnotationItem | MarkAnnotationItem | WhiteoutAnnotationItem | SignatureAnnotationItem;

export interface SavedSignatureAsset {
  id: string;
  label: string;
  dataUrl: string;
  aspectRatio: number;
}

export interface AcroFormFieldDescriptor {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown' | 'radio';
  value: string | boolean;
  options?: string[];
}

export interface RenderedPdfPageInfo {
  pageIndex: number;
  pageNumber: number;
  visualWidthPt: number;
  visualHeightPt: number;
  previewDataUrl: string;
}

export interface LoadedPdfDocumentData {
  fileName: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  pages: RenderedPdfPageInfo[];
  acroFormFields: AcroFormFieldDescriptor[];
}

const WINANSI_SPECIAL_SET = new Set<number>([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152,
  0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a,
  0x0153, 0x017e, 0x0178,
]);

function normalizeTypography(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u00A0\u2002\u2003\u2009\u202F]/g, ' ')
    .replace(/[\u2010\u2011\u2012\u2212]/g, '-');
}

function isWinAnsiString(text: string): boolean {
  const norm = normalizeTypography(text);
  for (const ch of norm) {
    const code = ch.codePointAt(0);
    if (code === undefined) continue;
    if (code === 0x09 || code === 0x0a || code === 0x0d) continue;
    if (code >= 0x20 && code <= 0x7e) continue;
    if (code >= 0xa0 && code <= 0xff) continue;
    if (WINANSI_SPECIAL_SET.has(code)) continue;
    return false;
  }
  return true;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [0.07, 0.09, 0.15];
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function loadPdfForSigning(file: File): Promise<LoadedPdfDocumentData> {
  const rawBuf = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(rawBuf);

  // Extract interactive AcroForm fields (if any) safely
  const acroFormFields: AcroFormFieldDescriptor[] = [];
  try {
    const libDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const form = libDoc.getForm();
    for (const field of form.getFields()) {
      const name = field.getName();
      if (field instanceof PDFTextField) {
        let val = '';
        try {
          val = field.getText() || '';
        } catch {
          val = '';
        }
        acroFormFields.push({ name, type: 'text', value: val });
      } else if (field instanceof PDFCheckBox) {
        let checked = false;
        try {
          checked = field.isChecked();
        } catch {
          checked = false;
        }
        acroFormFields.push({ name, type: 'checkbox', value: checked });
      } else if (field instanceof PDFDropdown) {
        let selected = '';
        let opts: string[] = [];
        try {
          opts = field.getOptions();
          selected = field.getSelected()[0] || '';
        } catch {
          opts = [];
        }
        acroFormFields.push({ name, type: 'dropdown', value: selected, options: opts });
      } else if (field instanceof PDFRadioGroup) {
        let selected = '';
        let opts: string[] = [];
        try {
          opts = field.getOptions();
          selected = field.getSelected() || '';
        } catch {
          opts = [];
        }
        acroFormFields.push({ name, type: 'radio', value: selected, options: opts });
      }
    }
  } catch {
    // Ignore AcroForm extraction errors on flat or non-standard PDFs
  }

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const pages: RenderedPdfPageInfo[] = [];

  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderScale = baseViewport.width > 800 ? 1.5 : 2.0;
    const viewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      pages.push({
        pageIndex: i - 1,
        pageNumber: i,
        visualWidthPt: baseViewport.width,
        visualHeightPt: baseViewport.height,
        previewDataUrl: canvas.toDataURL('image/jpeg', 0.9),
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
    acroFormFields,
  };
}

export function cropCanvasSignatureToPng(sourceCanvas: HTMLCanvasElement): {
  dataUrl: string;
  aspectRatio: number;
} | null {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx || w === 0 || h === 0) return null;

  const imgData = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const alpha = imgData[(y * w + x) * 4 + 3];
      if (alpha > 8) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;

  const pad = 10;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;
  outCtx.drawImage(sourceCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    aspectRatio: cropW / Math.max(1, cropH),
  };
}

export function renderTypedSignatureToPng(
  fullName: string,
  styleIndex: number,
  inkColor: string
): { dataUrl: string; aspectRatio: number } | null {
  const clean = fullName.trim();
  if (!clean) return null;

  const styles = [
    'italic 64px "Brush Script MT", "Segoe Script", "Apple Chancery", cursive',
    'italic 58px "Snell Roundhand", "Lucida Handwriting", "Comic Sans MS", cursive',
    'italic 600 56px "Georgia", "Palatino Linotype", "Times New Roman", serif',
    '600 54px "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  ];
  const fontSpec = styles[styleIndex % styles.length];

  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontSpec;
  ctx.fillStyle = inkColor;
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, 24, canvas.height / 2);

  return cropCanvasSignatureToPng(canvas);
}

export async function removeSignaturePaperBackground(
  file: File,
  stripWhiteBg: boolean
): Promise<{ dataUrl: string; aspectRatio: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid signature image'));
      el.src = url;
    });

    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 300) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 120) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.drawImage(img, 0, 0, w, h);

    if (stripWhiteBg) {
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum > 205) {
          d[i + 3] = 0;
        } else if (lum > 165) {
          d[i + 3] = Math.round(((205 - lum) / 40) * 255);
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const cropped = cropCanvasSignatureToPng(canvas);
    if (cropped) return cropped;
    return { dataUrl: canvas.toDataURL('image/png'), aspectRatio: w / h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderUnicodeTextLabelToPng(
  text: string,
  fontSizePt: number,
  fontChoice: FontChoice,
  bold: boolean,
  color: string,
  maxWidthPt: number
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
  const lineH = fontSizePt * 1.25;
  let longest = 20;
  for (const l of lines) {
    const wPt = mCtx.measureText(l).width / scale;
    if (wPt > longest) longest = wPt;
  }

  const widthPt = Math.min(Math.max(longest + 4, 24), Math.max(maxWidthPt, longest + 4));
  const heightPt = Math.max(lineH, lines.length * lineH + 4);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(4, Math.ceil(widthPt * scale));
  canvas.height = Math.max(4, Math.ceil(heightPt * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontCss;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';

  lines.forEach((l, idx) => {
    ctx.fillText(l, 2, idx * lineH * scale + 2);
  });

  const dataUrl = canvas.toDataURL('image/png');
  return {
    bytes: dataUrlToUint8Array(dataUrl),
    widthPt,
    heightPt,
  };
}

function createRotMapper(
  box: { x: number; y: number; width: number; height: number },
  rotAngle: number
) {
  const rot = ((rotAngle % 360) + 360) % 360;
  const normalizedRot: 0 | 90 | 180 | 270 =
    rot === 90 ? 90 : rot === 180 ? 180 : rot === 270 ? 270 : 0;
  const visW = normalizedRot === 90 || normalizedRot === 270 ? box.height : box.width;
  const visH = normalizedRot === 90 || normalizedRot === 270 ? box.width : box.height;

  const toPdfPt = (normX: number, normY: number): { x: number; y: number } => {
    const vx = normX * visW;
    const vy = normY * visH;
    if (normalizedRot === 90) {
      return { x: box.x + vy, y: box.y + vx };
    }
    if (normalizedRot === 180) {
      return { x: box.x + box.width - vx, y: box.y + vy };
    }
    if (normalizedRot === 270) {
      return { x: box.x + box.width - vy, y: box.y + box.height - vx };
    }
    return { x: box.x + vx, y: box.y + box.height - vy };
  };

  return { rot: normalizedRot, visW, visH, toPdfPt };
}

export async function exportFilledAndSignedPdf(
  originalBytes: Uint8Array,
  overlays: PdfOverlayItem[],
  acroValues: Record<string, string | boolean>,
  flattenFinalPdf: boolean
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(originalBytes, { ignoreEncryption: true });

  // 1. Apply any edited native AcroForm values
  try {
    const form = pdfDoc.getForm();
    const fields = form.getFields();
    if (fields.length > 0) {
      for (const field of fields) {
        const name = field.getName();
        if (!(name in acroValues)) continue;
        const nextVal = acroValues[name];
        try {
          if (field instanceof PDFTextField && typeof nextVal === 'string') {
            field.setText(nextVal);
          } else if (field instanceof PDFCheckBox && typeof nextVal === 'boolean') {
            if (nextVal) field.check();
            else field.uncheck();
          } else if (field instanceof PDFDropdown && typeof nextVal === 'string' && nextVal) {
            field.select(nextVal);
          } else if (field instanceof PDFRadioGroup && typeof nextVal === 'string' && nextVal) {
            field.select(nextVal);
          }
        } catch {
          // Ignore individual field errors cleanly
        }
      }
      if (flattenFinalPdf) {
        try {
          form.flatten();
        } catch {
          // Keep overlays intact even if quirky PDF cannot flatten widgets
        }
      }
    }
  } catch {
    // No AcroForm dictionary
  }

  const fontCache = new Map<string, PDFFont>();
  const getFont = async (choice: FontChoice, bold: boolean): Promise<PDFFont> => {
    const key = `${choice}:${bold ? 'b' : 'r'}`;
    const cached = fontCache.get(key);
    if (cached) return cached;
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
    const f = await pdfDoc.embedFont(std);
    fontCache.set(key, f);
    return f;
  };

  const pngImageCache = new Map<string, Awaited<ReturnType<PDFDocument['embedPng']>>>();
  const pdfPages = pdfDoc.getPages();

  // Draw whiteouts first so text/signatures placed on top stay crisp
  const sortedOverlays = [...overlays].sort((a, b) => {
    if (a.kind === 'whiteout' && b.kind !== 'whiteout') return -1;
    if (a.kind !== 'whiteout' && b.kind === 'whiteout') return 1;
    return 0;
  });

  for (const item of sortedOverlays) {
    const page = pdfPages[item.pageIndex];
    if (!page) continue;

    let box: { x: number; y: number; width: number; height: number };
    try {
      box = page.getCropBox();
    } catch {
      box = page.getMediaBox();
    }
    const mapper = createRotMapper(box, page.getRotation().angle);

    if (item.kind === 'whiteout') {
      const bl = mapper.toPdfPt(item.normX, item.normY + item.normH);
      page.drawRectangle({
        x: bl.x,
        y: bl.y,
        width: mapper.visW * item.normW,
        height: mapper.visH * item.normH,
        color: rgb(1, 1, 1),
        rotate: degrees(mapper.rot),
      });
      continue;
    }

    if (item.kind === 'signature') {
      let embedded = pngImageCache.get(item.dataUrl);
      if (!embedded) {
        embedded = await pdfDoc.embedPng(dataUrlToUint8Array(item.dataUrl));
        pngImageCache.set(item.dataUrl, embedded);
      }
      const bl = mapper.toPdfPt(item.normX, item.normY + item.normH);
      page.drawImage(embedded, {
        x: bl.x,
        y: bl.y,
        width: mapper.visW * item.normW,
        height: mapper.visH * item.normH,
        rotate: degrees(mapper.rot),
      });
      continue;
    }

    if (item.kind === 'mark') {
      const [mr, mg, mb] = hexToRgb(item.color);
      const col = rgb(mr, mg, mb);
      const stroke = Math.max(1.6, Math.min(4, mapper.visW * item.normW * 0.13));

      if (item.markType === 'check') {
        const p1 = mapper.toPdfPt(item.normX + item.normW * 0.18, item.normY + item.normH * 0.54);
        const p2 = mapper.toPdfPt(item.normX + item.normW * 0.42, item.normY + item.normH * 0.8);
        const p3 = mapper.toPdfPt(item.normX + item.normW * 0.86, item.normY + item.normH * 0.22);
        page.drawLine({ start: p1, end: p2, thickness: stroke, color: col });
        page.drawLine({ start: p2, end: p3, thickness: stroke, color: col });
      } else if (item.markType === 'cross') {
        const a1 = mapper.toPdfPt(item.normX + item.normW * 0.2, item.normY + item.normH * 0.2);
        const a2 = mapper.toPdfPt(item.normX + item.normW * 0.8, item.normY + item.normH * 0.8);
        const b1 = mapper.toPdfPt(item.normX + item.normW * 0.8, item.normY + item.normH * 0.2);
        const b2 = mapper.toPdfPt(item.normX + item.normW * 0.2, item.normY + item.normH * 0.8);
        page.drawLine({ start: a1, end: a2, thickness: stroke, color: col });
        page.drawLine({ start: b1, end: b2, thickness: stroke, color: col });
      } else {
        const c = mapper.toPdfPt(item.normX + item.normW * 0.5, item.normY + item.normH * 0.5);
        const radius = Math.max(2.5, mapper.visW * item.normW * 0.34);
        page.drawCircle({ x: c.x, y: c.y, size: radius, color: col });
      }
      continue;
    }

    if (item.kind === 'text' || item.kind === 'date') {
      const cleanText = item.text;
      if (!cleanText.trim()) continue;
      const [tr, tg, tb] = hexToRgb(item.color);

      if (isWinAnsiString(cleanText)) {
        const font = await getFont(item.fontChoice, item.bold);
        const lines = normalizeTypography(cleanText).split(/\r?\n/);
        const lineHeightPt = item.fontSizePt * 1.25;

        lines.forEach((line, idx) => {
          if (!line) return;
          const baselineNormY =
            item.normY + (item.fontSizePt * 0.92 + idx * lineHeightPt) / Math.max(1, mapper.visH);
          const pt = mapper.toPdfPt(item.normX, baselineNormY);
          page.drawText(line, {
            x: pt.x,
            y: pt.y,
            size: item.fontSizePt,
            font,
            color: rgb(tr, tg, tb),
            rotate: degrees(mapper.rot),
          });
        });
      } else {
        const rendered = renderUnicodeTextLabelToPng(
          cleanText,
          item.fontSizePt,
          item.fontChoice,
          item.bold,
          item.color,
          mapper.visW * Math.max(0.25, item.normW)
        );
        if (rendered) {
          const imgObj = await pdfDoc.embedPng(rendered.bytes);
          const normBottomY = item.normY + rendered.heightPt / Math.max(1, mapper.visH);
          const bl = mapper.toPdfPt(item.normX, normBottomY);
          page.drawImage(imgObj, {
            x: bl.x,
            y: bl.y,
            width: rendered.widthPt,
            height: rendered.heightPt,
            rotate: degrees(mapper.rot),
          });
        }
      }
    }
  }

  return pdfDoc.save();
}
