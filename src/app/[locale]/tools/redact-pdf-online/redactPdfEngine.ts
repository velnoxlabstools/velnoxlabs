import { PDFDocument } from 'pdf-lib';

export type RedactBoxStyle = 'black' | 'white' | 'gray';
export type RedactExportScope = 'marked-pages' | 'all-pages';
export type SensitivePatternPreset = 'email' | 'ssn' | 'phone' | 'card';

export interface RedactionBoxItem {
  id: string;
  pageIndex: number; // 0-based
  normX: number; // 0..1 visual left
  normY: number; // 0..1 visual top
  normW: number;
  normH: number;
  source: 'manual' | 'search' | 'preset';
  matchedLabel?: string;
}

export interface TextSpanBox {
  str: string;
  normLeft: number;
  normRight: number;
  normTop: number;
  normBottom: number;
}

export interface VisualTextLine {
  pageIndex: number;
  fullText: string;
  fragments: {
    startIdx: number;
    endIdx: number;
    normLeft: number;
    normRight: number;
    normTop: number;
    normBottom: number;
  }[];
}

export interface RenderedRedactPage {
  pageIndex: number;
  pageNumber: number;
  visualWidthPt: number;
  visualHeightPt: number;
  previewDataUrl: string;
  lines: VisualTextLine[];
}

export interface LoadedRedactDocument {
  fileName: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  pages: RenderedRedactPage[];
  hasSelectableText: boolean;
}

export interface ExportRedactOptions {
  boxColor: RedactBoxStyle;
  stampLabel: string; // e.g. 'REDACTED' or ''
  exportScope: RedactExportScope;
  stripMetadata: boolean;
  dpiScale?: number; // default 2.2
  onProgress?: (current: number, total: number) => void;
}

export interface ExportRedactResult {
  pdfBytes: Uint8Array;
  redactedPagesCount: number;
  totalPagesCount: number;
  boxesAppliedCount: number;
}

const BOX_HEX: Record<RedactBoxStyle, { fill: string; text: string }> = {
  black: { fill: '#000000', text: '#FFFFFF' },
  white: { fill: '#FFFFFF', text: '#475569' },
  gray: { fill: '#334155', text: '#F8FAFC' },
};

const PATTERN_REGEX: Record<SensitivePatternPreset, RegExp> = {
  email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  ssn: /\b\d{3}[-\s]\d{2}[-\s]\d{4}\b/g,
  phone: /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g,
  card: /\b(?:\d[ -]?){12,18}\d\b/g,
};

function makeBoxId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildVisualLines(spanBoxes: TextSpanBox[], pageIndex: number): VisualTextLine[] {
  if (spanBoxes.length === 0) return [];
  const sorted = [...spanBoxes].sort((a, b) => {
    const midA = (a.normTop + a.normBottom) / 2;
    const midB = (b.normTop + b.normBottom) / 2;
    if (Math.abs(midA - midB) > 0.008) return midA - midB;
    return a.normLeft - b.normLeft;
  });

  const rows: TextSpanBox[][] = [];
  for (const sp of sorted) {
    const spMid = (sp.normTop + sp.normBottom) / 2;
    const spH = Math.max(0.008, sp.normBottom - sp.normTop);
    const lastRow = rows[rows.length - 1];
    if (!lastRow) {
      rows.push([sp]);
      continue;
    }
    const rowMid =
      lastRow.reduce((acc, item) => acc + (item.normTop + item.normBottom) / 2, 0) / lastRow.length;
    if (Math.abs(spMid - rowMid) <= Math.max(0.01, spH * 0.6)) {
      lastRow.push(sp);
    } else {
      rows.push([sp]);
    }
  }

  return rows.map((row) => {
    row.sort((a, b) => a.normLeft - b.normLeft);
    let fullText = '';
    const fragments: VisualTextLine['fragments'] = [];
    let prevRight = row[0].normLeft;

    for (const sp of row) {
      if (
        fullText &&
        sp.normLeft - prevRight > 0.004 &&
        !fullText.endsWith(' ') &&
        !sp.str.startsWith(' ')
      ) {
        fullText += ' ';
      }
      const startIdx = fullText.length;
      fullText += sp.str;
      const endIdx = fullText.length;
      fragments.push({
        startIdx,
        endIdx,
        normLeft: sp.normLeft,
        normRight: sp.normRight,
        normTop: sp.normTop,
        normBottom: sp.normBottom,
      });
      prevRight = Math.max(prevRight, sp.normRight);
    }

    return { pageIndex, fullText, fragments };
  });
}

