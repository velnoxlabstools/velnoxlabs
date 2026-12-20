export type OcrLanguage = 'eng' | 'spa' | 'fra' | 'deu' | 'ita' | 'por';

export interface SearchablePdfResult {
  fileName: string;
  pageCount: number;
  pdfBlob: Blob;
  extractedText: string;
}

export async function convertScannedPdfToSearchable(
  file: File,
  options: {
    lang: OcrLanguage;
    onProgress?: (curPage: number, totalPages: number) => void;
  }
): Promise<SearchablePdfResult> {
  const [pdfjs, tesseract, jspdfModule] = await Promise.all([
    import('pdfjs-dist'),
    import('tesseract.js'),
    import('jspdf'),
  ]);

  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

  const buffer = await file.arrayBuffer();
  const srcDoc = await pdfjs.getDocument({ data: buffer }).promise;
  const totalPages = srcDoc.numPages;

  const { jsPDF } = jspdfModule;
  let outDoc: InstanceType<typeof jsPDF> | null = null;
  const allTexts: string[] = [];

  for (let p = 1; p <= totalPages; p++) {
    options.onProgress?.(p, totalPages);
    const page = await srcDoc.getPage(p);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderScale = 1.6;
    const viewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    const imgData = canvas.toDataURL('image/jpeg', 0.85);

    const pageW = baseViewport.width;
    const pageH = baseViewport.height;
    const orientation = pageW > pageH ? 'landscape' : 'portrait';

    if (!outDoc) {
      outDoc = new jsPDF({
        orientation,
        unit: 'pt',
        format: [pageW, pageH],
      });
    } else {
      outDoc.addPage([pageW, pageH], orientation);
    }

    // Draw original scanned page image
    outDoc.addImage(imgData, 'JPEG', 0, 0, pageW, pageH);

    // Run OCR on the rendered page image
    const ocrResult = await tesseract.recognize(canvas, options.lang);
    const text = (ocrResult.data?.text ?? '').trim();
    allTexts.push(`--- Page ${p} ---\n${text}`);

    // Embed invisible searchable/selectable text layer
    if (text) {
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const scaleX = pageW / canvas.width;
      const scaleY = pageH / canvas.height;
      outDoc.setFontSize(Math.max(8, Math.min(12, 12 * scaleY * 1.1)));
      outDoc.setTextColor(255, 255, 255);

      const lineStep = Math.max(11, (pageH - 36) / Math.max(lines.length, 1));
      lines.forEach((line, idx) => {
        const y = Math.min(pageH - 12, 24 + idx * lineStep);
        const x = Math.max(12, 18 * scaleX);
        outDoc?.text(line, x, y, { renderingMode: 'invisible' });
      });
    }
  }

  if (!outDoc) {
    throw new Error('No pages found in PDF.');
  }

  const pdfBlob = outDoc.output('blob');
  return {
    fileName: file.name,
    pageCount: totalPages,
    pdfBlob,
    extractedText: allTexts.join('\n\n'),
  };
}
