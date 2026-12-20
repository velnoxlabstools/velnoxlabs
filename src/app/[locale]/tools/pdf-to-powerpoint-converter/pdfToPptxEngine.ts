import JSZip from 'jszip';

export type PptxConvertMode = 'layout-exact' | 'editable-text';
export type SlideAspectMode = 'match-pdf' | '16:9' | '4:3';

export interface LoadedPptxPdfPage {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  previewDataUrl: string;
}

export interface LoadedPptxPdfData {
  fileName: string;
  fileSize: number;
  pageCount: number;
  pdfBytes: Uint8Array;
  pages: LoadedPptxPdfPage[];
}

export interface PptxExportOptions {
  mode: PptxConvertMode;
  aspectMode: SlideAspectMode;
  qualityScale: number; // 1.5 | 2 | 2.5
  pageRangeStr: string;
  onProgress?: (cur: number, tot: number) => void;
}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

const PT_TO_EMU = 12700; // 1 pt = 12700 EMUs in OOXML

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

export function parsePptxPageRange(rangeStr: string, totalPages: number): number[] {
  const clean = rangeStr.trim();
  if (!clean) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const set = new Set<number>();
  for (const part of clean.split(',')) {
    const token = part.trim();
    const m = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      const a = Math.max(1, parseInt(m[1], 10));
      const b = Math.min(totalPages, parseInt(m[2], 10));
      for (let p = Math.min(a, b); p <= Math.max(a, b); p += 1) set.add(p);
      continue;
    }
    const single = parseInt(token, 10);
    if (!Number.isNaN(single) && single >= 1 && single <= totalPages) set.add(single);
  }
  return set.size > 0
    ? Array.from(set).sort((a, b) => a - b)
    : Array.from({ length: totalPages }, (_, i) => i + 1);
}

