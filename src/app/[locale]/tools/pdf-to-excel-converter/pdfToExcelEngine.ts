import JSZip from 'jszip';

export type TableExtractionMode = 'auto' | 'bank-statement' | 'raw-lines';
export type SheetLayoutMode = 'combined' | 'per-page';

export interface PdfTextSegment {
  str: string;
  vx: number;
  vy: number;
  vw: number;
  vh: number;
}

export interface ExtractedSheetPage {
  pageNumber: number;
  rows: string[][];
}

export interface LoadedPdfTableData {
  fileName: string;
  fileSize: number;
  pageCount: number;
  rawPageSegments: Array<{ pageNumber: number; pageWidth: number; segments: PdfTextSegment[] }>;
}

export interface ExcelBuildResult {
  sheets: ExtractedSheetPage[];
  combinedRows: string[][];
  totalRows: number;
  maxCols: number;
  numericCellsCount: number;
}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

function xmlEscape(s: string): string {
  return (
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
      // Strip illegal XML control characters
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  );
}

function colIndexToLetter(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/**
 * Parse currency / formatted numbers cleanly (e.g. "$1,250.50", "(45.00)", "-320.10").
 */
export function tryParseNumericCell(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  // Do not coerce date-like or long ID / account numbers
  if (/[/-]\d{1,2}[/-]/.test(s) || /^\d{9,}$/.test(s.replace(/\s+/g, ''))) return null;

  const isParenNeg = /^\([$\u20ac\u00a3\u00a5\u20b9\s]*[\d,]+(?:\.\d+)?\)$/.test(s);
  const cleaned = s
    .replace(/[()]/g, '')
    .replace(/[$\u20ac\u00a3\u00a5\u20b9]/g, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '');

  if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return isParenNeg ? -Math.abs(num) : num;
}

export function parsePageRange(rangeStr: string, totalPages: number): Set<number> {
  const set = new Set<number>();
  const clean = rangeStr.trim();
  if (!clean) {
    for (let i = 1; i <= totalPages; i += 1) set.add(i);
    return set;
  }
  for (const part of clean.split(',')) {
    const token = part.trim();
    const m = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      const a = Math.max(1, parseInt(m[1], 10));
      const b = Math.min(totalPages, parseInt(m[2], 10));
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      for (let p = lo; p <= hi; p += 1) set.add(p);
      continue;
    }
    const single = parseInt(token, 10);
    if (!Number.isNaN(single) && single >= 1 && single <= totalPages) set.add(single);
  }
  if (set.size === 0) {
    for (let i = 1; i <= totalPages; i += 1) set.add(i);
  }
  return set;
}

export async function loadPdfForExcel(
  file: File,
  onProgress?: (cur: number, tot: number) => void
): Promise<LoadedPdfTableData> {
  const buf = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(buf);

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const rawPageSegments: LoadedPdfTableData['rawPageSegments'] = [];

  for (let p = 1; p <= doc.numPages; p += 1) {
    onProgress?.(p, doc.numPages);
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const segments: PdfTextSegment[] = [];

    for (const item of tc.items) {
      const ti = item as unknown as TextItemLike;
      if (!ti || typeof ti.str !== 'string' || !ti.transform) continue;
      if (!ti.str.trim()) continue;
      const tx = pdfjsLib.Util.transform(vp.transform, ti.transform);
      const h = Math.max(6, Math.hypot(tx[2], tx[3]) || ti.height || 10);
      segments.push({
        str: ti.str,
        vx: tx[4],
        vy: tx[5] - h * 0.8,
        vw: Math.max(1, ti.width),
        vh: h,
      });
    }

    rawPageSegments.push({
      pageNumber: p,
      pageWidth: vp.width,
      segments,
    });
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: doc.numPages,
    rawPageSegments,
  };
}

