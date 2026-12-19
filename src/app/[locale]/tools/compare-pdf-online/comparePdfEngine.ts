export interface ExtractedWordBox {
  text: string;
  normX: number; // 0..1 visual left
  normY: number; // 0..1 visual top
  normW: number;
  normH: number;
}

export interface ExtractedPdfPageData {
  pageNumber: number;
  visualWidthPt: number;
  visualHeightPt: number;
  previewDataUrl: string;
  rawCanvasPixelData?: Uint8ClampedArray;
  pixelWidth: number;
  pixelHeight: number;
  lines: string[];
  words: ExtractedWordBox[];
}

export interface LoadedComparePdf {
  fileName: string;
  fileSize: number;
  pageCount: number;
  pages: ExtractedPdfPageData[];
}

export interface WordDiffToken {
  text: string;
  status: 'same' | 'added' | 'removed';
}

export interface DiffRowEntry {
  leftLineNum?: number;
  leftType: 'same' | 'removed' | 'empty';
  leftText: string;
  leftTokens: WordDiffToken[];
  rightLineNum?: number;
  rightType: 'same' | 'added' | 'empty';
  rightText: string;
  rightTokens: WordDiffToken[];
}

export interface PageComparisonSummary {
  pageNumber: number;
  existsInA: boolean;
  existsInB: boolean;
  diffRows: DiffRowEntry[];
  wordsAdded: number;
  wordsRemoved: number;
  textChanged: boolean;
  visualDiffPercent: number;
  visualChanged: boolean;
  hasAnyChange: boolean;
  highlightsA: Array<{ normX: number; normY: number; normW: number; normH: number }>;
  highlightsB: Array<{ normX: number; normY: number; normW: number; normH: number }>;
  visualDiffOverlayUrl: string | null;
}

export interface CompareOptions {
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
  visualSensitivity: 'strict' | 'balanced' | 'relaxed';
}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

/**
 * Tokenize preserving spaces and splitting CJK characters individually while keeping ASCII words intact.
 */
function tokenizeWordsAndCjk(text: string): string[] {
  const re =
    /\s+|[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]|[^\s\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]+/g;
  return text.match(re) ?? [];
}

function normalizeToken(
  val: string,
  opts: Pick<CompareOptions, 'ignoreWhitespace' | 'ignoreCase'>
): string {
  let out = val;
  if (opts.ignoreWhitespace) out = out.replace(/\s+/g, ' ').trim();
  if (opts.ignoreCase) out = out.toLowerCase();
  return out;
}