export async function loadPdfForPptx(
  file: File,
  onProgress?: (cur: number, tot: number) => void
): Promise<LoadedPptxPdfData> {
  const buf = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(buf);

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const pages: LoadedPptxPdfPage[] = [];

  for (let p = 1; p <= doc.numPages; p += 1) {
    onProgress?.(p, doc.numPages);
    const page = await doc.getPage(p);
    const baseVp = page.getViewport({ scale: 1 });
    const thumbScale = Math.min(0.8, 360 / Math.max(1, baseVp.width));
    const vp = page.getViewport({ scale: thumbScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');

    let previewDataUrl = '';
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      previewDataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }
    canvas.width = 0;
    canvas.height = 0;

    pages.push({
      pageNumber: p,
      widthPt: baseVp.width,
      heightPt: baseVp.height,
      previewDataUrl,
    });
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: doc.numPages,
    pdfBytes,
    pages,
  };
}

function buildEditableSlideXml(
  lines: Array<{
    text: string;
    xPt: number;
    yPt: number;
    wPt: number;
    hPt: number;
    fontSizePt: number;
  }>,
  offsetXEmu: number,
  offsetYEmu: number,
  scaleFactor: number
): string {
  const shapesXml = lines
    .map((ln, idx) => {
      const spId = idx + 2;
      const x = Math.max(0, Math.round(offsetXEmu + ln.xPt * scaleFactor * PT_TO_EMU));
      const y = Math.max(0, Math.round(offsetYEmu + ln.yPt * scaleFactor * PT_TO_EMU));
      const cx = Math.max(120000, Math.round(ln.wPt * scaleFactor * PT_TO_EMU * 1.15));
      const cy = Math.max(180000, Math.round(ln.hPt * scaleFactor * PT_TO_EMU * 1.35));
      const szHundredths = Math.max(
        800,
        Math.min(6000, Math.round(ln.fontSizePt * scaleFactor * 100))
      );

      return `<p:sp>
        <p:nvSpPr>
          <p:cNvPr id="${spId}" name="TextBox ${spId}"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="${x}" y="${y}"/>
            <a:ext cx="${cx}" cy="${cy}"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0"/>
          <a:lstStyle/>
          <a:p>
            <a:r>
              <a:rPr lang="en-US" sz="${szHundredths}" dirty="0">
                <a:solidFill><a:srgbClr val="0F172A"/></a:solidFill>
              </a:rPr>
              <a:t>${xmlEscape(ln.text)}</a:t>
            </a:r>
          </a:p>
        </p:txBody>
      </p:sp>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr/>
      ${shapesXml}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

function buildImageSlideXml(offX: number, offY: number, cx: number, cy: number): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:pic>
        <p:nvPicPr>
          <p:cNvPr id="2" name="Slide Image"/>
          <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
          <p:nvPr/>
        </p:nvPicPr>
        <p:blipFill>
          <a:blip r:embed="rId2"/>
          <a:stretch><a:fillRect/></a:stretch>
        </p:blipFill>
        <p:spPr>
          <a:xfrm>
            <a:off x="${offX}" y="${offY}"/>
            <a:ext cx="${cx}" cy="${cy}"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

export async function exportPdfToPptxBlob(
  data: LoadedPptxPdfData,
  options: PptxExportOptions
): Promise<{ blob: Blob; slidesCount: number }> {
  const selectedNums = parsePptxPageRange(options.pageRangeStr, data.pageCount);
  const firstPage = data.pages[selectedNums[0] - 1] || data.pages[0];

  let slideWPt: number;
  let slideHPt: number;
  let sldSzTypeAttr = '';

  if (options.aspectMode === '16:9') {
    slideWPt = 960; // 13.333 in
    slideHPt = 540; // 7.5 in
    sldSzTypeAttr = ' type="screen16x9"';
  } else if (options.aspectMode === '4:3') {
    slideWPt = 720; // 10 in
    slideHPt = 540; // 7.5 in
    sldSzTypeAttr = ' type="screen4x3"';
  } else {
    slideWPt = firstPage?.widthPt || 792;
    slideHPt = firstPage?.heightPt || 612;
  }

  const slideWEmu = Math.round(slideWPt * PT_TO_EMU);
  const slideHEmu = Math.round(slideHPt * PT_TO_EMU);

  const zip = new JSZip();

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';
  const pdfDoc = await pdfjsLib.getDocument({ data: data.pdfBytes.slice(0) }).promise;

  const slideCount = selectedNums.length;

  for (let idx = 0; idx < slideCount; idx += 1) {
    const pageNum = selectedNums[idx];
    const slideNum = idx + 1;
    options.onProgress?.(slideNum, slideCount);

    const page = await pdfDoc.getPage(pageNum);
    const baseVp = page.getViewport({ scale: 1 });

    // Fit PDF page inside target slide preserving aspect ratio
    const scaleFactor = Math.min(slideWPt / baseVp.width, slideHPt / baseVp.height);
    const fittedW = baseVp.width * scaleFactor;
    const fittedH = baseVp.height * scaleFactor;
    const offX = Math.round(((slideWPt - fittedW) / 2) * PT_TO_EMU);
    const offY = Math.round(((slideHPt - fittedH) / 2) * PT_TO_EMU);
    const cx = Math.round(fittedW * PT_TO_EMU);
    const cy = Math.round(fittedH * PT_TO_EMU);

    if (options.mode === 'layout-exact') {
      const renderScale = options.qualityScale;
      const hiVp = page.getViewport({ scale: renderScale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(hiVp.width));
      canvas.height = Math.max(1, Math.round(hiVp.height));
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: hiVp, canvas }).promise;
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Slide image encode failed'))),
            'image/jpeg',
            0.9
          );
        });
        zip.file(`ppt/media/slide${slideNum}.jpg`, await blob.arrayBuffer());
      }
      canvas.width = 0;
      canvas.height = 0;

      zip.file(`ppt/slides/slide${slideNum}.xml`, buildImageSlideXml(offX, offY, cx, cy));
      zip.file(
        `ppt/slides/_rels/slide${slideNum}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/slide${slideNum}.jpg"/>
</Relationships>`
      );
    } else {
      // Editable text boxes mode
      const tc = await page.getTextContent();
      const rawItems: Array<{ str: string; x: number; y: number; w: number; h: number }> = [];

      for (const item of tc.items) {
        const ti = item as unknown as TextItemLike;
        if (!ti || typeof ti.str !== 'string' || !ti.transform || !ti.str.trim()) continue;
        const tx = pdfjsLib.Util.transform(baseVp.transform, ti.transform);
        const h = Math.max(8, Math.hypot(tx[2], tx[3]) || ti.height || 11);
        rawItems.push({
          str: ti.str,
          x: tx[4],
          y: tx[5] - h * 0.85,
          w: Math.max(12, ti.width),
          h,
        });
      }

      rawItems.sort((a, b) => a.y - b.y || a.x - b.x);
      const groupedLines: Array<{
        text: string;
        xPt: number;
        yPt: number;
        wPt: number;
        hPt: number;
        fontSizePt: number;
      }> = [];

      for (const seg of rawItems) {
        const prev = groupedLines[groupedLines.length - 1];
        if (prev && Math.abs(seg.y - prev.yPt) <= Math.max(4, prev.hPt * 0.45)) {
          const gap = seg.x - (prev.xPt + prev.wPt);
          const sp = gap > Math.max(1.8, seg.h * 0.16) && !prev.text.endsWith(' ') ? ' ' : '';
          prev.text += `${sp}${seg.str}`;
          prev.wPt = Math.max(prev.wPt, seg.x + seg.w - prev.xPt);
        } else {
          groupedLines.push({
            text: seg.str.trim(),
            xPt: seg.x,
            yPt: seg.y,
            wPt: seg.w,
            hPt: seg.h,
            fontSizePt: seg.h,
          });
        }
      }

      zip.file(
        `ppt/slides/slide${slideNum}.xml`,
        buildEditableSlideXml(groupedLines, offX, offY, scaleFactor)
      );
      zip.file(
        `ppt/slides/_rels/slide${slideNum}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`
      );
    }
  }

  // Minimal valid OOXML Presentation Skeleton
  const slideOverrides = Array.from(
    { length: slideCount },
    (_, i) =>
      `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
  ).join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrides}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  const sldIds = Array.from(
    { length: slideCount },
    (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`
  ).join('');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="${slideWEmu}" cy="${slideHEmu}"${sldSzTypeAttr}/>
  <p:notesSz cx="${slideHEmu}" cy="${slideWEmu}"/>
</p:presentation>`
  );

  const presRels = Array.from(
    { length: slideCount },
    (_, i) =>
      `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
  ).join('');

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presRels}
  <Relationship Id="rId${slideCount + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  );

  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`
  );

  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme">
  <a:themeElements>
    <a:clrScheme name="Office">
      <a:dk1><a:srgbClr val="000000"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1F2937"/></a:dk2>
      <a:lt2><a:srgbClr val="F1F5F9"/></a:lt2>
      <a:accent1><a:srgbClr val="2563EB"/></a:accent1>
      <a:accent2><a:srgbClr val="0EA5E9"/></a:accent2>
      <a:accent3><a:srgbClr val="10B981"/></a:accent3>
      <a:accent4><a:srgbClr val="F59E0B"/></a:accent4>
      <a:accent5><a:srgbClr val="8B5CF6"/></a:accent5>
      <a:accent6><a:srgbClr val="EF4444"/></a:accent6>
      <a:hlink><a:srgbClr val="2563EB"/></a:hlink>
      <a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Office">
      <a:majorFont><a:latin typeface="Calibri"/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Office">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`
  );

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });

  return { blob, slidesCount: slideCount };
}
