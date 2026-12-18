import JSZip from 'jszip';
import { PDFDocument, PDFFont, PDFImage, PDFPage, PDFString, StandardFonts, rgb } from 'pdf-lib';

export type PaperSizeOption = 'letter' | 'a4' | 'legal';
export type MarginPreset = 'normal' | 'narrow' | 'wide';
export type FontPreset = 'sans' | 'serif' | 'mono';
export type PdfEngineMode = 'auto' | 'vector' | 'visual';
export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type ParagraphKind = 'title' | 'subtitle' | 'h1' | 'h2' | 'h3' | 'h4' | 'list' | 'body';

export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string; // '#RRGGBB'
  highlight?: string; // '#RRGGBB'
  fontSizePt?: number;
  linkUrl?: string;
}

export interface EmbeddedImageData {
  id: string;
  bytes: Uint8Array;
  mime: 'image/png' | 'image/jpeg';
  widthPt: number;
  heightPt: number;
}

export interface ParagraphBlock {
  type: 'paragraph';
  kind: ParagraphKind;
  runs: TextRun[];
  align: TextAlign;
  indentPt: number;
  hangingPt: number;
  listMarker?: string;
  spaceBeforePt: number;
  spaceAfterPt: number;
  lineHeightMult: number;
  borderBottomColor?: string;
  bgFillColor?: string;
  pageBreakBefore?: boolean;
  image?: EmbeddedImageData;
}

export interface TableCellBlock {
  colSpan: number;
  bgFillColor?: string;
  paragraphs: ParagraphBlock[];
}

export interface TableRowBlock {
  isHeader: boolean;
  cells: TableCellBlock[];
}

export interface TableBlock {
  type: 'table';
  colWidthsRatio: number[];
  rows: TableRowBlock[];
}

export interface PageBreakBlock {
  type: 'pageBreak';
}

export type DocumentBlock = ParagraphBlock | TableBlock | PageBreakBlock;

export interface ParsedWordDocument {
  fileName: string;
  formatLabel: 'DOCX' | 'RTF' | 'HTML/Word' | 'TXT';
  blocks: DocumentBlock[];
  paragraphCount: number;
  wordCount: number;
  tableCount: number;
  imageCount: number;
  requiresVisualEngine: boolean;
}

export interface PdfConvertOptions {
  paperSize: PaperSizeOption;
  marginPreset: MarginPreset;
  fontPreset: FontPreset;
  engineMode: PdfEngineMode;
  includePageNumbers: boolean;
  baseFontScale?: number;
}

export interface GeneratedPdfResult {
  pdfBytes: Uint8Array;
  pageCount: number;
  usedEngine: 'vector' | 'visual';
  autoSwitchedForUnicode: boolean;
}

export interface PagePreviewThumbnail {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

const PAPER_DIMENSIONS: Record<PaperSizeOption, { width: number; height: number }> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
  legal: { width: 612, height: 1008 },
};

const MARGIN_POINTS: Record<MarginPreset, number> = {
  narrow: 36,
  normal: 54,
  wide: 72,
};

const HIGHLIGHT_COLOR_MAP: Record<string, string> = {
  yellow: '#FEF08A',
  green: '#BBF7D0',
  cyan: '#A5F3FC',
  magenta: '#F5D0FE',
  blue: '#BFDBFE',
  red: '#FECACA',
  darkBlue: '#93C5FD',
  darkCyan: '#67E8F9',
  darkGreen: '#86EFAC',
  darkMagenta: '#E9D5FF',
  darkRed: '#FCA5A5',
  darkYellow: '#FDE047',
  darkGray: '#D1D5DB',
  lightGray: '#E5E7EB',
};

const KIND_DEFAULTS: Record<
  ParagraphKind,
  { sizePt: number; bold: boolean; italic: boolean; spaceBefore: number; spaceAfter: number }
> = {
  title: { sizePt: 22, bold: true, italic: false, spaceBefore: 4, spaceAfter: 10 },
  subtitle: { sizePt: 13.5, bold: false, italic: true, spaceBefore: 0, spaceAfter: 10 },
  h1: { sizePt: 17, bold: true, italic: false, spaceBefore: 12, spaceAfter: 6 },
  h2: { sizePt: 14, bold: true, italic: false, spaceBefore: 10, spaceAfter: 5 },
  h3: { sizePt: 12, bold: true, italic: false, spaceBefore: 8, spaceAfter: 4 },
  h4: { sizePt: 11, bold: true, italic: false, spaceBefore: 6, spaceAfter: 3 },
  list: { sizePt: 10.5, bold: false, italic: false, spaceBefore: 1, spaceAfter: 3.5 },
  body: { sizePt: 10.5, bold: false, italic: false, spaceBefore: 0, spaceAfter: 5.5 },
};

// WinAnsi (Windows-1252) extended codepoints mapped from Unicode
const WINANSI_SPECIAL_SET = new Set<number>([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152,
  0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a,
  0x0153, 0x017e, 0x0178,
]);

function normalizeTypographyForWinAnsi(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u00A0\u2002\u2003\u2007\u2009\u202F]/g, ' ')
    .replace(/[\u2010\u2011\u2012\u2212]/g, '-')
    .replace(/[\u25AA\u25AB\u25CF\u25CB\u25E6\u2219\u2023\u2043]/g, '•')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-');
}

function isWinAnsiChar(ch: string): boolean {
  const code = ch.codePointAt(0);
  if (code === undefined) return true;
  if (code === 0x09 || code === 0x0a || code === 0x0d) return true;
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0xa0 && code <= 0xff) return true;
  return WINANSI_SPECIAL_SET.has(code);
}

function hasNonWinAnsiGlyphs(blocks: DocumentBlock[]): boolean {
  const checkRuns = (runs: TextRun[]) => {
    for (const run of runs) {
      const normalized = normalizeTypographyForWinAnsi(run.text);
      for (const ch of normalized) {
        if (!isWinAnsiChar(ch)) return true;
      }
    }
    return false;
  };

  for (const b of blocks) {
    if (b.type === 'paragraph') {
      if (checkRuns(b.runs)) return true;
    } else if (b.type === 'table') {
      for (const row of b.rows) {
        for (const cell of row.cells) {
          for (const p of cell.paragraphs) {
            if (checkRuns(p.runs)) return true;
          }
        }
      }
    }
  }
  return false;
}

function sanitizeHexColor(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return undefined;
  if (cleaned.toUpperCase() === 'AUTO') return undefined;
  return `#${cleaned.toUpperCase()}`;
}

function hexToRgbTuple(
  hex: string | undefined,
  fallback: [number, number, number]
): [number, number, number] {
  if (!hex) return fallback;
  const clean = hex.replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function getAttr(el: Element, localName: string): string | null {
  for (let i = 0; i < el.attributes.length; i += 1) {
    const attr = el.attributes[i];
    const colonIdx = attr.name.indexOf(':');
    const bare = colonIdx >= 0 ? attr.name.slice(colonIdx + 1) : attr.name;
    if (bare === localName) return attr.value;
  }
  return null;
}

function directChildren(parent: Element, localName: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.children.length; i += 1) {
    const child = parent.children[i];
    if (child.localName === localName) out.push(child);
  }
  return out;
}

function firstDirectChild(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.children.length; i += 1) {
    const child = parent.children[i];
    if (child.localName === localName) return child;
  }
  return null;
}

function findDescendants(root: Element, localName: string): Element[] {
  const out: Element[] = [];
  const walk = (node: Element) => {
    for (let i = 0; i < node.children.length; i += 1) {
      const ch = node.children[i];
      if (ch.localName === localName) out.push(ch);
      walk(ch);
    }
  };
  walk(root);
  return out;
}

function parseBoolFlag(el: Element | null): boolean | undefined {
  if (!el) return undefined;
  const val = getAttr(el, 'val');
  if (val === '0' || val === 'false' || val === 'off') return false;
  return true;
}

interface StyleDef {
  id: string;
  basedOn?: string;
  kindHint?: ParagraphKind;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: TextAlign;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
}

function inferHeadingKind(styleNameOrId: string): ParagraphKind | undefined {
  const norm = styleNameOrId.toLowerCase().replace(/[\s_-]+/g, '');
  if (norm === 'title') return 'title';
  if (norm === 'subtitle') return 'subtitle';
  if (norm === 'heading1' || norm === 'h1' || norm === 'berschrift1' || norm === 'titre1')
    return 'h1';
  if (norm === 'heading2' || norm === 'h2' || norm === 'berschrift2' || norm === 'titre2')
    return 'h2';
  if (norm === 'heading3' || norm === 'h3' || norm === 'berschrift3' || norm === 'titre3')
    return 'h3';
  if (norm === 'heading4' || norm === 'h4' || norm === 'heading5' || norm === 'heading6')
    return 'h4';
  if (norm === 'listparagraph') return 'list';
  return undefined;
}

function parseAlign(val: string | null): TextAlign | undefined {
  if (!val) return undefined;
  const lower = val.toLowerCase();
  if (lower === 'center') return 'center';
  if (lower === 'right' || lower === 'end') return 'right';
  if (lower === 'both' || lower === 'distribute') return 'justify';
  if (lower === 'left' || lower === 'start') return 'left';
  return undefined;
}