function computeLcsPairs<T>(
  arrA: T[],
  arrB: T[],
  getKey: (item: T) => string
): { aMatched: boolean[]; bMatched: boolean[] } {
  const m = arrA.length;
  const n = arrB.length;
  const aMatched = new Array<boolean>(m).fill(false);
  const bMatched = new Array<boolean>(n).fill(false);

  // Trim identical prefix and suffix first for fast O(changed^2) diffing
  let prefix = 0;
  while (prefix < m && prefix < n && getKey(arrA[prefix]) === getKey(arrB[prefix])) {
    aMatched[prefix] = true;
    bMatched[prefix] = true;
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < m - prefix &&
    suffix < n - prefix &&
    getKey(arrA[m - 1 - suffix]) === getKey(arrB[n - 1 - suffix])
  ) {
    aMatched[m - 1 - suffix] = true;
    bMatched[n - 1 - suffix] = true;
    suffix += 1;
  }

  const midM = m - prefix - suffix;
  const midN = n - prefix - suffix;

  if (midM <= 0 || midN <= 0) {
    return { aMatched, bMatched };
  }

  // Fallback for unusually huge blocks
  if (midM * midN > 180000) {
    const bSet = new Map<string, number[]>();
    for (let j = prefix; j < n - suffix; j += 1) {
      const k = getKey(arrB[j]);
      const list = bSet.get(k);
      if (list) list.push(j);
      else bSet.set(k, [j]);
    }
    let minJ = prefix;
    for (let i = prefix; i < m - suffix; i += 1) {
      const list = bSet.get(getKey(arrA[i]));
      if (!list) continue;
      const found = list.find((j) => j >= minJ);
      if (found !== undefined) {
        aMatched[i] = true;
        bMatched[found] = true;
        minJ = found + 1;
      }
    }
    return { aMatched, bMatched };
  }

  // Flat Int32Array DP matrix saves GC pressure
  const cols = midN + 1;
  const dp = new Int32Array((midM + 1) * cols);

  for (let i = 1; i <= midM; i += 1) {
    const keyA = getKey(arrA[prefix + i - 1]);
    for (let j = 1; j <= midN; j += 1) {
      if (keyA === getKey(arrB[prefix + j - 1])) {
        dp[i * cols + j] = dp[(i - 1) * cols + (j - 1)] + 1;
      } else {
        const up = dp[(i - 1) * cols + j];
        const left = dp[i * cols + (j - 1)];
        dp[i * cols + j] = up >= left ? up : left;
      }
    }
  }

  let i = midM;
  let j = midN;
  while (i > 0 && j > 0) {
    const keyA = getKey(arrA[prefix + i - 1]);
    const keyB = getKey(arrB[prefix + j - 1]);
    if (keyA === keyB) {
      aMatched[prefix + i - 1] = true;
      bMatched[prefix + j - 1] = true;
      i -= 1;
      j -= 1;
    } else if (dp[(i - 1) * cols + j] >= dp[i * cols + (j - 1)]) {
      i -= 1;
    } else {
      j -= 1;
    }
  }

  return { aMatched, bMatched };
}

function diffWordsInline(
  lineA: string,
  lineB: string,
  opts: CompareOptions
): { left: WordDiffToken[]; right: WordDiffToken[]; added: number; removed: number } {
  const tokA = tokenizeWordsAndCjk(lineA);
  const tokB = tokenizeWordsAndCjk(lineB);

  const { aMatched, bMatched } = computeLcsPairs(tokA, tokB, (t) =>
    opts.ignoreWhitespace && /^\s+$/.test(t) ? ' ' : normalizeToken(t, opts)
  );

  let removed = 0;
  let added = 0;

  const left: WordDiffToken[] = tokA.map((t, idx) => {
    const isSpace = /^\s+$/.test(t);
    const same = aMatched[idx] || (opts.ignoreWhitespace && isSpace);
    if (!same && !isSpace) removed += 1;
    return { text: t, status: same ? 'same' : 'removed' };
  });

  const right: WordDiffToken[] = tokB.map((t, idx) => {
    const isSpace = /^\s+$/.test(t);
    const same = bMatched[idx] || (opts.ignoreWhitespace && isSpace);
    if (!same && !isSpace) added += 1;
    return { text: t, status: same ? 'same' : 'added' };
  });

  return { left, right, added, removed };
}

