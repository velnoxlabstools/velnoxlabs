export type DocxExportMode = 'editable' | 'hybrid' | 'text';

export type OcrMode = 'auto' | 'force' | 'off';

export type OcrLanguageCode =
  'eng' | 'deu' | 'spa' | 'fra' | 'ita' | 'por' | 'rus' | 'jpn' | 'kor' | 'chi_sim';

export interface TextParagraph {
  kind: 'h1' | 'h2' | 'bullet' | 'body';
  text: string;
}

export interface ExtractedPage {
  pageNumber: number;
  paragraphs: TextParagraph[];
  usedOcr: boolean;
  charCount: number;
  wordCount: number;
  previewDataUrl?: string;
  previewWidth?: number;
  previewHeight?: number;
}

export interface ExtractionProgress {
  currentPage: number;
  totalPages: number;
  stage: 'reading' | 'ocr' | 'building' | 'done';
  percent: number;
}

interface RawSpan {
  str: string;
  x: number;
  y: number;
  fontSize: number;
  width: number;
  hasEOL: boolean;
}

function escapeXml(str: string): string {
  // Strip invalid XML control chars while keeping tabs & newlines clean
  const cleaned = str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function median(values: number[]): number {
  if (values.length === 0) return 11;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function isBulletLine(line: string): boolean {
  return /^(?:[•●◦▪▫–—\-*]\s+|\d+[.)]\s+|[a-zA-Z][.)]\s+)/.test(line.trim());
}

function parsePlainTextToParagraphs(rawText: string): TextParagraph[] {
  const lines = rawText.replace(/\r/g, '').split('\n');
  const blocks: TextParagraph[] = [];
  let buffer = '';

  const flush = () => {
    const clean = buffer.trim();
    if (!clean) {
      buffer = '';
      return;
    }
    if (isBulletLine(clean)) {
      blocks.push({ kind: 'bullet', text: clean });
    } else if (clean.length <= 68 && !/[.!?,;]$/.test(clean) && blocks.length === 0) {
      blocks.push({ kind: 'h1', text: clean });
    } else {
      blocks.push({ kind: 'body', text: clean });
    }
    buffer = '';
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (isBulletLine(trimmed)) {
      flush();
      blocks.push({ kind: 'bullet', text: trimmed });
      continue;
    }
    if (!buffer) {
      buffer = trimmed;
    } else if (buffer.endsWith('-')) {
      buffer = buffer.slice(0, -1) + trimmed;
    } else {
      buffer += ` ${trimmed}`;
    }
  }
  flush();
  return blocks;
}

function buildParagraphsFromSpans(spans: RawSpan[]): TextParagraph[] {
  const nonEmpty = spans.filter((s) => s.str.trim().length > 0);
  if (nonEmpty.length === 0) return [];

  const bodySize = median(nonEmpty.map((s) => s.fontSize || 11));

  // Group spans into horizontal visual lines based on baseline Y coordinate
  const sortedByY = [...nonEmpty].sort((a, b) => {
    if (Math.abs(a.y - b.y) <= Math.max(a.fontSize, b.fontSize) * 0.45) {
      return a.x - b.x;
    }
    return b.y - a.y; // PDF Y goes bottom -> top
  });

  interface VisualLine {
    y: number;
    fontSize: number;
    text: string;
  }

  const lines: VisualLine[] = [];
  let currentLineSpans: RawSpan[] = [];
  let anchorY = sortedByY[0].y;

  const commitLine = () => {
    if (currentLineSpans.length === 0) return;
    currentLineSpans.sort((a, b) => a.x - b.x);
    let lineText = '';
    let prevRight = currentLineSpans[0].x;
    const avgSize = median(currentLineSpans.map((s) => s.fontSize));

    for (let i = 0; i < currentLineSpans.length; i += 1) {
      const sp = currentLineSpans[i];
      const chunk = sp.str.trim();
      if (!chunk) continue;
      if (i > 0) {
        const gap = sp.x - prevRight;
        if (gap > avgSize * 0.22 && !lineText.endsWith(' ')) {
          lineText += ' ';
        }
      }
      lineText += chunk;
      prevRight = sp.x + Math.max(sp.width, chunk.length * sp.fontSize * 0.42);
    }

    const clean = lineText.replace(/\s+/g, ' ').trim();
    if (clean) {
      lines.push({ y: anchorY, fontSize: avgSize, text: clean });
    }
    currentLineSpans = [];
  };

  for (const sp of sortedByY) {
    const tol = Math.max(sp.fontSize, bodySize) * 0.48;
    if (Math.abs(sp.y - anchorY) <= tol) {
      currentLineSpans.push(sp);
    } else {
      commitLine();
      anchorY = sp.y;
      currentLineSpans = [sp];
    }
  }
  commitLine();

  if (lines.length === 0) return [];

  // Merge visual lines into logical paragraphs
  const paragraphs: TextParagraph[] = [];
  let paraText = '';
  let paraKind: TextParagraph['kind'] = 'body';
  let prevLineY = lines[0].y;
  let prevLineSize = lines[0].fontSize;

  const classifyLineKind = (line: VisualLine): TextParagraph['kind'] => {
    if (isBulletLine(line.text)) return 'bullet';
    if (line.fontSize >= bodySize * 1.38 && line.text.length <= 120) return 'h1';
    if (line.fontSize >= bodySize * 1.16 && line.text.length <= 110) return 'h2';
    return 'body';
  };

  const flushPara = () => {
    const trimmed = paraText.trim();
    if (trimmed) {
      paragraphs.push({ kind: paraKind, text: trimmed });
    }
    paraText = '';
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineKind = classifyLineKind(line);
    const yGap = prevLineY - line.y;
    const isLargeGap = i > 0 && yGap > Math.max(line.fontSize, prevLineSize) * 1.55;
    const kindChanged = i > 0 && (lineKind !== paraKind || lineKind === 'bullet');

    if (i === 0) {
      paraKind = lineKind;
      paraText = line.text;
    } else if (isLargeGap || kindChanged) {
      flushPara();
      paraKind = lineKind;
      paraText = line.text;
    } else {
      if (paraText.endsWith('-')) {
        paraText = paraText.slice(0, -1) + line.text;
      } else {
        paraText += ` ${line.text}`;
      }
    }

    prevLineY = line.y;
    prevLineSize = line.fontSize;
  }
  flushPara();

  return paragraphs;
}