function groupSegmentsIntoRows(segments: PdfTextSegment[]): PdfTextSegment[][] {
  const sorted = [...segments].sort((a, b) => a.vy - b.vy || a.vx - b.vx);
  const groups: PdfTextSegment[][] = [];

  for (const seg of sorted) {
    const prev = groups[groups.length - 1];
    if (!prev) {
      groups.push([seg]);
      continue;
    }
    const refY = prev[0].vy;
    const tol = Math.max(3.5, prev[0].vh * 0.48);
    if (Math.abs(seg.vy - refY) <= tol) {
      prev.push(seg);
    } else {
      groups.push([seg]);
    }
  }

  for (const g of groups) g.sort((a, b) => a.vx - b.vx);
  return groups;
}

function mergeHorizontalSpans(
  rowSegs: PdfTextSegment[]
): Array<{ text: string; x: number; endX: number }> {
  const cells: Array<{ text: string; x: number; endX: number }> = [];
  for (const seg of rowSegs) {
    const prev = cells[cells.length - 1];
    const gap = prev ? seg.vx - prev.endX : Infinity;
    // Close words in same column get joined; wider visual gaps create separate Excel cells
    const colGapThreshold = Math.max(9, seg.vh * 1.15);
    if (prev && gap <= colGapThreshold) {
      const needsSpace = gap > Math.max(1.6, seg.vh * 0.16);
      prev.text = `${prev.text}${needsSpace && !prev.text.endsWith(' ') && !seg.str.startsWith(' ') ? ' ' : ''}${seg.str}`;
      prev.endX = Math.max(prev.endX, seg.vx + seg.vw);
    } else {
      cells.push({
        text: seg.str.trim(),
        x: seg.vx,
        endX: seg.vx + seg.vw,
      });
    }
  }
  return cells.filter((c) => c.text.length > 0);
}

function detectColumnAnchors(
  allRowCells: Array<Array<{ text: string; x: number; endX: number }>>
): number[] {
  const xs: number[] = [];
  for (const row of allRowCells) {
    for (const c of row) xs.push(c.x);
  }
  xs.sort((a, b) => a - b);
  if (xs.length === 0) return [0];

  const clusters: Array<{ sum: number; count: number }> = [];
  const tol = 24;
  for (const x of xs) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(x - last.sum / last.count) <= tol) {
      last.sum += x;
      last.count += 1;
    } else {
      clusters.push({ sum: x, count: 1 });
    }
  }

  return clusters.map((cl) => cl.sum / cl.count);
}