function parseStylesXml(xmlText: string | null): Map<string, StyleDef> {
  const map = new Map<string, StyleDef>();
  if (!xmlText) return map;
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const styleNodes = findDescendants(doc.documentElement, 'style');

  for (const st of styleNodes) {
    const styleId = getAttr(st, 'styleId');
    if (!styleId) continue;

    const nameEl = firstDirectChild(st, 'name');
    const styleName = (nameEl && getAttr(nameEl, 'val')) || styleId;
    const basedOnEl = firstDirectChild(st, 'basedOn');
    const basedOn = basedOnEl ? (getAttr(basedOnEl, 'val') ?? undefined) : undefined;

    const pPr = firstDirectChild(st, 'pPr');
    const rPr = firstDirectChild(st, 'rPr');

    let align: TextAlign | undefined;
    let spaceBeforePt: number | undefined;
    let spaceAfterPt: number | undefined;

    if (pPr) {
      const jc = firstDirectChild(pPr, 'jc');
      if (jc) align = parseAlign(getAttr(jc, 'val'));
      const sp = firstDirectChild(pPr, 'spacing');
      if (sp) {
        const sb = getAttr(sp, 'before');
        const sa = getAttr(sp, 'after');
        if (sb && !Number.isNaN(Number(sb))) spaceBeforePt = Number(sb) / 20;
        if (sa && !Number.isNaN(Number(sa))) spaceAfterPt = Number(sa) / 20;
      }
    }

    let fontSizePt: number | undefined;
    let bold: boolean | undefined;
    let italic: boolean | undefined;
    let color: string | undefined;

    if (rPr) {
      const sz = firstDirectChild(rPr, 'sz');
      const szVal = sz ? Number(getAttr(sz, 'val')) : NaN;
      if (!Number.isNaN(szVal) && szVal > 0) fontSizePt = szVal / 2;

      const b = parseBoolFlag(firstDirectChild(rPr, 'b'));
      if (b !== undefined) bold = b;
      const i = parseBoolFlag(firstDirectChild(rPr, 'i'));
      if (i !== undefined) italic = i;

      const col = firstDirectChild(rPr, 'color');
      color = sanitizeHexColor(col ? getAttr(col, 'val') : null);
    }

    map.set(styleId, {
      id: styleId,
      basedOn,
      kindHint: inferHeadingKind(styleName) ?? inferHeadingKind(styleId),
      fontSizePt,
      bold,
      italic,
      color,
      align,
      spaceBeforePt,
      spaceAfterPt,
    });
  }

  return map;
}

function resolveStyleDef(map: Map<string, StyleDef>, styleId: string | null): StyleDef {
  if (!styleId) return { id: 'Normal' };
  const visited = new Set<string>();
  const chain: StyleDef[] = [];
  let cur: string | undefined = styleId;

  while (cur && !visited.has(cur)) {
    visited.add(cur);
    const def = map.get(cur);
    if (!def) break;
    chain.unshift(def);
    cur = def.basedOn;
  }

  const merged: StyleDef = {
    id: styleId,
    kindHint: inferHeadingKind(styleId),
  };

  for (const s of chain) {
    if (s.kindHint) merged.kindHint = s.kindHint;
    if (s.fontSizePt !== undefined) merged.fontSizePt = s.fontSizePt;
    if (s.bold !== undefined) merged.bold = s.bold;
    if (s.italic !== undefined) merged.italic = s.italic;
    if (s.color !== undefined) merged.color = s.color;
    if (s.align !== undefined) merged.align = s.align;
    if (s.spaceBeforePt !== undefined) merged.spaceBeforePt = s.spaceBeforePt;
    if (s.spaceAfterPt !== undefined) merged.spaceAfterPt = s.spaceAfterPt;
  }

  return merged;
}

interface NumberingLevel {
  numFmt: string;
  lvlText: string;
}

function parseNumberingXml(xmlText: string | null): {
  numToAbstract: Map<string, string>;
  abstractLevels: Map<string, Map<number, NumberingLevel>>;
} {
  const numToAbstract = new Map<string, string>();
  const abstractLevels = new Map<string, Map<number, NumberingLevel>>();
  if (!xmlText) return { numToAbstract, abstractLevels };

  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  for (const abs of findDescendants(doc.documentElement, 'abstractNum')) {
    const absId = getAttr(abs, 'abstractNumId');
    if (!absId) continue;
    const lvls = new Map<number, NumberingLevel>();
    for (const lvl of directChildren(abs, 'lvl')) {
      const ilvl = Number(getAttr(lvl, 'ilvl') ?? '0');
      const numFmtEl = firstDirectChild(lvl, 'numFmt');
      const lvlTextEl = firstDirectChild(lvl, 'lvlText');
      lvls.set(ilvl, {
        numFmt: (numFmtEl && getAttr(numFmtEl, 'val')) || 'bullet',
        lvlText: (lvlTextEl && getAttr(lvlTextEl, 'val')) || '•',
      });
    }
    abstractLevels.set(absId, lvls);
  }

  for (const numEl of findDescendants(doc.documentElement, 'num')) {
    const numId = getAttr(numEl, 'numId');
    const absIdEl = firstDirectChild(numEl, 'abstractNumId');
    const absId = absIdEl ? getAttr(absIdEl, 'val') : null;
    if (numId && absId) numToAbstract.set(numId, absId);
  }

  return { numToAbstract, abstractLevels };
}

function parseRelationships(xmlText: string | null): Map<string, { target: string; type: string }> {
  const rels = new Map<string, { target: string; type: string }>();
  if (!xmlText) return rels;
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  for (const rel of findDescendants(doc.documentElement, 'Relationship')) {
    const id = getAttr(rel, 'Id');
    const target = getAttr(rel, 'Target');
    const type = getAttr(rel, 'Type') || '';
    if (id && target) rels.set(id, { target, type });
  }
  return rels;
}

function formatListNumber(index: number, numFmt: string): string {
  if (numFmt === 'lowerLetter') {
    const idx = ((index - 1) % 26) + 97;
    return `${String.fromCharCode(idx)}.`;
  }
  if (numFmt === 'upperLetter') {
    const idx = ((index - 1) % 26) + 65;
    return `${String.fromCharCode(idx)}.`;
  }
  if (numFmt === 'lowerRoman' || numFmt === 'upperRoman') {
    const numerals: [number, string][] = [
      [1000, 'm'],
      [900, 'cm'],
      [500, 'd'],
      [400, 'cd'],
      [100, 'c'],
      [90, 'xc'],
      [50, 'l'],
      [40, 'xl'],
      [10, 'x'],
      [9, 'ix'],
      [5, 'v'],
      [4, 'iv'],
      [1, 'i'],
    ];
    let n = index;
    let res = '';
    for (const [v, sym] of numerals) {
      while (n >= v) {
        res += sym;
        n -= v;
      }
    }
    return `${numFmt === 'upperRoman' ? res.toUpperCase() : res}.`;
  }
  return `${index}.`;
}