export async function extractPdfPages(
  pdfBytes: ArrayBuffer,
  options: {
    ocrMode: OcrMode;
    ocrLang: OcrLanguageCode;
    capturePagePreviews: boolean;
    onProgress?: (info: ExtractionProgress) => void;
  }
): Promise<ExtractedPage[]> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(pdfBytes.slice(0)) }).promise;
  const totalPages = doc.numPages;
  const results: ExtractedPage[] = [];

  let ocrWorker: Awaited<ReturnType<typeof import('tesseract.js').createWorker>> | null = null;

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      options.onProgress?.({
        currentPage: pageNum,
        totalPages,
        stage: 'reading',
        percent: Math.round(((pageNum - 0.8) / totalPages) * 100),
      });

      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();

      const spans: RawSpan[] = [];
      for (const item of textContent.items) {
        if ('str' in item && typeof item.str === 'string') {
          const t = item.transform as number[];
          spans.push({
            str: item.str,
            x: t[4] ?? 0,
            y: t[5] ?? 0,
            fontSize: Math.hypot(t[0] ?? 11, t[1] ?? 0) || 11,
            width: typeof item.width === 'number' ? item.width : 0,
            hasEOL: Boolean(item.hasEOL),
          });
        }
      }

      let paragraphs = buildParagraphsFromSpans(spans);
      let joinedText = paragraphs.map((p) => p.text).join(' ');
      let usedOcr = false;

      const needsOcr =
        options.ocrMode === 'force' ||
        (options.ocrMode === 'auto' && joinedText.trim().length < 25);

      let previewDataUrl: string | undefined;
      let previewWidth: number | undefined;
      let previewHeight: number | undefined;

      if (needsOcr || options.capturePagePreviews) {
        const renderScale = needsOcr ? 2.0 : 1.35;
        const viewport = page.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;

          if (options.capturePagePreviews) {
            previewDataUrl = canvas.toDataURL('image/jpeg', 0.85);
            previewWidth = canvas.width;
            previewHeight = canvas.height;
          }

          if (needsOcr) {
            options.onProgress?.({
              currentPage: pageNum,
              totalPages,
              stage: 'ocr',
              percent: Math.round(((pageNum - 0.5) / totalPages) * 100),
            });

            if (!ocrWorker) {
              const { createWorker } = await import('tesseract.js');
              ocrWorker = await createWorker(options.ocrLang, 1, {
                workerPath: '/workers/tesseract-worker.min.js',
                corePath: '/workers/tesseract-core-lstm.wasm.js',
                workerBlobURL: false,
              });
            }

            const ocrResult = await ocrWorker.recognize(canvas);
            const ocrText = ocrResult?.data?.text ?? '';
            if (ocrText.trim().length > 0) {
              paragraphs = parsePlainTextToParagraphs(ocrText);
              joinedText = paragraphs.map((p) => p.text).join(' ');
              usedOcr = true;
            }
          }
        }
      }

      results.push({
        pageNumber: pageNum,
        paragraphs,
        usedOcr,
        charCount: joinedText.trim().length,
        wordCount: countWords(joinedText),
        previewDataUrl,
        previewWidth,
        previewHeight,
      });

      options.onProgress?.({
        currentPage: pageNum,
        totalPages,
        stage: 'reading',
        percent: Math.round((pageNum / totalPages) * 100),
      });
    }
  } finally {
    if (ocrWorker) {
      await ocrWorker.terminate().catch(() => {});
    }
  }

  return results;
}