export async function loadPdfForRedaction(file: File): Promise<LoadedRedactDocument> {
  const buf = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(buf);

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const pages: RenderedRedactPage[] = [];
  let hasSelectableText = false;

  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderScale = baseVp.width > 800 ? 1.5 : 2.0;
    const viewport = page.getViewport({ scale: renderScale });

    const textContent = await page.getTextContent();
    const spanBoxes: TextSpanBox[] = [];

    for (const item of textContent.items) {
      if (!('str' in item) || typeof item.str !== 'string' || !item.str) continue;
      hasSelectableText = true;
      const itemTransform = item.transform as number[];
      const tx = pdfjsLib.Util.transform(baseVp.transform, itemTransform) as number[];
      const baseX = tx[4] ?? 0;
      const baseY = tx[5] ?? 0;
      const fontH = Math.max(
        6,
        Math.hypot(tx[2] ?? 0, tx[3] ?? 0) || Math.hypot(tx[0] ?? 0, tx[1] ?? 0) || 11
      );
      const itemW = Math.max(
        4,
        typeof item.width === 'number' ? item.width : fontH * item.str.length * 0.5
      );

      const normLeft = Math.max(0, Math.min(1, baseX / Math.max(1, baseVp.width)));
      const normRight = Math.max(
        normLeft + 0.002,
        Math.min(1, (baseX + itemW) / Math.max(1, baseVp.width))
      );
      const normTop = Math.max(0, Math.min(1, (baseY - fontH * 0.92) / Math.max(1, baseVp.height)));
      const normBottom = Math.max(
        normTop + 0.004,
        Math.min(1, (baseY + fontH * 0.25) / Math.max(1, baseVp.height))
      );

      spanBoxes.push({
        str: item.str,
        normLeft,
        normRight,
        normTop,
        normBottom,
      });
    }

    const lines = buildVisualLines(spanBoxes, i - 1);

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
        visualWidthPt: baseVp.width,
        visualHeightPt: baseVp.height,
        previewDataUrl: canvas.toDataURL('image/jpeg', 0.9),
        lines,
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
    hasSelectableText,
  };
}

function findBoxesInLine(
  line: VisualTextLine,
  matcher: RegExp,
  source: 'search' | 'preset'
): RedactionBoxItem[] {
  const results: RedactionBoxItem[] = [];
  matcher.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = matcher.exec(line.fullText)) !== null) {
    if (!m[0]) break;
    const matchStart = m.index;
    const matchEnd = m.index + m[0].length;

    let minLeft = 1;
    let maxRight = 0;
    let minTop = 1;
    let maxBottom = 0;
    let hitAny = false;

    for (const frag of line.fragments) {
      if (frag.endIdx <= matchStart || frag.startIdx >= matchEnd) continue;
      const fragLen = Math.max(1, frag.endIdx - frag.startIdx);
      const overlapStart = Math.max(matchStart, frag.startIdx) - frag.startIdx;
      const overlapEnd = Math.min(matchEnd, frag.endIdx) - frag.startIdx;

      const fragW = frag.normRight - frag.normLeft;
      const segLeft = frag.normLeft + (overlapStart / fragLen) * fragW;
      const segRight = frag.normLeft + (overlapEnd / fragLen) * fragW;

      minLeft = Math.min(minLeft, segLeft);
      maxRight = Math.max(maxRight, segRight);
      minTop = Math.min(minTop, frag.normTop);
      maxBottom = Math.max(maxBottom, frag.normBottom);
      hitAny = true;
    }

    if (hitAny && maxRight > minLeft) {
      const padX = 0.004;
      const padY = 0.0025;
      const normX = Math.max(0, minLeft - padX);
      const normY = Math.max(0, minTop - padY);
      const normW = Math.min(1 - normX, maxRight - minLeft + padX * 2);
      const normH = Math.min(1 - normY, maxBottom - minTop + padY * 2);

      results.push({
        id: makeBoxId('red'),
        pageIndex: line.pageIndex,
        normX,
        normY,
        normW: Math.max(0.015, normW),
        normH: Math.max(0.014, normH),
        source,
        matchedLabel: m[0],
      });
    }
  }

  return results;
}