async function normalizeImageBytes(
  rawBytes: Uint8Array,
  ext: string
): Promise<Omit<EmbeddedImageData, 'id'> | null> {
  const lowerExt = ext.toLowerCase();
  if (lowerExt === 'emf' || lowerExt === 'wmf') return null;

  const isPng = lowerExt === 'png';
  const isJpg = lowerExt === 'jpg' || lowerExt === 'jpeg';
  const mimeGuess = isPng
    ? 'image/png'
    : isJpg
      ? 'image/jpeg'
      : lowerExt === 'webp'
        ? 'image/webp'
        : lowerExt === 'gif'
          ? 'image/gif'
          : lowerExt === 'svg'
            ? 'image/svg+xml'
            : 'image/png';

  const blobBuffer = new ArrayBuffer(rawBytes.byteLength);
  new Uint8Array(blobBuffer).set(rawBytes);
  const blob = new Blob([blobBuffer], { type: mimeGuess });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const wPx = Math.max(1, img.naturalWidth || 400);
    const hPx = Math.max(1, img.naturalHeight || 300);

    if (isPng || isJpg) {
      return {
        bytes: rawBytes,
        mime: isPng ? 'image/png' : 'image/jpeg',
        widthPt: wPx * 0.75,
        heightPt: hPx * 0.75,
      };
    }

    const canvas = document.createElement('canvas');
    canvas.width = wPx;
    canvas.height = hPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, wPx, hPx);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!pngBlob) return null;
    const convertedBytes = new Uint8Array(await pngBlob.arrayBuffer());
    return {
      bytes: convertedBytes,
      mime: 'image/png',
      widthPt: wPx * 0.75,
      heightPt: hPx * 0.75,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function parseDocxArchive(bytes: Uint8Array, fileName: string): Promise<ParsedWordDocument> {
  const zip = await JSZip.loadAsync(bytes);
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error('INVALID_DOCX');
  }

  const [docXml, stylesXml, numXml, relsXml] = await Promise.all([
    docEntry.async('text'),
    zip.file('word/styles.xml')?.async('text') ?? Promise.resolve(null),
    zip.file('word/numbering.xml')?.async('text') ?? Promise.resolve(null),
    zip.file('word/_rels/document.xml.rels')?.async('text') ?? Promise.resolve(null),
  ]);

  const stylesMap = parseStylesXml(stylesXml);
  const { numToAbstract, abstractLevels } = parseNumberingXml(numXml);
  const relsMap = parseRelationships(relsXml);

  // Preload embedded images referenced in document.xml.rels
  const imageCache = new Map<string, EmbeddedImageData>();
  for (const [rId, rel] of relsMap.entries()) {
    if (!rel.type.toLowerCase().includes('/image')) continue;
    const cleanTarget = rel.target.replace(/^\/+/, '');
    const zipPath = cleanTarget.startsWith('word/') ? cleanTarget : `word/${cleanTarget}`;
    const mediaFile = zip.file(zipPath);
    if (!mediaFile) continue;
    const rawBytes = await mediaFile.async('uint8array');
    const ext = zipPath.split('.').pop() || 'png';
    const normalized = await normalizeImageBytes(rawBytes, ext);
    if (normalized) {
      imageCache.set(rId, { id: rId, ...normalized });
    }
  }

  const doc = new DOMParser().parseFromString(docXml, 'application/xml');
  const bodyEl = firstDirectChild(doc.documentElement, 'body');
  if (!bodyEl) {
    throw new Error('INVALID_DOCX');
  }

  const listCounters = new Map<string, number>();
  const blocks: DocumentBlock[] = [];
  let paragraphCount = 0;
  let wordCount = 0;
  let tableCount = 0;
  let imageCount = 0;

  const parseParagraph = async (pEl: Element, insideTable: boolean): Promise<DocumentBlock[]> => {
    const outBlocks: DocumentBlock[] = [];
    const pPr = firstDirectChild(pEl, 'pPr');
    const pStyleEl = pPr ? firstDirectChild(pPr, 'pStyle') : null;
    const styleId = pStyleEl ? getAttr(pStyleEl, 'val') : null;
    const resolvedStyle = resolveStyleDef(stylesMap, styleId);

    let align: TextAlign = resolvedStyle.align || 'left';
    let indentPt = 0;
    let hangingPt = 0;
    let listMarker: string | undefined;
    let borderBottomColor: string | undefined;
    let bgFillColor: string | undefined;
    let pageBreakBefore = false;

    if (pPr) {
      const jc = firstDirectChild(pPr, 'jc');
      if (jc) align = parseAlign(getAttr(jc, 'val')) ?? align;

      const ind = firstDirectChild(pPr, 'ind');
      if (ind) {
        const leftTwips = Number(getAttr(ind, 'left') ?? getAttr(ind, 'start') ?? '0');
        const hangTwips = Number(getAttr(ind, 'hanging') ?? '0');
        if (!Number.isNaN(leftTwips) && leftTwips > 0) indentPt = Math.min(180, leftTwips / 20);
        if (!Number.isNaN(hangTwips) && hangTwips > 0) hangingPt = Math.min(36, hangTwips / 20);
      }

      if (firstDirectChild(pPr, 'pageBreakBefore')) {
        pageBreakBefore = true;
      }

      const pBdr = firstDirectChild(pPr, 'pBdr');
      if (pBdr) {
        const bottom = firstDirectChild(pBdr, 'bottom');
        if (bottom && getAttr(bottom, 'val') !== 'none') {
          borderBottomColor = sanitizeHexColor(getAttr(bottom, 'color')) || '#CBD5E1';
        }
      }

      const shd = firstDirectChild(pPr, 'shd');
      if (shd) {
        bgFillColor = sanitizeHexColor(getAttr(shd, 'fill'));
      }

      const numPr = firstDirectChild(pPr, 'numPr');
      if (numPr) {
        const ilvlEl = firstDirectChild(numPr, 'ilvl');
        const numIdEl = firstDirectChild(numPr, 'numId');
        const ilvl = Number((ilvlEl && getAttr(ilvlEl, 'val')) ?? '0');
        const numId = (numIdEl && getAttr(numIdEl, 'val')) || '';
        if (numId && numId !== '0') {
          const absId = numToAbstract.get(numId);
          const lvlInfo = absId ? abstractLevels.get(absId)?.get(ilvl) : undefined;
          const numFmt = lvlInfo?.numFmt || 'bullet';
          indentPt = Math.max(indentPt, (ilvl + 1) * 18);
          hangingPt = Math.max(hangingPt, 14);
          if (numFmt === 'bullet' || numFmt === 'none') {
            listMarker = '•';
          } else {
            const counterKey = `${numId}:${ilvl}`;
            const nextVal = (listCounters.get(counterKey) ?? 0) + 1;
            listCounters.set(counterKey, nextVal);
            listMarker = formatListNumber(nextVal, numFmt);
          }
        }
      }
    }

    const kind: ParagraphKind = listMarker
      ? 'list'
      : resolvedStyle.kindHint || (insideTable ? 'body' : 'body');
    const defaults = KIND_DEFAULTS[kind];

    let spaceBeforePt = resolvedStyle.spaceBeforePt ?? defaults.spaceBefore;
    let spaceAfterPt = resolvedStyle.spaceAfterPt ?? (insideTable ? 2.5 : defaults.spaceAfter);
    let lineHeightMult = 1.38;

    if (pPr) {
      const sp = firstDirectChild(pPr, 'spacing');
      if (sp) {
        const sb = getAttr(sp, 'before');
        const sa = getAttr(sp, 'after');
        const ln = getAttr(sp, 'line');
        const lineRule = getAttr(sp, 'lineRule');
        if (sb && !Number.isNaN(Number(sb))) spaceBeforePt = Math.min(48, Number(sb) / 20);
        if (sa && !Number.isNaN(Number(sa))) spaceAfterPt = Math.min(48, Number(sa) / 20);
        if (ln && !Number.isNaN(Number(ln)) && (!lineRule || lineRule === 'auto')) {
          lineHeightMult = Math.max(1.1, Math.min(2.2, (Number(ln) / 240) * 1.18));
        }
      }
    }

    const runs: TextRun[] = [];
    const extractedImages: EmbeddedImageData[] = [];
    let hasExplicitPageBreak = false;

    const processRunNode = (rEl: Element, linkUrl?: string) => {
      const rPr = firstDirectChild(rEl, 'rPr');
      const boldVal = rPr ? parseBoolFlag(firstDirectChild(rPr, 'b')) : undefined;
      const italicVal = rPr ? parseBoolFlag(firstDirectChild(rPr, 'i')) : undefined;
      const uEl = rPr ? firstDirectChild(rPr, 'u') : null;
      const underline = Boolean(uEl && getAttr(uEl, 'val') !== 'none') || Boolean(linkUrl);
      const strike = Boolean(rPr && parseBoolFlag(firstDirectChild(rPr, 'strike')));

      const szEl = rPr ? firstDirectChild(rPr, 'sz') : null;
      const szNum = szEl ? Number(getAttr(szEl, 'val')) : NaN;
      const fontSizePt =
        !Number.isNaN(szNum) && szNum > 0
          ? Math.max(7, Math.min(36, szNum / 2))
          : (resolvedStyle.fontSizePt ?? defaults.sizePt);

      const colorEl = rPr ? firstDirectChild(rPr, 'color') : null;
      const color =
        sanitizeHexColor(colorEl ? getAttr(colorEl, 'val') : null) ||
        resolvedStyle.color ||
        (linkUrl ? '#1D4ED8' : undefined);

      const hlEl = rPr ? firstDirectChild(rPr, 'highlight') : null;
      const hlVal = hlEl ? getAttr(hlEl, 'val') : null;
      const shdEl = rPr ? firstDirectChild(rPr, 'shd') : null;
      const highlight =
        (hlVal && HIGHLIGHT_COLOR_MAP[hlVal]) ||
        sanitizeHexColor(shdEl ? getAttr(shdEl, 'fill') : null);

      const bold = boldVal !== undefined ? boldVal : (resolvedStyle.bold ?? defaults.bold);
      const italic =
        italicVal !== undefined ? italicVal : (resolvedStyle.italic ?? defaults.italic);

      for (let i = 0; i < rEl.children.length; i += 1) {
        const ch = rEl.children[i];
        if (ch.localName === 't' || ch.localName === 'delText') {
          const text = ch.textContent || '';
          if (text) {
            runs.push({
              text,
              bold,
              italic,
              underline,
              strike,
              color,
              highlight,
              fontSizePt,
              linkUrl,
            });
          }
        } else if (ch.localName === 'tab') {
          runs.push({ text: '    ', fontSizePt });
        } else if (ch.localName === 'br' || ch.localName === 'cr') {
          if (getAttr(ch, 'type') === 'page') {
            hasExplicitPageBreak = true;
          } else {
            runs.push({ text: '\n', fontSizePt });
          }
        } else if (ch.localName === 'drawing' || ch.localName === 'pict') {
          const blips = findDescendants(ch, 'blip');
          const vmlImgs = findDescendants(ch, 'imagedata');
          const extents = findDescendants(ch, 'extent');
          const cx = extents[0] ? Number(getAttr(extents[0], 'cx') ?? '0') : 0;
          const cy = extents[0] ? Number(getAttr(extents[0], 'cy') ?? '0') : 0;

          const rIds: string[] = [];
          for (const b of blips) {
            const id = getAttr(b, 'embed') || getAttr(b, 'link');
            if (id) rIds.push(id);
          }
          for (const v of vmlImgs) {
            const id = getAttr(v, 'id');
            if (id) rIds.push(id);
          }
          for (const id of rIds) {
            const cached = imageCache.get(id);
            if (cached) {
              const widthPt = cx > 0 ? Math.max(24, cx / 12700) : cached.widthPt;
              const heightPt = cy > 0 ? Math.max(24, cy / 12700) : cached.heightPt;
              extractedImages.push({
                ...cached,
                widthPt,
                heightPt,
              });
            }
          }
        }
      }
    };

    for (let i = 0; i < pEl.children.length; i += 1) {
      const child = pEl.children[i];
      if (child.localName === 'r') {
        processRunNode(child);
      } else if (child.localName === 'hyperlink') {
        const rId = getAttr(child, 'id');
        const target = rId ? relsMap.get(rId)?.target : undefined;
        const safeUrl = target && /^(https?:|mailto:)/i.test(target) ? target : undefined;
        for (const hr of directChildren(child, 'r')) {
          processRunNode(hr, safeUrl);
        }
      }
    }

    const plain = runs
      .map((r) => r.text)
      .join('')
      .trim();
    if (plain) {
      paragraphCount += 1;
      wordCount += plain.split(/\s+/).filter(Boolean).length;
    }

    if (pageBreakBefore && !insideTable) {
      outBlocks.push({ type: 'pageBreak' });
    }

    if (runs.length > 0 || borderBottomColor || bgFillColor || extractedImages.length === 0) {
      outBlocks.push({
        type: 'paragraph',
        kind,
        runs,
        align,
        indentPt,
        hangingPt,
        listMarker,
        spaceBeforePt,
        spaceAfterPt,
        lineHeightMult,
        borderBottomColor,
        bgFillColor,
        pageBreakBefore: false,
      });
    }

    for (const img of extractedImages) {
      imageCount += 1;
      outBlocks.push({
        type: 'paragraph',
        kind: 'body',
        runs: [],
        align,
        indentPt: 0,
        hangingPt: 0,
        spaceBeforePt: 4,
        spaceAfterPt: 6,
        lineHeightMult: 1.2,
        image: img,
      });
    }

    if (hasExplicitPageBreak && !insideTable) {
      outBlocks.push({ type: 'pageBreak' });
    }

    return outBlocks;
  };

  for (let i = 0; i < bodyEl.children.length; i += 1) {
    const child = bodyEl.children[i];
    if (child.localName === 'p') {
      const pBlocks = await parseParagraph(child, false);
      blocks.push(...pBlocks);
    } else if (child.localName === 'tbl') {
      tableCount += 1;
      const tblGrid = firstDirectChild(child, 'tblGrid');
      const gridCols = tblGrid ? directChildren(tblGrid, 'gridCol') : [];
      const rawWidths = gridCols.map((c) => Math.max(100, Number(getAttr(c, 'w') ?? '1000')));

      const rows: TableRowBlock[] = [];
      let maxCols = rawWidths.length || 1;

      for (const trEl of directChildren(child, 'tr')) {
        const trPr = firstDirectChild(trEl, 'trPr');
        const isHeader = Boolean(trPr && firstDirectChild(trPr, 'tblHeader')) || rows.length === 0;
        const cells: TableCellBlock[] = [];
        let colSum = 0;

        for (const tcEl of directChildren(trEl, 'tc')) {
          const tcPr = firstDirectChild(tcEl, 'tcPr');
          const spanEl = tcPr ? firstDirectChild(tcPr, 'gridSpan') : null;
          const colSpan = Math.max(1, Number((spanEl && getAttr(spanEl, 'val')) ?? '1'));
          const shdEl = tcPr ? firstDirectChild(tcPr, 'shd') : null;
          const bgFillColor = sanitizeHexColor(shdEl ? getAttr(shdEl, 'fill') : null);
          colSum += colSpan;

          const cellParas: ParagraphBlock[] = [];
          for (const cp of directChildren(tcEl, 'p')) {
            const parsed = await parseParagraph(cp, true);
            for (const b of parsed) {
              if (b.type === 'paragraph') cellParas.push(b);
            }
          }
          cells.push({
            colSpan,
            bgFillColor,
            paragraphs: cellParas,
          });
        }
        maxCols = Math.max(maxCols, colSum);
        if (cells.length > 0) {
          rows.push({ isHeader, cells });
        }
      }

      const normalizedRaw =
        rawWidths.length === maxCols ? rawWidths : Array.from({ length: maxCols }, () => 1000);
      const totalRaw = normalizedRaw.reduce((a, b) => a + b, 0) || maxCols;
      const colWidthsRatio = normalizedRaw.map((w) => w / totalRaw);

      if (rows.length > 0) {
        blocks.push({
          type: 'table',
          colWidthsRatio,
          rows,
        });
      }
    }
  }

  return {
    fileName,
    formatLabel: 'DOCX',
    blocks,
    paragraphCount,
    wordCount,
    tableCount,
    imageCount,
    requiresVisualEngine: hasNonWinAnsiGlyphs(blocks),
  };
}

