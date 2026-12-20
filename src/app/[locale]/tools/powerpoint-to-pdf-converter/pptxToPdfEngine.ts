import JSZip from 'jszip';
import { jsPDF } from 'jspdf';

export type HandoutLayoutMode = '1-per-page' | '2-per-page' | '4-per-page';

export interface ParsedPptxTextItem {
  text: string;
  xPt: number;
  yPt: number;
  wPt: number;
  fontSizePt: number;
  bold: boolean;
  colorHex: string;
}

export interface ParsedPptxImageItem {
  dataUrl: string;
  format: 'JPEG' | 'PNG';
  xPt: number;
  yPt: number;
  wPt: number;
  hPt: number;
}

export interface ParsedPptxSlide {
  slideNumber: number;
  bgHex: string;
  images: ParsedPptxImageItem[];
  texts: ParsedPptxTextItem[];
}

export interface LoadedPptxPresentation {
  fileName: string;
  fileSize: number;
  slideCount: number;
  slideWidthPt: number;
  slideHeightPt: number;
  slides: ParsedPptxSlide[];
}

export interface PptxToPdfOptions {
  layout: HandoutLayoutMode;
  showSlideBorder: boolean;
  showSlideNumbers: boolean;
  onProgress?: (cur: number, tot: number) => void;
}

const EMU_TO_PT = 1 / 12700;

function parseHexColor(val?: string | null): string {
  if (!val || !/^[0-9a-fA-F]{6}$/.test(val)) return '#0F172A';
  return `#${val}`;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  return [
    parseInt(c.slice(0, 2), 16) || 0,
    parseInt(c.slice(2, 4), 16) || 0,
    parseInt(c.slice(4, 6), 16) || 0,
  ];
}

function resolveZipTarget(baseDir: string, relTarget: string): string {
  if (relTarget.startsWith('/')) return relTarget.slice(1);
  const parts = `${baseDir}/${relTarget}`.split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out.join('/');
}