function assignCellsToAnchors(
  rowCells: Array<{ text: string; x: number; endX: number }>,
  anchors: number[]
): string[] {
  const cols = new Array<string>(anchors.length).fill('');
  for (const cell of rowCells) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < anchors.length; i += 1) {
      const d = Math.abs(cell.x - anchors[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    cols[bestIdx] = cols[bestIdx] ? `${cols[bestIdx]} ${cell.text}` : cell.text;
  }
  return cols;
}

const BANK_NOISE_RE = /^(page\s+\d+\s*(of|\/)\s*\d+|continued on next page)$/i;

export function buildTableExtraction(
  data: LoadedPdfTableData,
  mode: TableExtractionMode,
  selectedPages: Set<number>,
  includePageNumberColumn: boolean
): ExcelBuildResult {
  const sheets: ExtractedSheetPage[] = [];
  const combinedRows: string[][] = [];
  let maxCols = 1;
  let numericCellsCount = 0;

  for (const pg of data.rawPageSegments) {
    if (!selectedPages.has(pg.pageNumber)) continue;
    const rowGroups = groupSegmentsIntoRows(pg.segments);
    let pageRows: string[][];

    if (mode === 'raw-lines') {
      pageRows = rowGroups
        .map((g) => [
          g
            .map((s) => s.str.trim())
            .join(' ')
            .trim(),
        ])
        .filter((r) => r[0].length > 0);
    } else {
      const mergedRows = rowGroups.map((g) => mergeHorizontalSpans(g)).filter((r) => r.length > 0);

      const filteredRows =
        mode === 'bank-statement'
          ? mergedRows.filter((r) => {
              const joined = r
                .map((c) => c.text)
                .join(' ')
                .trim();
              return !BANK_NOISE_RE.test(joined);
            })
          : mergedRows;

      const anchors = detectColumnAnchors(filteredRows);
      pageRows = filteredRows.map((r) => assignCellsToAnchors(r, anchors));
    }

    if (includePageNumberColumn) {
      pageRows = pageRows.map((r) => [String(pg.pageNumber), ...r]);
    }

    for (const r of pageRows) {
      if (r.length > maxCols) maxCols = r.length;
      for (const c of r) {
        if (tryParseNumericCell(c) !== null) numericCellsCount += 1;
      }
    }

    sheets.push({ pageNumber: pg.pageNumber, rows: pageRows });
    combinedRows.push(...pageRows);
  }

  return {
    sheets,
    combinedRows,
    totalRows: combinedRows.length,
    maxCols,
    numericCellsCount,
  };
}

function buildWorksheetXml(rows: string[][], maxCols: number): string {
  const colWidths = new Array<number>(Math.max(1, maxCols)).fill(12);
  for (const row of rows.slice(0, 300)) {
    for (let c = 0; c < row.length; c += 1) {
      const len = Math.min(54, Math.max(8, (row[c] ?? '').length + 3));
      if (len > colWidths[c]) colWidths[c] = len;
    }
  }

  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const sheetDataXml = rows
    .map((row, rIdx) => {
      const rNum = rIdx + 1;
      const cellsXml = row
        .map((val, cIdx) => {
          if (!val) return '';
          const ref = `${colIndexToLetter(cIdx)}${rNum}`;
          const num = rIdx === 0 ? null : tryParseNumericCell(val);
          const styleAttr = rIdx === 0 ? ' s="1"' : '';
          if (num !== null) {
            return `<c r="${ref}"${styleAttr}><v>${num}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t xml:space="preserve">${xmlEscape(val)}</t></is></c>`;
        })
        .filter(Boolean)
        .join('');
      return `<row r="${rNum}">${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${sheetDataXml}</sheetData>
</worksheet>`;
}

export async function generateXlsxBlob(
  result: ExcelBuildResult,
  layout: SheetLayoutMode
): Promise<Blob> {
  const zip = new JSZip();

  const sheetDefs: Array<{ name: string; rows: string[][] }> =
    layout === 'per-page' && result.sheets.length > 0
      ? result.sheets.map((s) => ({ name: `Page ${s.pageNumber}`, rows: s.rows }))
      : [{ name: 'Data', rows: result.combinedRows }];

  const contentTypesOverrides = sheetDefs
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${contentTypesOverrides}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  const sheetsXml = sheetDefs
    .map(
      (s, i) =>
        `<sheet name="${xmlEscape(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    )
    .join('');

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetsXml}</sheets>
</workbook>`
  );

  const wbRels = sheetDefs
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('');

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${wbRels}
  <Relationship Id="rId${sheetDefs.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`
  );

  sheetDefs.forEach((s, i) => {
    zip.file(`xl/worksheets/sheet${i + 1}.xml`, buildWorksheetXml(s.rows, result.maxCols));
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function generateCsvBlob(rows: string[][]): Blob {
  const esc = (v: string) => {
    if (/[",\n\r]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
    return v;
  };
  const body = rows.map((r) => r.map((c) => esc(c ?? '')).join(',')).join('\r\n');
  // Prepend UTF-8 BOM so Excel opens CJK, Cyrillic & accented characters cleanly
  return new Blob(['\uFEFF', body], { type: 'text/csv;charset=utf-8' });
}

export function generateTsvText(rows: string[][]): string {
  return rows.map((r) => r.map((c) => (c ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
}
