export interface LoadedPdfInfo {
  fileName: string;
  fileSize: number;
  pageCount: number;
  rawBytes: ArrayBuffer;
}

export async function loadPdfInfo(file: File): Promise<LoadedPdfInfo> {
  const { PDFDocument } = await import('pdf-lib');
  const rawBytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(rawBytes, { ignoreEncryption: false });
  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: doc.getPageCount(),
    rawBytes,
  };
}

export function parsePageSelection(input: string, maxPage: number): number[] {
  const selected = new Set<number>();
  const parts = input.split(/[,\s]+/).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-');
      const a = Number.parseInt(aStr, 10);
      const b = Number.parseInt(bStr, 10);
      if (!Number.isNaN(a) && !Number.isNaN(b)) {
        const start = Math.max(1, Math.min(a, b));
        const end = Math.min(maxPage, Math.max(a, b));
        for (let i = start; i <= end; i++) selected.add(i);
      }
    } else {
      const n = Number.parseInt(part, 10);
      if (!Number.isNaN(n) && n >= 1 && n <= maxPage) selected.add(n);
    }
  }
  return Array.from(selected).sort((x, y) => x - y);
}

export async function buildFilteredPdf(
  rawBytes: ArrayBuffer,
  selectedPages1Based: number[],
  mode: 'delete' | 'extract'
): Promise<{ blob: Blob; outputPageCount: number }> {
  const { PDFDocument } = await import('pdf-lib');
  const srcDoc = await PDFDocument.load(rawBytes.slice(0), { ignoreEncryption: false });
  const total = srcDoc.getPageCount();
  const selectedSet = new Set(selectedPages1Based);

  const keepIndices: number[] = [];
  for (let i = 1; i <= total; i++) {
    if (mode === 'extract' && selectedSet.has(i)) keepIndices.push(i - 1);
    if (mode === 'delete' && !selectedSet.has(i)) keepIndices.push(i - 1);
  }

  if (keepIndices.length === 0) {
    throw new Error('NO_PAGES_LEFT');
  }

  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(srcDoc, keepIndices);
  copied.forEach((pg) => outDoc.addPage(pg));

  const saved = await outDoc.save();
  const copy = new Uint8Array(saved.byteLength);
  copy.set(saved);

  return {
    blob: new Blob([copy], { type: 'application/pdf' }),
    outputPageCount: keepIndices.length,
  };
}