function guessImageMime(path: string): { mime: string; format: 'JPEG' | 'PNG' } {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return { mime: 'image/png', format: 'PNG' };
  return { mime: 'image/jpeg', format: 'JPEG' };
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function parsePptxFile(
  file: File,
  onProgress?: (cur: number, tot: number) => void
): Promise<LoadedPptxPresentation> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const parser = new DOMParser();

  // Read presentation slide size
  let slideWidthPt = 960;
  let slideHeightPt = 540;
  const presFile = zip.file('ppt/presentation.xml');
  if (presFile) {
    const presDoc = parser.parseFromString(await presFile.async('text'), 'application/xml');
    const sldSz = presDoc.getElementsByTagName('p:sldSz')[0];
    if (sldSz) {
      const cx = parseInt(sldSz.getAttribute('cx') || '0', 10);
      const cy = parseInt(sldSz.getAttribute('cy') || '0', 10);
      if (cx > 0 && cy > 0) {
        slideWidthPt = cx * EMU_TO_PT;
        slideHeightPt = cy * EMU_TO_PT;
      }
    }
  }

  // Locate slide XML files ordered numerically
  const slidePaths = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      return na - nb;
    });

  const slides: ParsedPptxSlide[] = [];

  for (let i = 0; i < slidePaths.length; i += 1) {
    const sPath = slidePaths[i];
    onProgress?.(i + 1, slidePaths.length);
    const sFile = zip.file(sPath);
    if (!sFile) continue;

    const sXml = await sFile.async('text');
    const doc = parser.parseFromString(sXml, 'application/xml');

    // Parse slide relationships for embedded images
    const relMap = new Map<string, string>();
    const relsPath = sPath.replace(/^ppt\/slides\//, 'ppt/slides/_rels/') + '.rels';
    const relsFile = zip.file(relsPath);
    if (relsFile) {
      const rDoc = parser.parseFromString(await relsFile.async('text'), 'application/xml');
      for (const rel of Array.from(rDoc.getElementsByTagName('Relationship'))) {
        const id = rel.getAttribute('Id');
        const target = rel.getAttribute('Target');
        if (id && target) {
          relMap.set(id, resolveZipTarget('ppt/slides', target));
        }
      }
    }

    // Background color if solidFill
    let bgHex = '#FFFFFF';
    const bgEl = doc.getElementsByTagName('p:bgPr')[0];
    if (bgEl) {
      const srgb = bgEl.getElementsByTagName('a:srgbClr')[0];
      if (srgb) bgHex = parseHexColor(srgb.getAttribute('val'));
    }

    // Embedded pictures
    const images: ParsedPptxImageItem[] = [];
    for (const pic of Array.from(doc.getElementsByTagName('p:pic'))) {
      const blip = pic.getElementsByTagName('a:blip')[0];
      const rEmbed = blip?.getAttribute('r:embed');
      const mediaPath = rEmbed ? relMap.get(rEmbed) : undefined;
      if (!mediaPath) continue;
      const mediaFile = zip.file(mediaPath);
      if (!mediaFile) continue;

      const xfrm = pic.getElementsByTagName('a:xfrm')[0];
      const off = xfrm?.getElementsByTagName('a:off')[0];
      const ext = xfrm?.getElementsByTagName('a:ext')[0];
      const xPt = off ? parseInt(off.getAttribute('x') || '0', 10) * EMU_TO_PT : 0;
      const yPt = off ? parseInt(off.getAttribute('y') || '0', 10) * EMU_TO_PT : 0;
      const wPt = ext ? parseInt(ext.getAttribute('cx') || '0', 10) * EMU_TO_PT : slideWidthPt;
      const hPt = ext ? parseInt(ext.getAttribute('cy') || '0', 10) * EMU_TO_PT : slideHeightPt;

      const { mime, format } = guessImageMime(mediaPath);
      const b64 = arrayBufferToBase64(await mediaFile.async('arraybuffer'));
      images.push({
        dataUrl: `data:${mime};base64,${b64}`,
        format,
        xPt,
        yPt,
        wPt: Math.max(4, wPt),
        hPt: Math.max(4, hPt),
      });
    }

    // Text boxes
    const texts: ParsedPptxTextItem[] = [];
    for (const sp of Array.from(doc.getElementsByTagName('p:sp'))) {
      const txBody = sp.getElementsByTagName('p:txBody')[0];
      if (!txBody) continue;

      const xfrm = sp.getElementsByTagName('a:xfrm')[0];
      const off = xfrm?.getElementsByTagName('a:off')[0];
      const ext = xfrm?.getElementsByTagName('a:ext')[0];
      const xPt = off ? parseInt(off.getAttribute('x') || '0', 10) * EMU_TO_PT : 36;
      const yPt = off ? parseInt(off.getAttribute('y') || '0', 10) * EMU_TO_PT : 36;
      const wPt = ext ? parseInt(ext.getAttribute('cx') || '0', 10) * EMU_TO_PT : slideWidthPt - 72;

      const paragraphs = Array.from(txBody.getElementsByTagName('a:p'));
      let lineOffset = 0;

      for (const p of paragraphs) {
        const runs = Array.from(p.getElementsByTagName('a:r'));
        const pText = runs
          .map((r) => r.getElementsByTagName('a:t')[0]?.textContent ?? '')
          .join('')
          .trim();
        if (!pText) {
          lineOffset += 10;
          continue;
        }

        const firstRPr = runs[0]?.getElementsByTagName('a:rPr')[0];
        const szAttr = firstRPr?.getAttribute('sz');
        const fontSizePt = szAttr ? Math.max(8, Math.min(54, parseInt(szAttr, 10) / 100)) : 16;
        const bold = firstRPr?.getAttribute('b') === '1';
        const clr = firstRPr?.getElementsByTagName('a:srgbClr')[0];
        const colorHex = parseHexColor(clr?.getAttribute('val'));

        texts.push({
          text: pText,
          xPt,
          yPt: yPt + lineOffset,
          wPt: Math.max(40, wPt),
          fontSizePt,
          bold,
          colorHex,
        });
        lineOffset += fontSizePt * 1.35;
      }
    }

    slides.push({
      slideNumber: i + 1,
      bgHex,
      images,
      texts,
    });
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    slideCount: slides.length,
    slideWidthPt,
    slideHeightPt,
    slides,
  };
}