function decodeRtfToBlocks(rtfText: string): {
  blocks: ParagraphBlock[];
  wordCount: number;
  paragraphCount: number;
} {
  const skipDestinations = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'header',
    'footer',
    'headerl',
    'headerr',
    'headerf',
    'footerl',
    'footerr',
    'footerf',
    'fldinst',
    'xmlnstbl',
    'rsidtbl',
  ]);

  const stack: { bold: boolean; italic: boolean; underline: boolean; skip: boolean; uc: number }[] =
    [{ bold: false, italic: false, underline: false, skip: false, uc: 1 }];

  const blocks: ParagraphBlock[] = [];
  let currentRuns: TextRun[] = [];
  let buffer = '';

  const flushRun = () => {
    if (!buffer) return;
    const state = stack[stack.length - 1];
    if (!state.skip) {
      currentRuns.push({
        text: buffer,
        bold: state.bold,
        italic: state.italic,
        underline: state.underline,
        fontSizePt: 10.5,
      });
    }
    buffer = '';
  };

  const flushParagraph = () => {
    flushRun();
    blocks.push({
      type: 'paragraph',
      kind: 'body',
      runs: currentRuns,
      align: 'left',
      indentPt: 0,
      hangingPt: 0,
      spaceBeforePt: 0,
      spaceAfterPt: 5,
      lineHeightMult: 1.38,
    });
    currentRuns = [];
  };

  let i = 0;
  let ignoreChars = 0;

  while (i < rtfText.length) {
    const ch = rtfText[i];

    if (ch === '{') {
      flushRun();
      const top = stack[stack.length - 1];
      stack.push({ ...top });
      i += 1;
      ignoreChars = 0;
      continue;
    }

    if (ch === '}') {
      flushRun();
      if (stack.length > 1) stack.pop();
      i += 1;
      ignoreChars = 0;
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      i += 1;
      continue;
    }

    if (ch === '\\') {
      i += 1;
      if (i >= rtfText.length) break;
      const next = rtfText[i];

      if (next === '*') {
        stack[stack.length - 1].skip = true;
        i += 1;
        continue;
      }

      if (next === '\\' || next === '{' || next === '}') {
        if (ignoreChars > 0) {
          ignoreChars -= 1;
        } else {
          buffer += next;
        }
        i += 1;
        continue;
      }

      if (next === "'") {
        const hex = rtfText.slice(i + 1, i + 3);
        const code = parseInt(hex, 16);
        if (!Number.isNaN(code)) {
          if (ignoreChars > 0) ignoreChars -= 1;
          else buffer += String.fromCharCode(code);
        }
        i += 3;
        continue;
      }

      if (next === '~') {
        buffer += ' ';
        i += 1;
        continue;
      }

      const match = rtfText.slice(i).match(/^([a-zA-Z]+)(-?\d+)? ?/);
      if (match) {
        const word = match[1];
        const param = match[2] !== undefined ? Number(match[2]) : undefined;
        i += match[0].length;
        const state = stack[stack.length - 1];

        if (skipDestinations.has(word)) {
          state.skip = true;
          continue;
        }
        if (word === 'par' || word === 'line') {
          if (!state.skip) flushParagraph();
          continue;
        }
        if (word === 'tab') {
          if (!state.skip) buffer += '    ';
          continue;
        }
        if (word === 'b') {
          flushRun();
          state.bold = param !== 0;
          continue;
        }
        if (word === 'i') {
          flushRun();
          state.italic = param !== 0;
          continue;
        }
        if (word === 'ul') {
          flushRun();
          state.underline = param !== 0;
          continue;
        }
        if (word === 'ulnone') {
          flushRun();
          state.underline = false;
          continue;
        }
        if (word === 'uc' && param !== undefined) {
          state.uc = Math.max(0, param);
          continue;
        }
        if (word === 'u' && param !== undefined) {
          const code = param < 0 ? param + 65536 : param;
          if (!state.skip) buffer += String.fromCharCode(code);
          ignoreChars = state.uc;
          continue;
        }
      } else {
        i += 1;
      }
      continue;
    }

    if (ignoreChars > 0) {
      ignoreChars -= 1;
      i += 1;
      continue;
    }

    buffer += ch;
    i += 1;
  }

  flushParagraph();
  const nonEmpty = blocks.filter((b) => b.runs.some((r) => r.text.trim()));
  const textAll = nonEmpty.map((b) => b.runs.map((r) => r.text).join('')).join(' ');
  return {
    blocks: nonEmpty,
    paragraphCount: nonEmpty.length,
    wordCount: textAll.split(/\s+/).filter(Boolean).length,
  };
}