export async function loadPdfForCompare(
  file: File,
  onProgress?: (cur: number, tot: number) => void
): Promise<LoadedComparePdf> {
  const buf = await file.arrayBuffer();
  const pdfBytes = new Uint8Array(buf);

  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs';

  const doc = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const pages: ExtractedPdfPageData[] = [];

  for (let p = 1; p <= doc.numPages; p += 1) {
    onProgress?.(p, doc.numPages);
    const page = await doc.getPage(p);
    const baseVp = page.getViewport({ scale: 1 });
    const renderScale = Math.min(1.35, 760 / Math.max(1, baseVp.width));
    const vp = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');

    let previewDataUrl = '';
    let pixelData: Uint8ClampedArray | undefined;
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      pixelData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      previewDataUrl = canvas.toDataURL('image/jpeg', 0.88);
    }

    const pw = canvas.width;
    const ph = canvas.height;
    canvas.width = 0;
    canvas.height = 0;

    // Extract positional text runs and cluster into clean top-to-bottom reading lines
    const textContent = await page.getTextContent();
    const rawItems: Array<{
      str: string;
      vx: number;
      vy: number;
      vw: number;
      vh: number;
    }> = [];

    for (const item of textContent.items) {
      const ti = item as unknown as TextItemLike;
      if (!ti || typeof ti.str !== 'string' || !ti.transform) continue;
      if (!ti.str.trim()) continue;

      const tx = pdfjsLib.Util.transform(vp.transform, ti.transform);
      const fontH = Math.max(6, Math.hypot(tx[2], tx[3]) || (ti.height || 10) * renderScale);
      const vx = tx[4];
      const vy = tx[5] - fontH * 0.82;
      const vw = Math.max(2, ti.width * renderScale);
      rawItems.push({ str: ti.str, vx, vy, vw, vh: fontH * 1.15 });
    }

    // Group items into visual lines by baseline Y proximity
    rawItems.sort((a, b) => a.vy - b.vy || a.vx - b.vx);
    const lineGroups: Array<typeof rawItems> = [];
    for (const item of rawItems) {
      const prevGroup = lineGroups[lineGroups.length - 1];
      if (!prevGroup) {
        lineGroups.push([item]);
        continue;
      }
      const refY = prevGroup[0].vy;
      const tol = Math.max(4, prevGroup[0].vh * 0.45);
      if (Math.abs(item.vy - refY) <= tol) {
        prevGroup.push(item);
      } else {
        lineGroups.push([item]);
      }
    }

    const lines: string[] = [];
    const words: ExtractedWordBox[] = [];

    for (const grp of lineGroups) {
      grp.sort((a, b) => a.vx - b.vx);
      let lineStr = '';
      let prevEnd = -1;

      for (const seg of grp) {
        const gap = prevEnd >= 0 ? seg.vx - prevEnd : 0;
        const needsSpace = prevEnd >= 0 && gap > Math.max(1.8, seg.vh * 0.16);
        if (needsSpace && !lineStr.endsWith(' ') && !seg.str.startsWith(' ')) {
          lineStr += ' ';
        }
        lineStr += seg.str;
        prevEnd = seg.vx + seg.vw;

        // Subdivide segment into word highlight boxes proportionally by string length
        const trimmed = seg.str.trim();
        if (trimmed) {
          const tokens = tokenizeWordsAndCjk(trimmed).filter((tk) => !/^\s+$/.test(tk));
          const totalChars = Math.max(1, trimmed.length);
          let cursor = 0;
          for (const tk of tokens) {
            const idx = trimmed.indexOf(tk, cursor);
            const startChar = idx >= 0 ? idx : cursor;
            const fracX = startChar / totalChars;
            const fracW = tk.length / totalChars;
            words.push({
              text: tk,
              normX: Math.max(0, Math.min(1, (seg.vx + seg.vw * fracX) / Math.max(1, pw))),
              normY: Math.max(0, Math.min(1, seg.vy / Math.max(1, ph))),
              normW: Math.max(0.006, Math.min(1, (seg.vw * fracW) / Math.max(1, pw))),
              normH: Math.max(0.01, Math.min(1, seg.vh / Math.max(1, ph))),
            });
            cursor = startChar + tk.length;
          }
        }
      }
      if (lineStr.trim()) lines.push(lineStr.trim());
    }

    pages.push({
      pageNumber: p,
      visualWidthPt: baseVp.width,
      visualHeightPt: baseVp.height,
      previewDataUrl,
      rawCanvasPixelData: pixelData,
      pixelWidth: pw,
      pixelHeight: ph,
      lines,
      words,
    });
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    pageCount: doc.numPages,
    pages,
  };
}