export function exportPptxToPdfBlob(pres: LoadedPptxPresentation, options: PptxToPdfOptions): Blob {
  const sw = pres.slideWidthPt;
  const sh = pres.slideHeightPt;

  const isSingle = options.layout === '1-per-page';
  const isTwo = options.layout === '2-per-page';

  const pageW = isSingle ? sw : isTwo ? 612 : 792;
  const pageH = isSingle ? sh : isTwo ? 792 : 612;
  const orient: 'landscape' | 'portrait' = pageW >= pageH ? 'landscape' : 'portrait';

  const doc = new jsPDF({ orientation: orient, unit: 'pt', format: [pageW, pageH] });

  const slots: Array<{ x: number; y: number; w: number; h: number }> = isSingle
    ? [{ x: 0, y: 0, w: pageW, h: pageH }]
    : isTwo
      ? [
          { x: 30, y: 30, w: pageW - 60, h: (pageH - 90) / 2 },
          { x: 30, y: 30 + (pageH - 90) / 2 + 30, w: pageW - 60, h: (pageH - 90) / 2 },
        ]
      : [
          { x: 24, y: 24, w: (pageW - 72) / 2, h: (pageH - 72) / 2 },
          { x: 24 + (pageW - 72) / 2 + 24, y: 24, w: (pageW - 72) / 2, h: (pageH - 72) / 2 },
          { x: 24, y: 24 + (pageH - 72) / 2 + 24, w: (pageW - 72) / 2, h: (pageH - 72) / 2 },
          {
            x: 24 + (pageW - 72) / 2 + 24,
            y: 24 + (pageH - 72) / 2 + 24,
            w: (pageW - 72) / 2,
            h: (pageH - 72) / 2,
          },
        ];

  pres.slides.forEach((slide, idx) => {
    options.onProgress?.(idx + 1, pres.slides.length);
    const slotIdx = idx % slots.length;
    if (idx > 0 && slotIdx === 0) doc.addPage([pageW, pageH], orient);

    const slot = slots[slotIdx];
    const scale = Math.min(slot.w / sw, slot.h / sh);
    const drawW = sw * scale;
    const drawH = sh * scale;
    const ox = slot.x + (slot.w - drawW) / 2;
    const oy = slot.y + (slot.h - drawH) / 2;

    // Background fill
    const [br, bg, bb] = hexToRgbTuple(slide.bgHex);
    doc.setFillColor(br, bg, bb);
    doc.rect(ox, oy, drawW, drawH, 'F');

    // Images
    for (const img of slide.images) {
      try {
        doc.addImage(
          img.dataUrl,
          img.format,
          ox + img.xPt * scale,
          oy + img.yPt * scale,
          img.wPt * scale,
          img.hPt * scale
        );
      } catch {
        // Skip unsupported image formats gracefully
      }
    }

    // Text boxes
    for (const txt of slide.texts) {
      const [tr, tg, tb] = hexToRgbTuple(txt.colorHex);
      doc.setTextColor(tr, tg, tb);
      doc.setFont('helvetica', txt.bold ? 'bold' : 'normal');
      doc.setFontSize(Math.max(5, txt.fontSizePt * scale));
      const lines = doc.splitTextToSize(txt.text, Math.max(24, txt.wPt * scale));
      doc.text(lines, ox + txt.xPt * scale, oy + txt.yPt * scale + txt.fontSizePt * scale * 0.85);
    }

    if (options.showSlideBorder && !isSingle) {
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.7);
      doc.rect(ox, oy, drawW, drawH);
    }

    if (options.showSlideNumbers) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${slide.slideNumber}`, ox + drawW - 14, oy + drawH - 6);
    }
  });

  return doc.output('blob');
}