function parseHtmlDocumentToBlocks(htmlText: string, fileName: string): ParsedWordDocument {
  const doc = new DOMParser().parseFromString(htmlText, 'text/html');
  const blocks: DocumentBlock[] = [];
  let paragraphCount = 0;
  let wordCount = 0;
  let tableCount = 0;

  const collectRuns = (
    node: Node,
    style: { bold?: boolean; italic?: boolean; underline?: boolean; fontSizePt: number }
  ): TextRun[] => {
    const runs: TextRun[] = [];
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || '').replace(/\s+/g, ' ');
      if (txt) runs.push({ text: txt, ...style });
      return runs;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === 'style' || tag === 'script' || tag === 'head') return runs;
      if (tag === 'br') {
        runs.push({ text: '\n', fontSizePt: style.fontSizePt });
        return runs;
      }
      const nextStyle = {
        bold: style.bold || tag === 'b' || tag === 'strong',
        italic: style.italic || tag === 'i' || tag === 'em',
        underline: style.underline || tag === 'u' || tag === 'a',
        fontSizePt: style.fontSizePt,
      };
      for (let i = 0; i < node.childNodes.length; i += 1) {
        runs.push(...collectRuns(node.childNodes[i], nextStyle));
      }
    }
    return runs;
  };

  const walk = (root: Element) => {
    for (let i = 0; i < root.children.length; i += 1) {
      const el = root.children[i];
      const tag = el.tagName.toLowerCase();
      if (tag === 'style' || tag === 'script' || tag === 'head') continue;

      if (tag === 'table') {
        tableCount += 1;
        const rows: TableRowBlock[] = [];
        let maxCols = 1;
        el.querySelectorAll('tr').forEach((trEl, rIdx) => {
          const cells: TableCellBlock[] = [];
          trEl.querySelectorAll('th, td').forEach((tdEl) => {
            const isTh = tdEl.tagName.toLowerCase() === 'th';
            const runs = collectRuns(tdEl, { bold: isTh || rIdx === 0, fontSizePt: 9.5 });
            cells.push({
              colSpan: Math.max(1, Number(tdEl.getAttribute('colspan') || '1')),
              bgFillColor: isTh || rIdx === 0 ? '#F1F5F9' : undefined,
              paragraphs: [
                {
                  type: 'paragraph',
                  kind: 'body',
                  runs,
                  align: 'left',
                  indentPt: 0,
                  hangingPt: 0,
                  spaceBeforePt: 0,
                  spaceAfterPt: 2,
                  lineHeightMult: 1.35,
                },
              ],
            });
          });
          maxCols = Math.max(maxCols, cells.length);
          if (cells.length > 0) rows.push({ isHeader: rIdx === 0, cells });
        });
        if (rows.length > 0) {
          blocks.push({
            type: 'table',
            colWidthsRatio: Array.from({ length: maxCols }, () => 1 / maxCols),
            rows,
          });
        }
      } else if (/^h[1-4]$/.test(tag) || tag === 'p' || tag === 'li') {
        const kind: ParagraphKind =
          tag === 'h1'
            ? 'h1'
            : tag === 'h2'
              ? 'h2'
              : tag === 'h3'
                ? 'h3'
                : tag === 'h4'
                  ? 'h4'
                  : tag === 'li'
                    ? 'list'
                    : 'body';
        const defaults = KIND_DEFAULTS[kind];
        const runs = collectRuns(el, {
          bold: defaults.bold,
          italic: defaults.italic,
          fontSizePt: defaults.sizePt,
        });
        const plain = runs
          .map((r) => r.text)
          .join('')
          .trim();
        if (plain) {
          paragraphCount += 1;
          wordCount += plain.split(/\s+/).filter(Boolean).length;
          blocks.push({
            type: 'paragraph',
            kind,
            runs,
            align: 'left',
            indentPt: kind === 'list' ? 18 : 0,
            hangingPt: kind === 'list' ? 14 : 0,
            listMarker: kind === 'list' ? '•' : undefined,
            spaceBeforePt: defaults.spaceBefore,
            spaceAfterPt: defaults.spaceAfter,
            lineHeightMult: 1.38,
          });
        }
      } else {
        walk(el);
      }
    }
  };

  if (doc.body) walk(doc.body);

  return {
    fileName,
    formatLabel: 'HTML/Word',
    blocks,
    paragraphCount,
    wordCount,
    tableCount,
    imageCount: 0,
    requiresVisualEngine: hasNonWinAnsiGlyphs(blocks),
  };
}

function parsePlainTextToBlocks(text: string, fileName: string): ParsedWordDocument {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: DocumentBlock[] = [];
  let paragraphCount = 0;
  let wordCount = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      blocks.push({
        type: 'paragraph',
        kind: 'body',
        runs: [],
        align: 'left',
        indentPt: 0,
        hangingPt: 0,
        spaceBeforePt: 0,
        spaceAfterPt: 4,
        lineHeightMult: 1.35,
      });
      continue;
    }

    let kind: ParagraphKind = 'body';
    let cleanText = trimmed;
    let listMarker: string | undefined;

    if (trimmed.startsWith('# ')) {
      kind = 'h1';
      cleanText = trimmed.slice(2).trim();
    } else if (trimmed.startsWith('## ')) {
      kind = 'h2';
      cleanText = trimmed.slice(3).trim();
    } else if (trimmed.startsWith('### ')) {
      kind = 'h3';
      cleanText = trimmed.slice(4).trim();
    } else if (/^[-*•]\s+/.test(trimmed)) {
      kind = 'list';
      listMarker = '•';
      cleanText = trimmed.replace(/^[-*•]\s+/, '').trim();
    }

    const defaults = KIND_DEFAULTS[kind];
    paragraphCount += 1;
    wordCount += cleanText.split(/\s+/).filter(Boolean).length;

    blocks.push({
      type: 'paragraph',
      kind,
      runs: [
        {
          text: cleanText,
          bold: defaults.bold,
          italic: defaults.italic,
          fontSizePt: defaults.sizePt,
        },
      ],
      align: 'left',
      indentPt: listMarker ? 18 : 0,
      hangingPt: listMarker ? 14 : 0,
      listMarker,
      spaceBeforePt: defaults.spaceBefore,
      spaceAfterPt: defaults.spaceAfter,
      lineHeightMult: 1.38,
    });
  }

  return {
    fileName,
    formatLabel: 'TXT',
    blocks,
    paragraphCount,
    wordCount,
    tableCount: 0,
    imageCount: 0,
    requiresVisualEngine: hasNonWinAnsiGlyphs(blocks),
  };
}

export async function parseWordFile(file: File): Promise<ParsedWordDocument> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf.length < 4) {
    return parsePlainTextToBlocks(new TextDecoder('utf-8').decode(buf), file.name);
  }

  // PK ZIP magic -> OOXML .docx (even if saved with wrong extension)
  if (buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05)) {
    return parseDocxArchive(buf, file.name);
  }

  // Legacy Word 97-2003 OLE2 binary (.doc)
  if (buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0) {
    throw new Error('LEGACY_BINARY_DOC');
  }

  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(buf.slice(0, 4096))
    .trimStart();

  if (headText.startsWith('{\\rtf')) {
    const fullText = new TextDecoder('latin1').decode(buf);
    const parsed = decodeRtfToBlocks(fullText);
    return {
      fileName: file.name,
      formatLabel: 'RTF',
      blocks: parsed.blocks,
      paragraphCount: parsed.paragraphCount,
      wordCount: parsed.wordCount,
      tableCount: 0,
      imageCount: 0,
      requiresVisualEngine: hasNonWinAnsiGlyphs(parsed.blocks),
    };
  }

  if (/^(?:<!doctype|<html|<w:worddocument|mime-version)/i.test(headText)) {
    const fullText = new TextDecoder('utf-8', { fatal: false }).decode(buf);
    return parseHtmlDocumentToBlocks(fullText, file.name);
  }

  const plainText = new TextDecoder('utf-8', { fatal: false }).decode(buf);
  return parsePlainTextToBlocks(plainText, file.name);
}

// ---------- SHARED INLINE WRAPPING & TOKENIZATION ----------

interface TokenSegment {
  text: string;
  isSpace: boolean;
  isNewline: boolean;
  run: TextRun;
}

function isCjkCodePoint(cp: number): boolean {
  return (
    (cp >= 0x3040 && cp <= 0x30ff) || // Hiragana & Katakana
    (cp >= 0x3400 && cp <= 0x4dbf) || // CJK Ext A
    (cp >= 0x4e00 && cp <= 0x9fff) || // CJK Unified Ideographs
    (cp >= 0xac00 && cp <= 0xd7af) || // Hangul Syllables
    (cp >= 0xff00 && cp <= 0xffef) // Fullwidth forms
  );
}

function tokenizeRuns(runs: TextRun[]): TokenSegment[] {
  const tokens: TokenSegment[] = [];
  for (const run of runs) {
    let i = 0;
    const str = run.text;
    while (i < str.length) {
      const ch = str[i];
      if (ch === '\n') {
        tokens.push({ text: '\n', isSpace: false, isNewline: true, run });
        i += 1;
        continue;
      }
      if (ch === ' ' || ch === '\t') {
        let j = i + 1;
        while (j < str.length && (str[j] === ' ' || str[j] === '\t')) j += 1;
        tokens.push({
          text: str.slice(i, j).replace(/\t/g, '    '),
          isSpace: true,
          isNewline: false,
          run,
        });
        i = j;
        continue;
      }
      const cp = str.codePointAt(i) ?? 0;
      const charLen = cp > 0xffff ? 2 : 1;
      if (isCjkCodePoint(cp)) {
        tokens.push({
          text: str.slice(i, i + charLen),
          isSpace: false,
          isNewline: false,
          run,
        });
        i += charLen;
        continue;
      }
      let j = i + charLen;
      while (j < str.length) {
        const nextCh = str[j];
        if (nextCh === ' ' || nextCh === '\t' || nextCh === '\n') break;
        const nextCp = str.codePointAt(j) ?? 0;
        if (isCjkCodePoint(nextCp)) break;
        j += nextCp > 0xffff ? 2 : 1;
      }
      tokens.push({
        text: str.slice(i, j),
        isSpace: false,
        isNewline: false,
        run,
      });
      i = j;
    }
  }
  return tokens;
}

interface PlacedSegment {
  text: string;
  width: number;
  isSpace: boolean;
  run: TextRun;
}

interface WrappedLine {
  segments: PlacedSegment[];
  totalWidth: number;
  maxFontSizePt: number;
  hasHardBreakAfter: boolean;
}