function buildVisualPixelDiff(
  pageA: ExtractedPdfPageData | undefined,
  pageB: ExtractedPdfPageData | undefined,
  sensitivity: CompareOptions['visualSensitivity']
): { visualDiffPercent: number; overlayUrl: string | null } {
  if (!pageA?.rawCanvasPixelData || !pageB?.rawCanvasPixelData) {
    if (pageA || pageB) {
      return { visualDiffPercent: 100, overlayUrl: null };
    }
    return { visualDiffPercent: 0, overlayUrl: null };
  }

  const w = pageA.pixelWidth;
  const h = pageA.pixelHeight;
  const wB = pageB.pixelWidth;
  const hB = pageB.pixelHeight;
  const dA = pageA.rawCanvasPixelData;
  const dB = pageB.rawCanvasPixelData;

  const minDiffLum = sensitivity === 'strict' ? 14 : sensitivity === 'relaxed' ? 42 : 24;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return { visualDiffPercent: 0, overlayUrl: null };

  const outImg = ctx.createImageData(w, h);
  const out = outImg.data;
  let changedPixels = 0;

  for (let y = 0; y < h; y += 1) {
    const yb = Math.min(hB - 1, Math.round((y * hB) / Math.max(1, h)));
    for (let x = 0; x < w; x += 1) {
      const xb = Math.min(wB - 1, Math.round((x * wB) / Math.max(1, w)));
      const idxA = (y * w + x) * 4;
      const idxB = (yb * wB + xb) * 4;

      const lumA = 0.299 * dA[idxA] + 0.587 * dA[idxA + 1] + 0.114 * dA[idxA + 2];
      const lumB = 0.299 * dB[idxB] + 0.587 * dB[idxB + 1] + 0.114 * dB[idxB + 2];

      const maxChanDelta = Math.max(
        Math.abs(dA[idxA] - dB[idxB]),
        Math.abs(dA[idxA + 1] - dB[idxB + 1]),
        Math.abs(dA[idxA + 2] - dB[idxB + 2])
      );

      if (maxChanDelta >= minDiffLum) {
        changedPixels += 1;
        if (lumA + 12 < lumB) {
          // Content present in Original (A), missing in Modified (B) -> Bright Red highlight
          out[idxA] = 239;
          out[idxA + 1] = 48;
          out[idxA + 2] = 68;
          out[idxA + 3] = 255;
        } else if (lumB + 12 < lumA) {
          // New darker content in Modified (B) -> Emerald Green highlight
          out[idxA] = 16;
          out[idxA + 1] = 195;
          out[idxA + 2] = 118;
          out[idxA + 3] = 255;
        } else {
          // Hue shift with similar luminance -> Purple/Magenta highlight
          out[idxA] = 168;
          out[idxA + 1] = 85;
          out[idxA + 2] = 247;
          out[idxA + 3] = 255;
        }
      } else {
        // Fade unchanged paper & text softly so highlights leap off the screen
        const soft = Math.min(255, Math.round(255 - (255 - lumB) * 0.24));
        out[idxA] = soft;
        out[idxA + 1] = soft;
        out[idxA + 2] = soft;
        out[idxA + 3] = 255;
      }
    }
  }

  ctx.putImageData(outImg, 0, 0);
  const overlayUrl = outCanvas.toDataURL('image/png');
  outCanvas.width = 0;
  outCanvas.height = 0;

  const pct = Number(((changedPixels / Math.max(1, w * h)) * 100).toFixed(2));
  return { visualDiffPercent: pct, overlayUrl };
}

