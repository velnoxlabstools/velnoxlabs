import JSZip from 'jszip';
import { jsPDF } from 'jspdf';

export type PaperSizeOption = 'letter' | 'a4' | 'legal';
export type OrientationOption = 'landscape' | 'portrait';
export type FitModeOption = 'fit-columns' | 'fit-one-page' | 'actual-scale';

export interface ParsedSpreadsheetSheet {
  name: string;
  rows: string[][];
  maxCols: number;
}

export interface ParsedSpreadsheetFile {
  fileName: string;
  fileSize: number;
  sheets: ParsedSpreadsheetSheet[];
}

export interface ExcelToPdfOptions {
  paperSize: PaperSizeOption;
  orientation: OrientationOption;
  fitMode: FitModeOption;
  showGridlines: boolean;
  boldFirstRow: boolean;
  repeatHeaderRow: boolean;
  selectedSheetIndices: Set<number>;
  marginPt: number;
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

export function parseCsvToRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function parseSharedStringsXml(xmlText: string): string[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const items = Array.from(doc.getElementsByTagName('si'));
  return items.map((si) =>
    Array.from(si.getElementsByTagName('t'))
      .map((t) => t.textContent ?? '')
      .join('')
  );
}

function parseWorksheetXml(
  xmlText: string,
  sharedStrings: string[]
): { rows: string[][]; maxCols: number } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const rowNodes = Array.from(doc.getElementsByTagName('row'));
  const rows: string[][] = [];
  let maxCols = 1;

  for (const rNode of rowNodes) {
    const cellNodes = Array.from(rNode.getElementsByTagName('c'));
    const rowArr: string[] = [];

    for (const cNode of cellNodes) {
      const ref = cNode.getAttribute('r') || '';
      const colMatch = ref.match(/^([A-Z]+)/i);
      const colIdx = colMatch ? colLettersToIndex(colMatch[1].toUpperCase()) : rowArr.length;
      const cellType = cNode.getAttribute('t') || '';

      let value = '';
      if (cellType === 's') {
        const vNode = cNode.getElementsByTagName('v')[0];
        const sIdx = vNode ? parseInt(vNode.textContent ?? '', 10) : -1;
        value = Number.isNaN(sIdx) || sIdx < 0 ? '' : (sharedStrings[sIdx] ?? '');
      } else if (cellType === 'inlineStr') {
        const tNodes = Array.from(cNode.getElementsByTagName('t'));
        value = tNodes.map((t) => t.textContent ?? '').join('');
      } else if (cellType === 'b') {
        const vNode = cNode.getElementsByTagName('v')[0];
        value = vNode?.textContent === '1' ? 'TRUE' : 'FALSE';
      } else {
        const vNode = cNode.getElementsByTagName('v')[0];
        value = vNode?.textContent ?? '';
      }

      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = value;
      if (colIdx + 1 > maxCols) maxCols = colIdx + 1;
    }

    if (rowArr.some((c) => c.trim().length > 0)) {
      rows.push(rowArr);
    }
  }

  return { rows, maxCols };
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheetFile> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || file.type === 'text/csv') {
    const text = await file.text();
    const normalized = lower.endsWith('.tsv') ? text.replace(/\t/g, ',') : text;
    const rows = parseCsvToRows(normalized);
    const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 1);
    return {
      fileName: file.name,
      fileSize: file.size,
      sheets: [{ name: file.name.replace(/\.(csv|tsv)$/i, '') || 'Sheet1', rows, maxCols }],
    };
  }

  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  let sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    sharedStrings = parseSharedStringsXml(await ssFile.async('text'));
  }

  const sheetMeta: Array<{ name: string; target: string }> = [];
  const wbFile = zip.file('xl/workbook.xml');
  const relsFile = zip.file('xl/_rels/workbook.xml.rels');

  if (wbFile && relsFile) {
    const parser = new DOMParser();
    const relsDoc = parser.parseFromString(await relsFile.async('text'), 'application/xml');
    const relMap = new Map<string, string>();
    for (const rel of Array.from(relsDoc.getElementsByTagName('Relationship'))) {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      if (id && target) {
        const cleanTarget = target.startsWith('/')
          ? target.slice(1)
          : `xl/${target.replace(/^xl\//, '')}`;
        relMap.set(id, cleanTarget);
      }
    }

    const wbDoc = parser.parseFromString(await wbFile.async('text'), 'application/xml');
    for (const sh of Array.from(wbDoc.getElementsByTagName('sheet'))) {
      const name = sh.getAttribute('name') || 'Sheet';
      const rId = sh.getAttribute('r:id') || '';
      const target = relMap.get(rId);
      if (target) sheetMeta.push({ name, target });
    }
  }

  const sheets: ParsedSpreadsheetSheet[] = [];
  if (sheetMeta.length > 0) {
    for (const meta of sheetMeta) {
      const wf = zip.file(meta.target);
      if (!wf) continue;
      const parsed = parseWorksheetXml(await wf.async('text'), sharedStrings);
      if (parsed.rows.length > 0) {
        sheets.push({ name: meta.name, rows: parsed.rows, maxCols: parsed.maxCols });
      }
    }
  } else {
    // Fallback: scan xl/worksheets/sheet*.xml
    const wsNames = Object.keys(zip.files)
      .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n))
      .sort();
    for (let i = 0; i < wsNames.length; i += 1) {
      const wf = zip.file(wsNames[i]);
      if (!wf) continue;
      const parsed = parseWorksheetXml(await wf.async('text'), sharedStrings);
      if (parsed.rows.length > 0) {
        sheets.push({ name: `Sheet ${i + 1}`, rows: parsed.rows, maxCols: parsed.maxCols });
      }
    }
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    sheets,
  };
}