function wrapRunsToLines(
  runs: TextRun[],
  firstLineMaxW: number,
  nextLineMaxW: number,
  measureWidth: (text: string, run: TextRun) => number
): WrappedLine[] {
  const tokens = tokenizeRuns(runs);
  const lines: WrappedLine[] = [];
  let curSegments: PlacedSegment[] = [];
  let curWidth = 0;
  let curMaxFont = 10.5;
  let isFirstLine = true;

  const limitWidth = () => (isFirstLine ? firstLineMaxW : nextLineMaxW);

  const commitLine = (hasHardBreakAfter: boolean) => {
    while (curSegments.length > 0 && curSegments[curSegments.length - 1].isSpace) {
      const removed = curSegments.pop();
      if (removed) curWidth -= removed.width;
    }
    lines.push({
      segments: curSegments,
      totalWidth: Math.max(0, curWidth),
      maxFontSizePt: curMaxFont,
      hasHardBreakAfter,
    });
    curSegments = [];
    curWidth = 0;
    curMaxFont = 10.5;
    isFirstLine = false;
  };

  for (const tok of tokens) {
    const fSize = tok.run.fontSizePt ?? 10.5;
    if (tok.isNewline) {
      commitLine(true);
      continue;
    }
    if (tok.isSpace && curSegments.length === 0) {
      continue;
    }

    const segWidth = measureWidth(tok.text, tok.run);
    const maxW = limitWidth();

    if (curSegments.length > 0 && curWidth + segWidth > maxW) {
      if (tok.isSpace) {
        commitLine(false);
        continue;
      }
      commitLine(false);
    }

    const activeMaxW = limitWidth();
    if (!tok.isSpace && segWidth > activeMaxW && tok.text.length > 1) {
      // Force-split single oversized token (e.g. long URL) by characters
      let chunk = '';
      for (const ch of tok.text) {
        const candidate = chunk + ch;
        const candW = measureWidth(candidate, tok.run);
        if (chunk && curWidth + candW > limitWidth()) {
          const cw = measureWidth(chunk, tok.run);
          curSegments.push({ text: chunk, width: cw, isSpace: false, run: tok.run });
          curWidth += cw;
          curMaxFont = Math.max(curMaxFont, fSize);
          commitLine(false);
          chunk = ch;
        } else {
          chunk = candidate;
        }
      }
      if (chunk) {
        const cw = measureWidth(chunk, tok.run);
        curSegments.push({ text: chunk, width: cw, isSpace: false, run: tok.run });
        curWidth += cw;
        curMaxFont = Math.max(curMaxFont, fSize);
      }
    } else {
      curSegments.push({
        text: tok.text,
        width: segWidth,
        isSpace: tok.isSpace,
        run: tok.run,
      });
      curWidth += segWidth;
      curMaxFont = Math.max(curMaxFont, fSize);
    }
  }

  if (curSegments.length > 0 || lines.length === 0) {
    commitLine(true);
  }

  return lines;
}

// ---------- ENGINE A: VECTOR SELECTABLE PDF (ATS-FRIENDLY) ----------

interface FontFamilyBundle {
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  boldItalic: PDFFont;
}

function pickPdfFont(bundle: FontFamilyBundle, run: TextRun): PDFFont {
  if (run.bold && run.italic) return bundle.boldItalic;
  if (run.bold) return bundle.bold;
  if (run.italic) return bundle.italic;
  return bundle.regular;
}

function filterSafeWinAnsiText(text: string, font: PDFFont): string {
  const normalized = normalizeTypographyForWinAnsi(text);
  let out = '';
  for (const ch of normalized) {
    if (isWinAnsiChar(ch)) {
      try {
        font.encodeText(ch);
        out += ch;
      } catch {
        out += '?';
      }
    } else {
      out += '?';
    }
  }
  return out;
}

async function buildVectorPdf(
  doc: ParsedWordDocument,
  options: PdfConvertOptions
): Promise<{ pdfBytes: Uint8Array; pageCount: number }> {
  const pdfDoc = await PDFDocument.create();
  const { width: pageW, height: pageH } = PAPER_DIMENSIONS[options.paperSize];
  const margin = MARGIN_POINTS[options.marginPreset];
  const fontScale = options.baseFontScale ?? 1;
  const contentWidth = pageW - margin * 2;
  const bottomLimit = margin + (options.includePageNumbers ? 16 : 0);

  const fontBundle: FontFamilyBundle =
    options.fontPreset === 'serif'
      ? {
          regular: await pdfDoc.embedFont(StandardFonts.TimesRoman),
          bold: await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
          italic: await pdfDoc.embedFont(StandardFonts.TimesRomanItalic),
          boldItalic: await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic),
        }
      : options.fontPreset === 'mono'
        ? {
            regular: await pdfDoc.embedFont(StandardFonts.Courier),
            bold: await pdfDoc.embedFont(StandardFonts.CourierBold),
            italic: await pdfDoc.embedFont(StandardFonts.CourierOblique),
            boldItalic: await pdfDoc.embedFont(StandardFonts.CourierBoldOblique),
          }
        : {
            regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
            bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
            italic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
            boldItalic: await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique),
          };

  const embeddedImages = new Map<string, PDFImage>();
  for (const b of doc.blocks) {
    if (b.type === 'paragraph' && b.image && !embeddedImages.has(b.image.id)) {
      try {
        const imgObj =
          b.image.mime === 'image/png'
            ? await pdfDoc.embedPng(b.image.bytes)
            : await pdfDoc.embedJpg(b.image.bytes);
        embeddedImages.set(b.image.id, imgObj);
      } catch {
        // Skip invalid image bytes cleanly
      }
    }
  }

  const pages: PDFPage[] = [];
  let page = pdfDoc.addPage([pageW, pageH]);
  pages.push(page);
  let cursorY = pageH - margin;

  const ensureNewPage = () => {
    page = pdfDoc.addPage([pageW, pageH]);
    pages.push(page);
    cursorY = pageH - margin;
  };

  const measureVectorWidth = (text: string, run: TextRun) => {
    const f = pickPdfFont(fontBundle, run);
    const sz = (run.fontSizePt ?? 10.5) * fontScale;
    const safe = filterSafeWinAnsiText(text, f);
    return f.widthOfTextAtSize(safe, sz);
  };

  const renderParagraphVector = (
    para: ParagraphBlock,
    boxLeft: number,
    boxWidth: number,
    allowPageBreak: boolean
  ): number => {
    if (para.image) {
      const pdfImg = embeddedImages.get(para.image.id);
      if (!pdfImg) return 0;
      const maxImgW = Math.max(40, boxWidth - para.indentPt);
      const maxImgH = pageH - margin - bottomLimit - 8;
      let drawW = para.image.widthPt;
      let drawH = para.image.heightPt;
      if (drawW > maxImgW) {
        const r = maxImgW / drawW;
        drawW = maxImgW;
        drawH *= r;
      }
      if (drawH > maxImgH) {
        const r = maxImgH / drawH;
        drawH = maxImgH;
        drawW *= r;
      }

      if (allowPageBreak && cursorY - drawH - para.spaceBeforePt < bottomLimit) {
        ensureNewPage();
      }

      cursorY -= para.spaceBeforePt;
      let imgX = boxLeft + para.indentPt;
      if (para.align === 'center') imgX = boxLeft + (boxWidth - drawW) / 2;
      if (para.align === 'right') imgX = boxLeft + boxWidth - drawW;

      page.drawImage(pdfImg, {
        x: imgX,
        y: cursorY - drawH,
        width: drawW,
        height: drawH,
      });
      cursorY -= drawH + para.spaceAfterPt;
      return drawH + para.spaceBeforePt + para.spaceAfterPt;
    }

    const basePt = (para.runs[0]?.fontSizePt ?? KIND_DEFAULTS[para.kind].sizePt) * fontScale;
    const bodyLeft = boxLeft + para.indentPt;
    const firstLeft = Math.max(boxLeft, bodyLeft - para.hangingPt);
    const maxLineW = Math.max(30, boxLeft + boxWidth - bodyLeft);

    const wrappedLines = wrapRunsToLines(
      para.runs.length > 0 ? para.runs : [{ text: '', fontSizePt: 10.5 }],
      maxLineW,
      maxLineW,
      measureVectorWidth
    );

    if (para.runs.length === 0) {
      const emptyH = para.spaceBeforePt + basePt * 0.8 + para.spaceAfterPt;
      if (allowPageBreak && cursorY - emptyH < bottomLimit) {
        ensureNewPage();
      }
      cursorY -= emptyH;
      return emptyH;
    }

    let consumed = para.spaceBeforePt;
    cursorY -= para.spaceBeforePt;

    wrappedLines.forEach((line, lineIdx) => {
      const lineFontPt = line.maxFontSizePt * fontScale;
      const lineStep = lineFontPt * para.lineHeightMult;

      if (allowPageBreak && cursorY - lineStep < bottomLimit) {
        ensureNewPage();
      }

      const baselineY = cursorY - lineFontPt * 0.9;

      if (lineIdx === 0 && para.listMarker) {
        const markerSafe = filterSafeWinAnsiText(para.listMarker, fontBundle.bold);
        page.drawText(markerSafe, {
          x: firstLeft,
          y: baselineY,
          size: lineFontPt,
          font: fontBundle.bold,
          color: rgb(0.15, 0.19, 0.25),
        });
      }

      let x = bodyLeft;
      let extraWordGap = 0;
      const spaceCount = line.segments.filter((s) => s.isSpace).length;

      if (para.align === 'center') {
        x = bodyLeft + Math.max(0, (maxLineW - line.totalWidth) / 2);
      } else if (para.align === 'right') {
        x = bodyLeft + Math.max(0, maxLineW - line.totalWidth);
      } else if (para.align === 'justify' && !line.hasHardBreakAfter && spaceCount > 0) {
        extraWordGap = Math.max(0, (maxLineW - line.totalWidth) / spaceCount);
      }

      for (const seg of line.segments) {
        const segFont = pickPdfFont(fontBundle, seg.run);
        const segSize = (seg.run.fontSizePt ?? 10.5) * fontScale;
        const safeStr = filterSafeWinAnsiText(seg.text, segFont);

        if (seg.run.highlight && !seg.isSpace) {
          const [hr, hg, hb] = hexToRgbTuple(seg.run.highlight, [1, 0.95, 0.55]);
          page.drawRectangle({
            x,
            y: baselineY - segSize * 0.2,
            width: seg.width,
            height: segSize * 1.12,
            color: rgb(hr, hg, hb),
          });
        }

        const [cr, cg, cb] = hexToRgbTuple(seg.run.color, [0.09, 0.11, 0.16]);
        if (safeStr) {
          page.drawText(safeStr, {
            x,
            y: baselineY,
            size: segSize,
            font: segFont,
            color: rgb(cr, cg, cb),
          });
        }

        if (seg.run.underline && !seg.isSpace) {
          page.drawLine({
            start: { x, y: baselineY - 1.5 },
            end: { x: x + seg.width, y: baselineY - 1.5 },
            thickness: 0.7,
            color: rgb(cr, cg, cb),
          });
        }

        if (seg.run.strike && !seg.isSpace) {
          page.drawLine({
            start: { x, y: baselineY + segSize * 0.3 },
            end: { x: x + seg.width, y: baselineY + segSize * 0.3 },
            thickness: 0.7,
            color: rgb(cr, cg, cb),
          });
        }

        if (seg.run.linkUrl && !seg.isSpace) {
          const linkAnnot = pdfDoc.context.obj({
            Type: 'Annot',
            Subtype: 'Link',
            Rect: [x, baselineY - 2, x + seg.width, baselineY + segSize],
            Border: [0, 0, 0],
            A: {
              Type: 'Action',
              S: 'URI',
              URI: PDFString.of(seg.run.linkUrl),
            },
          });
          page.node.addAnnot(pdfDoc.context.register(linkAnnot));
        }

        x += seg.width + (seg.isSpace ? extraWordGap : 0);
      }

      cursorY -= lineStep;
      consumed += lineStep;
    });

    if (para.borderBottomColor) {
      const [br, bg, bb] = hexToRgbTuple(para.borderBottomColor, [0.8, 0.84, 0.88]);
      page.drawLine({
        start: { x: boxLeft, y: cursorY + 2 },
        end: { x: boxLeft + boxWidth, y: cursorY + 2 },
        thickness: 0.9,
        color: rgb(br, bg, bb),
      });
    }

    cursorY -= para.spaceAfterPt;
    consumed += para.spaceAfterPt;
    return consumed;
  };

  const measureParagraphHeight = (para: ParagraphBlock, boxWidth: number): number => {
    if (para.runs.length === 0) return para.spaceBeforePt + 8 + para.spaceAfterPt;
    const maxLineW = Math.max(30, boxWidth - para.indentPt);
    const wrapped = wrapRunsToLines(para.runs, maxLineW, maxLineW, measureVectorWidth);
    let h = para.spaceBeforePt + para.spaceAfterPt;
    for (const l of wrapped) {
      h += l.maxFontSizePt * fontScale * para.lineHeightMult;
    }
    return h;
  };

  for (const block of doc.blocks) {
    if (block.type === 'pageBreak') {
      ensureNewPage();
      continue;
    }

    if (block.type === 'paragraph') {
      renderParagraphVector(block, margin, contentWidth, true);
      continue;
    }

    if (block.type === 'table') {
      const cellPadX = 6;
      const cellPadY = 5;

      const drawTableRow = (row: TableRowBlock, rowHeight: number, widths: number[]) => {
        const rowTop = cursorY;
        const rowBottom = rowTop - rowHeight;
        let cellX = margin;

        row.cells.forEach((cell, cIdx) => {
          const span = Math.max(1, cell.colSpan);
          let cellW = 0;
          for (let s = 0; s < span; s += 1) {
            cellW += widths[cIdx + s] ?? widths[widths.length - 1] ?? 60;
          }

          if (cell.bgFillColor || row.isHeader) {
            const fillHex = cell.bgFillColor || '#F1F5F9';
            const [fr, fg, fb] = hexToRgbTuple(fillHex, [0.95, 0.96, 0.98]);
            page.drawRectangle({
              x: cellX,
              y: rowBottom,
              width: cellW,
              height: rowHeight,
              color: rgb(fr, fg, fb),
            });
          }

          page.drawRectangle({
            x: cellX,
            y: rowBottom,
            width: cellW,
            height: rowHeight,
            borderColor: rgb(0.78, 0.82, 0.88),
            borderWidth: 0.7,
          });

          const savedY = cursorY;
          cursorY = rowTop - cellPadY;
          for (const cp of cell.paragraphs) {
            renderParagraphVector(cp, cellX + cellPadX, Math.max(20, cellW - cellPadX * 2), false);
          }
          cursorY = savedY;
          cellX += cellW;
        });

        cursorY = rowBottom;
      };

      const widths = block.colWidthsRatio.map((r) => r * contentWidth);
      const headerRow = block.rows[0]?.isHeader ? block.rows[0] : null;

      const calcRowHeight = (row: TableRowBlock) => {
        let maxH = 18;
        row.cells.forEach((cell, cIdx) => {
          let cellW = 0;
          for (let s = 0; s < Math.max(1, cell.colSpan); s += 1) {
            cellW += widths[cIdx + s] ?? widths[widths.length - 1] ?? 60;
          }
          let h = cellPadY * 2;
          for (const cp of cell.paragraphs) {
            h += measureParagraphHeight(cp, Math.max(20, cellW - cellPadX * 2));
          }
          maxH = Math.max(maxH, h);
        });
        return maxH;
      };

      for (let rIdx = 0; rIdx < block.rows.length; rIdx += 1) {
        const row = block.rows[rIdx];
        const rowH = calcRowHeight(row);
        if (cursorY - rowH < bottomLimit) {
          ensureNewPage();
          if (headerRow && rIdx > 0) {
            drawTableRow(headerRow, calcRowHeight(headerRow), widths);
          }
        }
        drawTableRow(row, rowH, widths);
      }
      cursorY -= 8;
    }
  }

  if (options.includePageNumbers) {
    const total = pages.length;
    pages.forEach((pg, idx) => {
      const label = `${idx + 1} / ${total}`;
      const lw = fontBundle.regular.widthOfTextAtSize(label, 9);
      pg.drawText(label, {
        x: (pageW - lw) / 2,
        y: Math.max(16, margin * 0.48),
        size: 9,
        font: fontBundle.regular,
        color: rgb(0.45, 0.5, 0.58),
      });
    });
  }

  const pdfBytes = await pdfDoc.save();
  return { pdfBytes, pageCount: pages.length };
}