export function compareTwoPdfDocuments(
  pdfA: LoadedComparePdf,
  pdfB: LoadedComparePdf,
  opts: CompareOptions
): PageComparisonSummary[] {
  const maxPages = Math.max(pdfA.pageCount, pdfB.pageCount);
  const results: PageComparisonSummary[] = [];

  for (let p = 1; p <= maxPages; p += 1) {
    const pageA = pdfA.pages[p - 1];
    const pageB = pdfB.pages[p - 1];
    const linesA = pageA?.lines ?? [];
    const linesB = pageB?.lines ?? [];

    // 1. Align lines via LCS
    const { aMatched: lineAMatched, bMatched: lineBMatched } = computeLcsPairs(
      linesA,
      linesB,
      (l) => normalizeToken(l, opts)
    );

    const diffRows: DiffRowEntry[] = [];
    let wordsAdded = 0;
    let wordsRemoved = 0;

    let ia = 0;
    let ib = 0;
    while (ia < linesA.length || ib < linesB.length) {
      if (ia < linesA.length && ib < linesB.length && lineAMatched[ia] && lineBMatched[ib]) {
        diffRows.push({
          leftLineNum: ia + 1,
          leftType: 'same',
          leftText: linesA[ia],
          leftTokens: [{ text: linesA[ia], status: 'same' }],
          rightLineNum: ib + 1,
          rightType: 'same',
          rightText: linesB[ib],
          rightTokens: [{ text: linesB[ib], status: 'same' }],
        });
        ia += 1;
        ib += 1;
        continue;
      }

      // Collect contiguous unmatched block from both A and B to pair modified lines for word-level diff
      const remBlock: Array<{ num: number; text: string }> = [];
      const addBlock: Array<{ num: number; text: string }> = [];
      while (ia < linesA.length && !lineAMatched[ia]) {
        remBlock.push({ num: ia + 1, text: linesA[ia] });
        ia += 1;
      }
      while (ib < linesB.length && !lineBMatched[ib]) {
        addBlock.push({ num: ib + 1, text: linesB[ib] });
        ib += 1;
      }

      const maxBlock = Math.max(remBlock.length, addBlock.length);
      for (let k = 0; k < maxBlock; k += 1) {
        const lItem = remBlock[k];
        const rItem = addBlock[k];
        if (lItem && rItem) {
          const wDiff = diffWordsInline(lItem.text, rItem.text, opts);
          wordsAdded += wDiff.added;
          wordsRemoved += wDiff.removed;
          diffRows.push({
            leftLineNum: lItem.num,
            leftType: 'removed',
            leftText: lItem.text,
            leftTokens: wDiff.left,
            rightLineNum: rItem.num,
            rightType: 'added',
            rightText: rItem.text,
            rightTokens: wDiff.right,
          });
        } else if (lItem) {
          const cnt = tokenizeWordsAndCjk(lItem.text).filter((tk) => !/^\s+$/.test(tk)).length;
          wordsRemoved += cnt;
          diffRows.push({
            leftLineNum: lItem.num,
            leftType: 'removed',
            leftText: lItem.text,
            leftTokens: [{ text: lItem.text, status: 'removed' }],
            rightType: 'empty',
            rightText: '',
            rightTokens: [],
          });
        } else if (rItem) {
          const cnt = tokenizeWordsAndCjk(rItem.text).filter((tk) => !/^\s+$/.test(tk)).length;
          wordsAdded += cnt;
          diffRows.push({
            leftType: 'empty',
            leftText: '',
            leftTokens: [],
            rightLineNum: rItem.num,
            rightType: 'added',
            rightText: rItem.text,
            rightTokens: [{ text: rItem.text, status: 'added' }],
          });
        }
      }
    }

    // 2. Positional highlight boxes directly on PDF A and PDF B page previews
    const boxesA = pageA?.words ?? [];
    const boxesB = pageB?.words ?? [];
    const { aMatched: boxAMatched, bMatched: boxBMatched } = computeLcsPairs(boxesA, boxesB, (w) =>
      normalizeToken(w.text, opts)
    );

    const highlightsA = boxesA
      .filter((_, idx) => !boxAMatched[idx])
      .map((w) => ({ normX: w.normX, normY: w.normY, normW: w.normW, normH: w.normH }));
    const highlightsB = boxesB
      .filter((_, idx) => !boxBMatched[idx])
      .map((w) => ({ normX: w.normX, normY: w.normY, normW: w.normW, normH: w.normH }));

    // 3. Pixel-level Visual Diff Map
    const visDiff = buildVisualPixelDiff(pageA, pageB, opts.visualSensitivity);

    const textChanged = wordsAdded > 0 || wordsRemoved > 0;
    const minVisualFlag =
      opts.visualSensitivity === 'strict'
        ? 0.02
        : opts.visualSensitivity === 'relaxed'
          ? 0.25
          : 0.08;
    const visualChanged = visDiff.visualDiffPercent >= minVisualFlag;
    const hasAnyChange = textChanged || visualChanged || !pageA || !pageB;

    results.push({
      pageNumber: p,
      existsInA: Boolean(pageA),
      existsInB: Boolean(pageB),
      diffRows,
      wordsAdded,
      wordsRemoved,
      textChanged,
      visualDiffPercent: visDiff.visualDiffPercent,
      visualChanged,
      hasAnyChange,
      highlightsA,
      highlightsB,
      visualDiffOverlayUrl: visDiff.overlayUrl,
    });
  }

  return results;
}

