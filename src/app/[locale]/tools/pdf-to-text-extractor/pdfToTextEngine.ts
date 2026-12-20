export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
  usedOcr: boolean;
}

export interface ExtractedPdfResult {
  fileName: string;
  fileSize: number;
  pageCount: number;
  pages: ExtractedPdfPage[];
  combinedText: string;
  ocrPagesCount: number;
}

export type OcrMode = 'off' | 'auto';

interface PdfTextItem {
  str?: string;
  transform?: number[];
  hasEOL?: boolean;
}

function reconstructLines(items: PdfTextItem[]): string {
  const lines: string[] = [];
  let currentLine = '';
  let lastY: number | null = null;

  for (const item of items) {
    const str = item.str ?? '';
    if (!str && !item.hasEOL) continue;

    const y = item.transform ? Math.round(item.transform[5]) : null;
    if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
      if (currentLine.trim()) lines.push(currentLine.trimEnd());
      currentLine = str;
    } else {
      if (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')) {
        currentLine += ' ';
      }
      currentLine += str;
    }

    if (item.hasEOL) {
      if (currentLine.trim()) lines.push(currentLine.trimEnd());
      currentLine = '';
      lastY = null;
    } else if (y !== null) {
      lastY = y;
    }
  }

  if (currentLine.trim()) {
    lines.push(currentLine.trimEnd());
  }

  return lines.join('\n').trim();
}

export async function extractTextFromPdfFile(
  file: File,
  options: {
    ocrMode: OcrMode;
    includePageHeaders: boolean;
    onProgress?: (curPage: number, totalPages: number) => void;
  }
): Promise<ExtractedPdfResult> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buffer }).promise;
  const totalPages = doc.numPages;

  const pages: ExtractedPdfPage[] = [];
  let ocrPagesCount = 0;

  for (let p = 1; p <= totalPages; p++) {
    options.onProgress?.(p, totalPages);
    const page = await doc.getPage(p);
    const textContent = await page.getTextContent();
    let text = reconstructLines(textContent.items as PdfTextItem[]);
    let usedOcr = false;

    if (options.ocrMode === 'auto' && text.replace(/\s+/g, '').length < 20) {
      try {
        const viewport = page.getViewport({ scale: 1.8 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, canvas, viewport }).promise;
          const tesseract = await import('tesseract.js');
          const res = await tesseract.recognize(canvas, 'eng');
          const ocrText = (res.data?.text ?? '').trim();
          if (ocrText.length > text.length) {
            text = ocrText;
            usedOcr = true;
            ocrPagesCount++;
          }
        }
      } catch {
        // Ignore OCR failure on individual page and keep native text
      }
    }

    pages.push({ pageNumber: p, text, usedOcr });
  }

  const combinedText = pages
    .map((pg) =>
      options.includePageHeaders ? `--- Page ${pg.pageNumber} ---\n${pg.text}`.trim() : pg.text
    )
    .filter(Boolean)
    .join('\n\n');

  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: totalPages,
    pages,
    combinedText,
    ocrPagesCount,
  };
}
