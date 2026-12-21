export interface RepairPdfReport {
  fileName: string;
  originalSize: number;
  repairedSize: number;
  recoveredPages: number;
  method: 'structural' | 'visual';
  notes: string[];
  repairedBlob: Blob;
}

function patchHeaderAndEof(raw: Uint8Array): { bytes: Uint8Array; notes: string[] } {
  const notes: string[] = [];
  const decoder = new TextDecoder('latin1');
  const encoder = new TextEncoder();

  const headStr = decoder.decode(raw.subarray(0, Math.min(1024, raw.length)));
  const headerIdx = headStr.indexOf('%PDF-');
  let patched = raw;

  if (headerIdx > 0) {
    patched = patched.subarray(headerIdx);
    notes.push('Trimmed garbage bytes before %PDF- header.');
  } else if (headerIdx === -1) {
    const prefix = encoder.encode('%PDF-1.7\n');
    const merged = new Uint8Array(prefix.length + patched.length);
    merged.set(prefix, 0);
    merged.set(patched, prefix.length);
    patched = merged;
    notes.push('Added missing %PDF-1.7 header.');
  }

  const tailStr = decoder.decode(patched.subarray(Math.max(0, patched.length - 1024)));
  if (!tailStr.includes('%%EOF')) {
    const suffix = encoder.encode('\n%%EOF\n');
    const merged = new Uint8Array(patched.length + suffix.length);
    merged.set(patched, 0);
    merged.set(suffix, patched.length);
    patched = merged;
    notes.push('Appended missing %%EOF end-of-file marker.');
  }

  return { bytes: patched, notes };
}

export async function repairCorruptedPdf(
  file: File,
  onProgress?: (curPage: number, totalPages: number) => void
): Promise<RepairPdfReport> {
  const rawBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(rawBuffer);
  const { bytes: patched, notes } = patchHeaderAndEof(rawBytes);

  // Stage 1 & 2: Structural rebuild via pdf-lib
  try {
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(patched, {
      ignoreEncryption: true,
      updateMetadata: false,
    });
    const pageCount = doc.getPageCount();
    if (pageCount > 0) {
      const rebuilt = await doc.save({ useObjectStreams: false });
      const copy = new Uint8Array(rebuilt.byteLength);
      copy.set(rebuilt);
      const repairedBlob = new Blob([copy], { type: 'application/pdf' });
      notes.push(`Rebuilt PDF cross-reference table (${pageCount} pages preserved).`);
      return {
        fileName: file.name,
        originalSize: file.size,
        repairedSize: repairedBlob.size,
        recoveredPages: pageCount,
        method: 'structural',
        notes,
        repairedBlob,
      };
    }
  } catch {
    notes.push('Structural rebuild failed; attempting visual page recovery...');
  }

  // Stage 3: Visual page salvage via pdfjs-dist + jsPDF
  const [pdfjs, jspdfModule] = await Promise.all([import('pdfjs-dist'), import('jspdf')]);
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

  const srcDoc = await pdfjs.getDocument({ data: patched.slice(0) }).promise;
  const totalPages = srcDoc.numPages;
  const { jsPDF } = jspdfModule;
  let outDoc: InstanceType<typeof jsPDF> | null = null;
  let recovered = 0;

  for (let p = 1; p <= totalPages; p++) {
    onProgress?.(p, totalPages);
    try {
      const page = await srcDoc.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1.8 });

      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      await page.render({ canvasContext: ctx, canvas, viewport }).promise;
      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      const orientation = baseViewport.width > baseViewport.height ? 'landscape' : 'portrait';

      if (!outDoc) {
        outDoc = new jsPDF({
          orientation,
          unit: 'pt',
          format: [baseViewport.width, baseViewport.height],
        });
      } else {
        outDoc.addPage([baseViewport.width, baseViewport.height], orientation);
      }

      outDoc.addImage(imgData, 'JPEG', 0, 0, baseViewport.width, baseViewport.height);
      recovered++;
    } catch {
      notes.push(`Skipped unreadable page ${p}.`);
    }
  }

  if (!outDoc || recovered === 0) {
    throw new Error('Could not recover any readable pages from this PDF.');
  }

  notes.push(`Salvaged ${recovered} of ${totalPages} pages into a clean PDF.`);
  const repairedBlob = outDoc.output('blob');

  return {
    fileName: file.name,
    originalSize: file.size,
    repairedSize: repairedBlob.size,
    recoveredPages: recovered,
    method: 'visual',
    notes,
    repairedBlob,
  };
}