function getPageDimsPt(size: PaperSizeOption, orientation: OrientationOption): [number, number] {
  const portrait: Record<PaperSizeOption, [number, number]> = {
    letter: [612, 792],
    a4: [595.28, 841.89],
    legal: [612, 1008],
  };
  const [w, h] = portrait[size];
  return orientation === 'landscape' ? [h, w] : [w, h];
}

export function generatePdfFromSpreadsheet(
  parsed: ParsedSpreadsheetFile,
  options: ExcelToPdfOptions
): Blob {
  const [pageW, pageH] = getPageDimsPt(options.paperSize, options.orientation);
  const doc = new jsPDF({
    orientation: options.orientation,
    unit: 'pt',
    format: [pageW, pageH],
  });

  const activeSheets = parsed.sheets.filter((_, idx) => options.selectedSheetIndices.has(idx));
  const sheetsToRender = activeSheets.length > 0 ? activeSheets : parsed.sheets.slice(0, 1);
  const margin = Math.max(12, Math.min(60, options.marginPt));
  const availW = pageW - margin * 2;
  const availH = pageH - margin * 2;

  sheetsToRender.forEach((sheet, sheetIdx) => {
    if (sheetIdx > 0) doc.addPage([pageW, pageH], options.orientation);

    const rows = sheet.rows;
    if (rows.length === 0) return;

    const numCols = Math.max(1, sheet.maxCols);

    // Measure proportional column weights from content lengths
    const colWeights = new Array<number>(numCols).fill(8);
    for (const r of rows.slice(0, 150)) {
      for (let c = 0; c < numCols; c += 1) {
        const len = Math.min(36, Math.max(5, (r[c] ?? '').length + 2));
        if (len > colWeights[c]) colWeights[c] = len;
      }
    }
    const totalWeight = colWeights.reduce((s, w) => s + w, 0);

    let colWidths: number[];
    let fontSize: number;
    let rowHeight: number;

    if (options.fitMode === 'fit-one-page') {
      colWidths = colWeights.map((w) => (w / totalWeight) * availW);
      const maxRowHByPage = availH / Math.max(1, rows.length);
      const maxFontByCols = Math.min(10, Math.max(4, availW / (totalWeight * 0.56)));
      rowHeight = Math.max(7.5, Math.min(18, maxRowHByPage));
      fontSize = Math.max(4, Math.min(maxFontByCols, rowHeight * 0.62));
    } else if (options.fitMode === 'fit-columns') {
      colWidths = colWeights.map((w) => (w / totalWeight) * availW);
      const idealFont = availW / Math.max(1, totalWeight * 0.56);
      fontSize = Math.max(5.5, Math.min(10.5, idealFont));
      rowHeight = Math.max(11, fontSize * 1.65);
    } else {
      // Actual readable scale (clamped cleanly to page width)
      fontSize = 9.5;
      rowHeight = 16;
      const rawWidths = colWeights.map((w) => w * 5.8);
      const sumRaw = rawWidths.reduce((s, w) => s + w, 0);
      colWidths = sumRaw > availW ? rawWidths.map((w) => (w / sumRaw) * availW) : rawWidths;
    }

    const drawRow = (rowVals: string[], y: number, isHeader: boolean) => {
      if (isHeader && options.boldFirstRow) {
        doc.setFillColor(226, 232, 240);
        doc.rect(
          margin,
          y,
          colWidths.reduce((s, w) => s + w, 0),
          rowHeight,
          'F'
        );
      }

      doc.setFont('helvetica', isHeader && options.boldFirstRow ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      doc.setTextColor(15, 23, 42);

      let x = margin;
      for (let c = 0; c < numCols; c += 1) {
        const cw = colWidths[c];
        if (options.showGridlines) {
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.45);
          doc.rect(x, y, cw, rowHeight);
        }

        const raw = (rowVals[c] ?? '').replace(/[\r\n]+/g, ' ');
        if (raw) {
          const maxTextW = Math.max(4, cw - 5);
          let txt = raw;
          if (doc.getTextWidth(txt) > maxTextW) {
            while (txt.length > 1 && doc.getTextWidth(`${txt}…`) > maxTextW) {
              txt = txt.slice(0, -1);
            }
            txt = `${txt}…`;
          }
          doc.text(txt, x + 2.5, y + rowHeight * 0.68);
        }
        x += cw;
      }
    };

    let y = margin;
    // Title line for multi-sheet clarity
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(Math.min(11, fontSize + 2));
    doc.setTextColor(30, 41, 59);
    doc.text(sheet.name, margin, y + 8);
    y += 14;

    const headerRow = rows[0];
    for (let rIdx = 0; rIdx < rows.length; rIdx += 1) {
      if (y + rowHeight > pageH - margin && options.fitMode !== 'fit-one-page') {
        doc.addPage([pageW, pageH], options.orientation);
        y = margin;
        if (options.repeatHeaderRow && rIdx > 0) {
          drawRow(headerRow, y, true);
          y += rowHeight;
        }
      }
      drawRow(rows[rIdx], y, rIdx === 0);
      y += rowHeight;
    }
  });

  return doc.output('blob');
}