// ---------- ENGINE B: UNIVERSAL SCRIPT CANVAS VISUAL PDF ----------

function getCanvasFontFamily(preset: FontPreset): string {
  if (preset === 'serif') {
    return '"Georgia", "Times New Roman", "Yu Mincho", "SimSun", "Batang", serif';
  }
  if (preset === 'mono') {
    return '"Consolas", "Courier New", "MS Gothic", monospace';
  }
  return '"Segoe UI", "Calibri", "Arial", "Yu Gothic", "Meiryo", "PingFang SC", "Microsoft YaHei", "Malgun Gothic", sans-serif';
}

async function buildVisualCanvasPdf(
  doc: ParsedWordDocument,
  options: PdfConvertOptions
): Promise<{ pdfBytes: Uint8Array; pageCount: number }> {
  const { width: pageW, height: pageH } = PAPER_DIMENSIONS[options.paperSize];
  const margin = MARGIN_POINTS[options.marginPreset];
  const fontScale = options.baseFontScale ?? 1;
  const contentWidth = pageW - margin * 2;
  const bottomLimit = pageH - margin - (options.includePageNumbers ? 16 : 0);
  const scale = 2.15;
  const fontStack = getCanvasFontFamily(options.fontPreset);

  // Decode images to HTMLImageElement once
  const loadedHtmlImages = new Map<string, HTMLImageElement>();
  const objectUrls: string[] = [];

  for (const b of doc.blocks) {
    if (b.type === 'paragraph' && b.image && !loadedHtmlImages.has(b.image.id)) {
      const buf = new ArrayBuffer(b.image.bytes.byteLength);
      new Uint8Array(buf).set(b.image.bytes);
      const url = URL.createObjectURL(new Blob([buf], { type: b.image.mime }));
      objectUrls.push(url);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Img failed'));
          el.src = url;
        });
        loadedHtmlImages.set(b.image.id, img);
      } catch {
        // skip
      }
    }
  }

  const measureCtx = document.createElement('canvas').getContext('2d');
  if (!measureCtx) throw new Error('Canvas unavailable');

  const applyCanvasFont = (ctx: CanvasRenderingContext2D, run: TextRun) => {
    const size = (run.fontSizePt ?? 10.5) * fontScale;
    const weight = run.bold ? '700' : '400';
    const style = run.italic ? 'italic' : 'normal';
    ctx.font = `${style} ${weight} ${size}px ${fontStack}`;
  };

  const measureCanvasWidth = (text: string, run: TextRun) => {
    applyCanvasFont(measureCtx, run);
    return measureCtx.measureText(text).width;
  };

  const pageBlobs: Uint8Array[] = [];

  const createCanvasPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(pageW * scale);
    canvas.height = Math.round(pageH * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageW, pageH);
    return { canvas, ctx };
  };

  let curPage = createCanvasPage();
  let cursorY = margin; // top-down Y on Canvas2D (0..pageH)

  const commitCurrentPage = async () => {
    const blob = await new Promise<Blob | null>((resolve) =>
      curPage.canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    );
    if (blob) {
      pageBlobs.push(new Uint8Array(await blob.arrayBuffer()));
    }
    curPage.canvas.width = 0;
    curPage.canvas.height = 0;
  };

  const ensureNewCanvasPage = async () => {
    await commitCurrentPage();
    curPage = createCanvasPage();
    cursorY = margin;
  };

  const renderParagraphCanvas = async (
    para: ParagraphBlock,
    boxLeft: number,
    boxWidth: number,
    allowPageBreak: boolean
  ) => {
    if (para.image) {
      const htmlImg = loadedHtmlImages.get(para.image.id);
      if (!htmlImg) return;
      const maxImgW = Math.max(40, boxWidth - para.indentPt);
      const maxImgH = bottomLimit - margin - 8;
      let drawW = para.image.widthPt;
      let drawH = para.image.heightPt;
      if (drawW > maxImgW) {
        const r = maxImgW / drawW;
        drawW = maxImgW;
        drawH *= r;
      }
      if (drawH > maxImgH) {
        const r = maxImgH / drawH;
        drawH = maxImgH;
        drawW *= r;
      }
      if (allowPageBreak && cursorY + para.spaceBeforePt + drawH > bottomLimit) {
        await ensureNewCanvasPage();
      }
      cursorY += para.spaceBeforePt;
      let imgX = boxLeft + para.indentPt;
      if (para.align === 'center') imgX = boxLeft + (boxWidth - drawW) / 2;
      if (para.align === 'right') imgX = boxLeft + boxWidth - drawW;
      curPage.ctx.drawImage(htmlImg, imgX, cursorY, drawW, drawH);
      cursorY += drawH + para.spaceAfterPt;
      return;
    }

    const basePt = (para.runs[0]?.fontSizePt ?? KIND_DEFAULTS[para.kind].sizePt) * fontScale;
    const bodyLeft = boxLeft + para.indentPt;
    const firstLeft = Math.max(boxLeft, bodyLeft - para.hangingPt);
    const maxLineW = Math.max(30, boxLeft + boxWidth - bodyLeft);

    if (para.runs.length === 0) {
      const emptyH = para.spaceBeforePt + basePt * 0.8 + para.spaceAfterPt;
      if (allowPageBreak && cursorY + emptyH > bottomLimit) {
        await ensureNewCanvasPage();
      }
      cursorY += emptyH;
      return;
    }

    const wrapped = wrapRunsToLines(para.runs, maxLineW, maxLineW, measureCanvasWidth);
    cursorY += para.spaceBeforePt;

    for (let lineIdx = 0; lineIdx < wrapped.length; lineIdx += 1) {
      const line = wrapped[lineIdx];
      const lineFontPt = line.maxFontSizePt * fontScale;
      const lineStep = lineFontPt * para.lineHeightMult;

      if (allowPageBreak && cursorY + lineStep > bottomLimit) {
        await ensureNewCanvasPage();
      }

      const baselineY = cursorY + lineFontPt * 0.92;
      const ctx = curPage.ctx;

      if (lineIdx === 0 && para.listMarker) {
        applyCanvasFont(ctx, { text: para.listMarker, bold: true, fontSizePt: line.maxFontSizePt });
        ctx.fillStyle = '#263140';
        ctx.fillText(para.listMarker, firstLeft, baselineY);
      }

      let x = bodyLeft;
      let extraGap = 0;
      const spaceCount = line.segments.filter((s) => s.isSpace).length;

      if (para.align === 'center') {
        x = bodyLeft + Math.max(0, (maxLineW - line.totalWidth) / 2);
      } else if (para.align === 'right') {
        x = bodyLeft + Math.max(0, maxLineW - line.totalWidth);
      } else if (para.align === 'justify' && !line.hasHardBreakAfter && spaceCount > 0) {
        extraGap = Math.max(0, (maxLineW - line.totalWidth) / spaceCount);
      }

      for (const seg of line.segments) {
        const segSize = (seg.run.fontSizePt ?? 10.5) * fontScale;
        if (seg.run.highlight && !seg.isSpace) {
          ctx.fillStyle = seg.run.highlight;
          ctx.fillRect(x, baselineY - segSize * 0.85, seg.width, segSize * 1.12);
        }

        applyCanvasFont(ctx, seg.run);
        const textColor = seg.run.color || '#171C29';
        ctx.fillStyle = textColor;
        ctx.fillText(seg.text, x, baselineY);

        if (seg.run.underline && !seg.isSpace) {
          ctx.strokeStyle = textColor;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(x, baselineY + 1.8);
          ctx.lineTo(x + seg.width, baselineY + 1.8);
          ctx.stroke();
        }
        if (seg.run.strike && !seg.isSpace) {
          ctx.strokeStyle = textColor;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(x, baselineY - segSize * 0.3);
          ctx.lineTo(x + seg.width, baselineY - segSize * 0.3);
          ctx.stroke();
        }

        x += seg.width + (seg.isSpace ? extraGap : 0);
      }

      cursorY += lineStep;
    }

    if (para.borderBottomColor) {
      curPage.ctx.strokeStyle = para.borderBottomColor;
      curPage.ctx.lineWidth = 0.9;
      curPage.ctx.beginPath();
      curPage.ctx.moveTo(boxLeft, cursorY + 2);
      curPage.ctx.lineTo(boxLeft + boxWidth, cursorY + 2);
      curPage.ctx.stroke();
    }

    cursorY += para.spaceAfterPt;
  };

  const measureParaH = (para: ParagraphBlock, boxWidth: number) => {
    if (para.runs.length === 0) return para.spaceBeforePt + 8 + para.spaceAfterPt;
    const maxLineW = Math.max(30, boxWidth - para.indentPt);
    const wrapped = wrapRunsToLines(para.runs, maxLineW, maxLineW, measureCanvasWidth);
    let h = para.spaceBeforePt + para.spaceAfterPt;
    for (const l of wrapped) {
      h += l.maxFontSizePt * fontScale * para.lineHeightMult;
    }
    return h;
  };

  try {
    for (const block of doc.blocks) {
      if (block.type === 'pageBreak') {
        await ensureNewCanvasPage();
        continue;
      }

      if (block.type === 'paragraph') {
        await renderParagraphCanvas(block, margin, contentWidth, true);
        continue;
      }

      if (block.type === 'table') {
        const cellPadX = 6;
        const cellPadY = 5;
        const widths = block.colWidthsRatio.map((r) => r * contentWidth);
        const headerRow = block.rows[0]?.isHeader ? block.rows[0] : null;

        const calcRowH = (row: TableRowBlock) => {
          let maxH = 18;
          row.cells.forEach((cell, cIdx) => {
            let cellW = 0;
            for (let s = 0; s < Math.max(1, cell.colSpan); s += 1) {
              cellW += widths[cIdx + s] ?? widths[widths.length - 1] ?? 60;
            }
            let h = cellPadY * 2;
            for (const cp of cell.paragraphs) {
              h += measureParaH(cp, Math.max(20, cellW - cellPadX * 2));
            }
            maxH = Math.max(maxH, h);
          });
          return maxH;
        };

        const drawRow = async (row: TableRowBlock, rowH: number) => {
          const rowTop = cursorY;
          let cellX = margin;
          const ctx = curPage.ctx;

          for (let cIdx = 0; cIdx < row.cells.length; cIdx += 1) {
            const cell = row.cells[cIdx];
            const span = Math.max(1, cell.colSpan);
            let cellW = 0;
            for (let s = 0; s < span; s += 1) {
              cellW += widths[cIdx + s] ?? widths[widths.length - 1] ?? 60;
            }

            if (cell.bgFillColor || row.isHeader) {
              ctx.fillStyle = cell.bgFillColor || '#F1F5F9';
              ctx.fillRect(cellX, rowTop, cellW, rowH);
            }

            ctx.strokeStyle = '#C7D2E0';
            ctx.lineWidth = 0.7;
            ctx.strokeRect(cellX, rowTop, cellW, rowH);

            const savedY = cursorY;
            cursorY = rowTop + cellPadY;
            for (const cp of cell.paragraphs) {
              await renderParagraphCanvas(
                cp,
                cellX + cellPadX,
                Math.max(20, cellW - cellPadX * 2),
                false
              );
            }
            cursorY = savedY;
            cellX += cellW;
          }
          cursorY = rowTop + rowH;
        };

        for (let rIdx = 0; rIdx < block.rows.length; rIdx += 1) {
          const row = block.rows[rIdx];
          const rowH = calcRowH(row);
          if (cursorY + rowH > bottomLimit) {
            await ensureNewCanvasPage();
            if (headerRow && rIdx > 0) {
              await drawRow(headerRow, calcRowH(headerRow));
            }
          }
          await drawRow(row, rowH);
        }
        cursorY += 8;
      }
    }

    await commitCurrentPage();

    const pdfDoc = await PDFDocument.create();
    const total = pageBlobs.length;
    const footerFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

    for (let i = 0; i < total; i += 1) {
      const jpgImg = await pdfDoc.embedJpg(pageBlobs[i]);
      const pg = pdfDoc.addPage([pageW, pageH]);
      pg.drawImage(jpgImg, { x: 0, y: 0, width: pageW, height: pageH });
      if (options.includePageNumbers) {
        const label = `${i + 1} / ${total}`;
        const lw = footerFont.widthOfTextAtSize(label, 9);
        pg.drawText(label, {
          x: (pageW - lw) / 2,
          y: Math.max(16, margin * 0.48),
          size: 9,
          font: footerFont,
          color: rgb(0.45, 0.5, 0.58),
        });
      }
    }

    const pdfBytes = await pdfDoc.save();
    return { pdfBytes, pageCount: total };
  } finally {
    for (const u of objectUrls) URL.revokeObjectURL(u);
  }
}