export async function buildEditableDocxBlob(
  pages: ExtractedPage[],
  mode: Exclude<DocxExportMode, 'text'>
): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  const includeImages = mode === 'hybrid';
  const embeddedImages: { rId: string; fileName: string; base64: string }[] = [];

  if (includeImages) {
    pages.forEach((pg, idx) => {
      if (pg.previewDataUrl && pg.previewDataUrl.includes(',')) {
        embeddedImages.push({
          rId: `rIdImg${idx + 1}`,
          fileName: `page_${pg.pageNumber}.jpeg`,
          base64: pg.previewDataUrl.split(',')[1],
        });
      }
    });
  }

  // 1. [Content_Types].xml
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;
  zip.file('[Content_Types].xml', contentTypes);

  // 2. _rels/.rels
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
  zip.file('_rels/.rels', rootRels);

  // 3. word/_rels/document.xml.rels
  const imgRelLines = embeddedImages
    .map(
      (img) =>
        `  <Relationship Id="${img.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${img.fileName}"/>`
    )
    .join('\n');

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
${imgRelLines}
</Relationships>`;
  zip.file('word/_rels/document.xml.rels', docRels);

  for (const img of embeddedImages) {
    zip.file(`word/media/${img.fileName}`, img.base64, { base64: true });
  }

  // 4. word/styles.xml
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
        <w:color w:val="1E293B"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="140" w:line="276" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr><w:spacing w:before="220" w:after="120"/></w:pPr>
    <w:rPr>
      <w:b/>
      <w:sz w:val="32"/>
      <w:szCs w:val="32"/>
      <w:color w:val="0F172A"/>
    </w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr><w:spacing w:before="180" w:after="100"/></w:pPr>
    <w:rPr>
      <w:b/>
      <w:sz w:val="26"/>
      <w:szCs w:val="26"/>
      <w:color w:val="1E293B"/>
    </w:rPr>
  </w:style>
</w:styles>`;
  zip.file('word/styles.xml', stylesXml);

  // 5. word/document.xml
  const MAX_EMU_W = 5400000;
  const MAX_EMU_H = 7400000;
  let bodyXml = '';
  let imgSeq = 10;

  pages.forEach((pg, pIdx) => {
    if (pIdx > 0) {
      bodyXml += `\n    <w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
    }

    if (pg.paragraphs.length === 0 && !includeImages) {
      bodyXml += `\n    <w:p><w:r><w:t xml:space="preserve"></w:t></w:r></w:p>`;
    }

    for (const para of pg.paragraphs) {
      const escaped = escapeXml(para.text);
      if (para.kind === 'h1') {
        bodyXml += `\n    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`;
      } else if (para.kind === 'h2') {
        bodyXml += `\n    <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`;
      } else if (para.kind === 'bullet') {
        bodyXml += `\n    <w:p><w:pPr><w:ind w:left="420" w:hanging="220"/></w:pPr><w:r><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`;
      } else {
        bodyXml += `\n    <w:p><w:r><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`;
      }
    }

    if (includeImages && pg.previewDataUrl && pg.previewDataUrl.includes(',')) {
      const rel = embeddedImages.find((im) => im.fileName === `page_${pg.pageNumber}.jpeg`);
      if (rel) {
        imgSeq += 1;
        let emuW = (pg.previewWidth || 794) * 9525;
        let emuH = (pg.previewHeight || 1123) * 9525;
        if (emuW > MAX_EMU_W) {
          emuH = Math.round((emuH * MAX_EMU_W) / emuW);
          emuW = MAX_EMU_W;
        }
        if (emuH > MAX_EMU_H) {
          emuW = Math.round((emuW * MAX_EMU_H) / emuH);
          emuH = MAX_EMU_H;
        }
        bodyXml += `
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
            <wp:extent cx="${emuW}" cy="${emuH}"/>
            <wp:docPr id="${imgSeq}" name="Page${pg.pageNumber}"/>
            <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                  <pic:nvPicPr>
                    <pic:cNvPr id="${imgSeq}" name="Page${pg.pageNumber}"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="${rel.rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="${emuW}" cy="${emuH}"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>`;
      }
    }
  });

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  zip.file('word/document.xml', documentXml);
  return zip.generateAsync({ type: 'blob' });
}

export function buildPlainTextExport(pages: ExtractedPage[]): string {
  return pages
    .map((pg) => {
      const body = pg.paragraphs.map((p) => p.text).join('\n\n');
      return `=== Page ${pg.pageNumber} ===\n\n${body}`;
    })
    .join('\n\n\n');
}