export function findSearchRedactionBoxes(
  doc: LoadedRedactDocument,
  query: string,
  caseSensitive: boolean
): RedactionBoxItem[] {
  const clean = query.trim();
  if (!clean) return [];
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const flags = caseSensitive ? 'g' : 'gi';
  const out: RedactionBoxItem[] = [];

  for (const pg of doc.pages) {
    for (const line of pg.lines) {
      const re = new RegExp(escaped, flags);
      out.push(...findBoxesInLine(line, re, 'search'));
    }
  }
  return out;
}

export function findPresetRedactionBoxes(
  doc: LoadedRedactDocument,
  preset: SensitivePatternPreset
): RedactionBoxItem[] {
  const baseRe = PATTERN_REGEX[preset];
  const out: RedactionBoxItem[] = [];

  for (const pg of doc.pages) {
    for (const line of pg.lines) {
      const re = new RegExp(baseRe.source, baseRe.flags);
      out.push(...findBoxesInLine(line, re, 'preset'));
    }
  }
  return out;
}

export async function exportPermanentlyRedactedPdf(
  docData: LoadedRedactDocument,
  boxes: RedactionBoxItem[],
  options: ExportRedactOptions
): Promise<ExportRedactResult> {
  const dpiScale = options.dpiScale ?? 2.2;
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const srcJsDoc = await pdfjsLib.getDocument({ data: docData.pdfBytes.slice(0) }).promise;
  const srcLibDoc = await PDFDocument.load(docData.pdfBytes, { ignoreEncryption: true });
  const outPdf = await PDFDocument.create();

  const total = docData.pageCount;
  const colors = BOX_HEX[options.boxColor];
  let redactedPagesCount = 0;

  for (let i = 0; i < total; i += 1) {
    options.onProgress?.(i + 1, total);
    const pageBoxes = boxes.filter((b) => b.pageIndex === i);
    const shouldBurnPixels = options.exportScope === 'all-pages' || pageBoxes.length > 0;

    if (!shouldBurnPixels) {
      const [copied] = await outPdf.copyPages(srcLibDoc, [i]);
      outPdf.addPage(copied);
      continue;
    }

    if (pageBoxes.length > 0) redactedPagesCount += 1;

    const jsPage = await srcJsDoc.getPage(i + 1);
    const baseVp = jsPage.getViewport({ scale: 1 });
    const hiVp = jsPage.getViewport({ scale: dpiScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(hiVp.width));
    canvas.height = Math.max(1, Math.round(hiVp.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await jsPage.render({ canvasContext: ctx, viewport: hiVp, canvas }).promise;

    // Permanently overwrite underlying image pixels with solid redaction bars
    for (const box of pageBoxes) {
      const rx = Math.floor(box.normX * canvas.width);
      const ry = Math.floor(box.normY * canvas.height);
      const rw = Math.max(4, Math.ceil(box.normW * canvas.width));
      const rh = Math.max(4, Math.ceil(box.normH * canvas.height));

      ctx.fillStyle = colors.fill;
      ctx.fillRect(rx, ry, rw, rh);

      if (options.boxColor === 'white') {
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx + 1, ry + 1, Math.max(2, rw - 2), Math.max(2, rh - 2));
      }

      const label = options.stampLabel.trim();
      if (label && rw >= 36 && rh >= 14) {
        const fontPx = Math.max(
          8,
          Math.min(20, Math.floor(rh * 0.52), Math.floor((rw / Math.max(1, label.length)) * 1.15))
        );
        ctx.font = `700 ${fontPx}px Arial, Helvetica, sans-serif`;
        ctx.fillStyle = colors.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, rx + rw / 2, ry + rh / 2, rw - 6);
      }
    }

    const jpgBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.93)
    );
    canvas.width = 0;
    canvas.height = 0;

    if (!jpgBlob) throw new Error('JPEG encoding failed');
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const jpgImg = await outPdf.embedJpg(jpgBytes);

    const outPage = outPdf.addPage([baseVp.width, baseVp.height]);
    outPage.drawImage(jpgImg, {
      x: 0,
      y: 0,
      width: baseVp.width,
      height: baseVp.height,
    });
  }

  if (options.stripMetadata) {
    outPdf.setTitle('');
    outPdf.setAuthor('');
    outPdf.setSubject('');
    outPdf.setKeywords([]);
    outPdf.setCreator('');
    outPdf.setProducer('');
  }

  const outBytes = await outPdf.save();
  return {
    pdfBytes: outBytes,
    redactedPagesCount,
    totalPagesCount: total,
    boxesAppliedCount: boxes.length,
  };
}