export async function generatePdfFromParsedWord(
  doc: ParsedWordDocument,
  options: PdfConvertOptions
): Promise<GeneratedPdfResult> {
  const autoSwitchedForUnicode = options.engineMode === 'auto' && doc.requiresVisualEngine;
  const effectiveEngine: 'vector' | 'visual' =
    options.engineMode === 'visual'
      ? 'visual'
      : options.engineMode === 'vector'
        ? 'vector'
        : doc.requiresVisualEngine
          ? 'visual'
          : 'vector';

  const result =
    effectiveEngine === 'visual'
      ? await buildVisualCanvasPdf(doc, options)
      : await buildVectorPdf(doc, options);

  return {
    pdfBytes: result.pdfBytes,
    pageCount: result.pageCount,
    usedEngine: effectiveEngine,
    autoSwitchedForUnicode,
  };
}

export async function renderPdfPreviewThumbnails(
  pdfBytes: Uint8Array,
  maxPreviewPages = 20
): Promise<PagePreviewThumbnail[]> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const count = Math.min(doc.numPages, maxPreviewPages);
  const thumbnails: PagePreviewThumbnail[] = [];

  for (let i = 1; i <= count; i += 1) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 1.1 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      thumbnails.push({
        pageNumber: i,
        dataUrl: canvas.toDataURL('image/jpeg', 0.88),
        width: canvas.width,
        height: canvas.height,
      });
    }
    canvas.width = 0;
    canvas.height = 0;
  }

  return thumbnails;
}