export function buildRedlineHtmlReport(
  pdfA: LoadedComparePdf,
  pdfB: LoadedComparePdf,
  comparisons: PageComparisonSummary[]
): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const changedPages = comparisons.filter((c) => c.hasAnyChange);
  const totalAdded = comparisons.reduce((s, c) => s + c.wordsAdded, 0);
  const totalRemoved = comparisons.reduce((s, c) => s + c.wordsRemoved, 0);

  const sections = changedPages
    .map((pg) => {
      const rows = pg.diffRows
        .filter((r) => r.leftType !== 'same' || r.rightType !== 'same')
        .map(
          (r) => `
          <tr>
            <td style="padding:6px 10px;border:1px solid #cbd5e1;background:${
              r.leftType === 'removed' ? '#fef2f2' : '#f8fafc'
            };width:50%;vertical-align:top;font-family:monospace;font-size:13px;">
              ${r.leftTokens
                .map((tk) =>
                  tk.status === 'removed'
                    ? `<mark style="background:#fecaca;color:#991b1b;text-decoration:line-through;padding:0 2px;">${esc(tk.text)}</mark>`
                    : esc(tk.text)
                )
                .join('')}
            </td>
            <td style="padding:6px 10px;border:1px solid #cbd5e1;background:${
              r.rightType === 'added' ? '#f0fdf4' : '#f8fafc'
            };width:50%;vertical-align:top;font-family:monospace;font-size:13px;">
              ${r.rightTokens
                .map((tk) =>
                  tk.status === 'added'
                    ? `<mark style="background:#bbf7d0;color:#166534;padding:0 2px;font-weight:700;">${esc(tk.text)}</mark>`
                    : esc(tk.text)
                )
                .join('')}
            </td>
          </tr>`
        )
        .join('');

      return `
        <h3 style="margin-top:24px;color:#0f172a;">Page ${pg.pageNumber} — +${pg.wordsAdded} / -${pg.wordsRemoved} words • Visual delta: ${pg.visualDiffPercent}%</h3>
        ${
          rows
            ? `<table style="width:100%;border-collapse:collapse;">
                 <thead>
                   <tr>
                     <th style="text-align:left;padding:6px 10px;background:#e2e8f0;border:1px solid #cbd5e1;">Original (${esc(pdfA.fileName)})</th>
                     <th style="text-align:left;padding:6px 10px;background:#e2e8f0;border:1px solid #cbd5e1;">Modified (${esc(pdfB.fileName)})</th>
                   </tr>
                 </thead>
                 <tbody>${rows}</tbody>
               </table>`
            : `<p style="color:#475569;font-size:13px;">Visual / layout differences detected on this page (${pg.visualDiffPercent}% changed pixels).</p>`
        }`;
    })
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>PDF Comparison Report - ${esc(pdfA.fileName)} vs ${esc(pdfB.fileName)}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;max-width:1060px;margin:32px auto;padding:0 20px;color:#1e293b;">
  <h1 style="margin-bottom:6px;">PDF Side-by-Side Comparison Report</h1>
  <p style="color:#475569;margin-top:0;">
    <strong>Original (A):</strong> ${esc(pdfA.fileName)} (${pdfA.pageCount} pages)<br />
    <strong>Modified (B):</strong> ${esc(pdfB.fileName)} (${pdfB.pageCount} pages)<br />
    <strong>Summary:</strong> ${changedPages.length} of ${comparisons.length} pages differ • +${totalAdded} words added • -${totalRemoved} words removed
  </p>
  <hr style="border:none;border-top:1px solid #cbd5e1;margin:20px 0;" />
  ${sections || '<p>No differences found between these two PDFs.</p>'}
</body>
</html>`;
}
