import JSZip from 'jszip';

export type ExportFormat = 'png' | 'jpeg' | 'webp';
export type SpriteLayout = 'horizontal' | 'grid';

export interface DecodedGifFrame {
  index: number; // 0-based
  delayCs: number; // original GIF delay in centiseconds (1/100 s)
  delayMs: number; // raw delay in ms (delayCs * 10)
  effectiveDelayMs: number; // browser-playback delay in ms (<=10ms clamped to 100ms)
  disposalMethod: number; // 0..7
  width: number;
  height: number;
  previewUrl: string; // PNG blob URL of the full composited frame
  byteSize: number; // PNG blob size in bytes
  hasTransparency: boolean;
}

export interface DecodedGifInfo {
  version: '87a' | '89a';
  width: number;
  height: number;
  frameCount: number;
  totalDurationMs: number;
  averageFps: number;
  loopCount: number | null; // 0 = infinite, null = no loop extension (play once)
  originalByteSize: number;
  hasGlobalColorTable: boolean;
  globalColorTable: Uint8Array | null; // RGB triplets
  globalTransparentIndex: number | null;
  usedLocalColorTables: boolean;
  frames: DecodedGifFrame[];
  truncated: boolean;
}

const MAX_DIMENSION = 4096;
const MAX_FRAMES = 500;

function readUint16LE(data: Uint8Array, offset: number): number {
  return data[offset] | (data[offset + 1] << 8);
}

function writeUint16LE(out: number[], value: number): void {
  const v = Math.max(0, Math.min(0xffff, value | 0));
  out.push(v & 0xff, (v >> 8) & 0xff);
}

function skipSubBlocks(data: Uint8Array, offset: number): number {
  let pos = offset;
  while (pos < data.length) {
    const size = data[pos++];
    if (size === 0) break;
    pos += size;
  }
  return Math.min(pos, data.length);
}

function readSubBlocks(data: Uint8Array, offset: number): { bytes: Uint8Array; nextPos: number } {
  const chunks: Uint8Array[] = [];
  let total = 0;
  let pos = offset;

  while (pos < data.length) {
    const size = data[pos++];
    if (size === 0) break;
    const end = Math.min(pos + size, data.length);
    chunks.push(data.subarray(pos, end));
    total += end - pos;
    pos = end;
  }

  const out = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return { bytes: out, nextPos: pos };
}

/**
 * Standard GIF LSB-first variable-length LZW decoder.
 */
export function decodeGifLzw(
  minCodeSize: number,
  compressed: Uint8Array,
  pixelCount: number
): Uint8Array {
  if (minCodeSize < 1 || minCodeSize > 11) {
    throw new Error('INVALID_LZW');
  }

  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const maxStack = 4096;

  const prefix = new Int32Array(maxStack);
  const suffix = new Uint8Array(maxStack);
  const pixelStack = new Uint8Array(maxStack + 1);
  const pixels = new Uint8Array(pixelCount);

  let available = eoiCode + 1;
  let codeSize = minCodeSize + 1;
  let codeMask = (1 << codeSize) - 1;

  let datum = 0;
  let bits = 0;
  let bytePos = 0;

  let oldCode = -1;
  let first = 0;
  let top = 0;
  let outPos = 0;

  for (let i = 0; i < clearCode; i++) {
    prefix[i] = -1;
    suffix[i] = i;
  }

  while (outPos < pixelCount) {
    if (top === 0) {
      while (bits < codeSize) {
        if (bytePos >= compressed.length) {
          return pixels;
        }
        datum |= compressed[bytePos++] << bits;
        bits += 8;
      }

      const code = datum & codeMask;
      datum >>= codeSize;
      bits -= codeSize;

      if (code === eoiCode) {
        break;
      }

      if (code === clearCode) {
        codeSize = minCodeSize + 1;
        codeMask = (1 << codeSize) - 1;
        available = eoiCode + 1;
        oldCode = -1;
        continue;
      }

      if (oldCode === -1) {
        if (code < clearCode) {
          pixels[outPos++] = suffix[code];
          oldCode = code;
          first = code;
        }
        continue;
      }

      let curCode = code;
      if (curCode >= available) {
        if (curCode > available) {
          // Malformed code stream; stop cleanly with decoded pixels so far
          break;
        }
        pixelStack[top++] = first;
        curCode = oldCode;
      }

      while (curCode >= clearCode && top < maxStack) {
        pixelStack[top++] = suffix[curCode];
        curCode = prefix[curCode];
        if (curCode < 0) break;
      }

      if (curCode >= 0 && curCode < maxStack) {
        first = suffix[curCode];
        pixelStack[top++] = first;
      }

      if (available < maxStack) {
        prefix[available] = oldCode;
        suffix[available] = first;
        available++;
        if ((available & codeMask) === 0 && available < maxStack && codeSize < 12) {
          codeSize++;
          codeMask = (1 << codeSize) - 1;
        }
      }

      oldCode = code;
    }

    if (top > 0) {
      pixels[outPos++] = pixelStack[--top];
    }
  }

  return pixels;
}

/**
 * Reorders interlaced GIF rows (4-pass interlacing: 0/8, 4/8, 2/4, 1/2).
 */
function deinterlace(indices: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(indices.length);
  const starts = [0, 4, 2, 1];
  const steps = [8, 8, 4, 2];
  let srcRow = 0;

  for (let pass = 0; pass < 4; pass++) {
    for (let dstRow = starts[pass]; dstRow < height; dstRow += steps[pass]) {
      if (srcRow >= height) break;
      out.set(indices.subarray(srcRow * width, (srcRow + 1) * width), dstRow * width);
      srcRow++;
    }
  }
  return out;
}

export interface ParsedGifRawFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  delayCs: number;
  disposalMethod: number;
  transparentIndex: number | null;
  colorTable: Uint8Array;
  pixels: Uint8Array; // deinterlaced palette indices
}

export interface ParsedGifRaw {
  version: '87a' | '89a';
  width: number;
  height: number;
  loopCount: number | null;
  hasGlobalColorTable: boolean;
  globalColorTable: Uint8Array | null;
  usedLocalColorTables: boolean;
  rawFrames: ParsedGifRawFrame[];
  truncated: boolean;
}

/**
 * Pure binary parser for GIF87a/GIF89a (works in both Browser and Node for testing).
 */
export function parseGifBinary(data: Uint8Array): ParsedGifRaw {
  if (data.length < 13) throw new Error('INVALID_GIF');
  const sig = String.fromCharCode(data[0], data[1], data[2]);
  const ver = String.fromCharCode(data[3], data[4], data[5]);
  if (sig !== 'GIF' || (ver !== '87a' && ver !== '89a')) {
    throw new Error('INVALID_GIF');
  }

  const width = readUint16LE(data, 6);
  const height = readUint16LE(data, 8);
  if (width === 0 || height === 0 || width > MAX_DIMENSION || height > MAX_DIMENSION) {
    throw new Error('INVALID_DIMENSIONS');
  }

  const packed = data[10];
  const hasGlobalColorTable = (packed & 0x80) !== 0;
  const gctSize = 1 << ((packed & 0x07) + 1);
  let pos = 13;

  let globalColorTable: Uint8Array | null = null;
  if (hasGlobalColorTable) {
    const end = pos + gctSize * 3;
    if (end > data.length) throw new Error('INVALID_GIF');
    globalColorTable = data.slice(pos, end);
    pos = end;
  }

  let loopCount: number | null = null;
  let usedLocalColorTables = false;
  let truncated = false;

  // Pending Graphic Control Extension state
  let gceDelayCs = 10; // default 100ms when omitted
  let gceDisposal = 0;
  let gceTransparent: number | null = null;

  const rawFrames: ParsedGifRawFrame[] = [];

  while (pos < data.length) {
    const intro = data[pos++];
    if (intro === 0x3b) {
      break; // Trailer
    }

    if (intro === 0x21) {
      if (pos >= data.length) break;
      const label = data[pos++];

      if (label === 0xf9) {
        // Graphic Control Extension
        const blockSize = data[pos++];
        if (blockSize === 4 && pos + 4 <= data.length) {
          const gcePacked = data[pos];
          gceDisposal = (gcePacked >> 2) & 0x07;
          const hasTrans = (gcePacked & 0x01) !== 0;
          gceDelayCs = readUint16LE(data, pos + 1);
          gceTransparent = hasTrans ? data[pos + 3] : null;
          pos += 4;
          // consume terminator (and any trailing sub-blocks)
          pos = skipSubBlocks(data, pos);
        } else {
          pos = skipSubBlocks(data, pos - 1);
        }
      } else if (label === 0xff) {
        // Application Extension (check NETSCAPE2.0 / ANIMEXTS1.0 loop count)
        const blockSize = data[pos++];
        if (blockSize === 11 && pos + 11 <= data.length) {
          const appId = String.fromCharCode(...data.subarray(pos, pos + 11));
          pos += 11;
          if (appId === 'NETSCAPE2.0' || appId === 'ANIMEXTS1.0') {
            if (pos + 4 <= data.length && data[pos] === 3 && data[pos + 1] === 1) {
              loopCount = readUint16LE(data, pos + 2);
              pos += 4;
            }
          }
          pos = skipSubBlocks(data, pos);
        } else {
          pos = skipSubBlocks(data, pos - 1);
        }
      } else {
        pos = skipSubBlocks(data, pos);
      }
      continue;
    }

    if (intro === 0x2c) {
      // Image Descriptor
      if (pos + 9 > data.length) break;
      if (rawFrames.length >= MAX_FRAMES) {
        truncated = true;
        break;
      }

      const left = readUint16LE(data, pos);
      const top = readUint16LE(data, pos + 2);
      const fWidth = readUint16LE(data, pos + 4);
      const fHeight = readUint16LE(data, pos + 6);
      const imgPacked = data[pos + 8];
      pos += 9;

      const hasLocal = (imgPacked & 0x80) !== 0;
      const interlaced = (imgPacked & 0x40) !== 0;
      const lctSize = 1 << ((imgPacked & 0x07) + 1);

      let colorTable: Uint8Array | null = globalColorTable;
      if (hasLocal) {
        usedLocalColorTables = true;
        const end = pos + lctSize * 3;
        if (end > data.length) break;
        colorTable = data.slice(pos, end);
        pos = end;
      }

      if (pos >= data.length) break;
      const lzwMinCodeSize = data[pos++];
      const { bytes: lzwBytes, nextPos } = readSubBlocks(data, pos);
      pos = nextPos;

      if (!colorTable || fWidth === 0 || fHeight === 0) {
        gceDelayCs = 10;
        gceDisposal = 0;
        gceTransparent = null;
        continue;
      }

      const decoded = decodeGifLzw(lzwMinCodeSize, lzwBytes, fWidth * fHeight);
      const pixels = interlaced ? deinterlace(decoded, fWidth, fHeight) : decoded;

      rawFrames.push({
        left,
        top,
        width: fWidth,
        height: fHeight,
        delayCs: gceDelayCs,
        disposalMethod: gceDisposal,
        transparentIndex: gceTransparent,
        colorTable,
        pixels,
      });

      gceDelayCs = 10;
      gceDisposal = 0;
      gceTransparent = null;
      continue;
    }

    // Unknown/padding byte — stop safely
    break;
  }

  if (rawFrames.length === 0) {
    throw new Error('NO_FRAMES');
  }

  return {
    version: ver,
    width,
    height,
    loopCount,
    hasGlobalColorTable,
    globalColorTable,
    usedLocalColorTables,
    rawFrames,
    truncated,
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('CANVAS_EXPORT_FAILED'));
      },
      mime,
      quality
    );
  });
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    img.src = url;
  });
}

/**
 * Decodes a GIF File into composited full-frame PNG blob URLs with accurate disposal handling.
 */
export async function decodeGifFile(file: File): Promise<DecodedGifInfo> {
  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);
  const parsed = parseGifBinary(data);

  const canvas = document.createElement('canvas');
  canvas.width = parsed.width;
  canvas.height = parsed.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  const compData = new Uint8ClampedArray(parsed.width * parsed.height * 4);
  const frames: DecodedGifFrame[] = [];
  let totalDurationMs = 0;
  let globalTransparentIndex: number | null = null;

  for (let i = 0; i < parsed.rawFrames.length; i++) {
    const rf = parsed.rawFrames[i];
    if (globalTransparentIndex === null && rf.transparentIndex !== null) {
      globalTransparentIndex = rf.transparentIndex;
    }

    let restorePrev: Uint8ClampedArray | null = null;
    if (rf.disposalMethod === 3) {
      restorePrev = new Uint8ClampedArray(compData);
    }

    const colorCount = Math.floor(rf.colorTable.length / 3);
    for (let y = 0; y < rf.height; y++) {
      const dstY = rf.top + y;
      if (dstY < 0 || dstY >= parsed.height) continue;
      for (let x = 0; x < rf.width; x++) {
        const dstX = rf.left + x;
        if (dstX < 0 || dstX >= parsed.width) continue;

        const colorIdx = rf.pixels[y * rf.width + x];
        if (rf.transparentIndex !== null && colorIdx === rf.transparentIndex) {
          continue;
        }
        if (colorIdx >= colorCount) continue;

        const pOffset = (dstY * parsed.width + dstX) * 4;
        const cOffset = colorIdx * 3;
        compData[pOffset] = rf.colorTable[cOffset];
        compData[pOffset + 1] = rf.colorTable[cOffset + 1];
        compData[pOffset + 2] = rf.colorTable[cOffset + 2];
        compData[pOffset + 3] = 255;
      }
    }

    // Check if composited frame contains any transparent pixel
    let hasTransparency = false;
    for (let p = 3; p < compData.length; p += 4) {
      if (compData[p] < 255) {
        hasTransparency = true;
        break;
      }
    }

    const imageData = new ImageData(new Uint8ClampedArray(compData), parsed.width, parsed.height);
    ctx.putImageData(imageData, 0, 0);

    const pngBlob = await canvasToBlob(canvas, 'image/png');
    const previewUrl = URL.createObjectURL(pngBlob);
    const delayMs = rf.delayCs * 10;
    const effectiveDelayMs = rf.delayCs <= 1 ? 100 : rf.delayCs * 10;
    totalDurationMs += effectiveDelayMs;

    frames.push({
      index: i,
      delayCs: rf.delayCs,
      delayMs,
      effectiveDelayMs,
      disposalMethod: rf.disposalMethod,
      width: parsed.width,
      height: parsed.height,
      previewUrl,
      byteSize: pngBlob.size,
      hasTransparency,
    });

    // Apply disposal method AFTER capturing frame i
    if (rf.disposalMethod === 2) {
      // Restore to background (transparent)
      for (let y = 0; y < rf.height; y++) {
        const dstY = rf.top + y;
        if (dstY < 0 || dstY >= parsed.height) continue;
        for (let x = 0; x < rf.width; x++) {
          const dstX = rf.left + x;
          if (dstX < 0 || dstX >= parsed.width) continue;
          const pOffset = (dstY * parsed.width + dstX) * 4;
          compData[pOffset] = 0;
          compData[pOffset + 1] = 0;
          compData[pOffset + 2] = 0;
          compData[pOffset + 3] = 0;
        }
      }
    } else if (rf.disposalMethod === 3 && restorePrev) {
      compData.set(restorePrev);
    }
  }

  const averageFps =
    totalDurationMs > 0 ? Math.round((frames.length / (totalDurationMs / 1000)) * 10) / 10 : 0;

  return {
    version: parsed.version,
    width: parsed.width,
    height: parsed.height,
    frameCount: frames.length,
    totalDurationMs,
    averageFps,
    loopCount: parsed.loopCount,
    originalByteSize: file.size,
    hasGlobalColorTable: parsed.hasGlobalColorTable,
    globalColorTable: parsed.globalColorTable,
    globalTransparentIndex,
    usedLocalColorTables: parsed.usedLocalColorTables,
    frames,
    truncated: parsed.truncated,
  };
}

/**
 * Exports a single composited frame as PNG, JPG (white background), or WebP Blob.
 */
export async function exportFrameBlob(
  frame: DecodedGifFrame,
  format: ExportFormat,
  quality: number
): Promise<Blob> {
  if (format === 'png') {
    const res = await fetch(frame.previewUrl);
    return res.blob();
  }

  const img = await loadImageElement(frame.previewUrl);
  const canvas = document.createElement('canvas');
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  if (format === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);

  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/webp';
  return canvasToBlob(canvas, mime, quality / 100);
}

/**
 * Packages selected frames into a downloadable ZIP archive.
 */
export async function buildZipFromFrames(
  frames: DecodedGifFrame[],
  baseName: string,
  format: ExportFormat,
  quality: number,
  onProgress?: (cur: number, tot: number) => void
): Promise<Blob> {
  const zip = new JSZip();
  const ext = format === 'jpeg' ? 'jpg' : format;
  const safeBase = baseName.replace(/\.gif$/i, '').replace(/[^\w\-]+/g, '_') || 'gif';
  const padWidth = Math.max(3, String(frames.length).length);

  for (let i = 0; i < frames.length; i++) {
    onProgress?.(i + 1, frames.length);
    const frame = frames[i];
    const blob = await exportFrameBlob(frame, format, quality);
    const num = String(frame.index + 1).padStart(padWidth, '0');
    zip.file(`${safeBase}_frame_${num}.${ext}`, blob);
  }

  return zip.generateAsync({ type: 'blob' });
}

/**
 * Exports selected frames as a single horizontal strip or grid PNG sprite sheet.
 */
export async function buildSpriteSheetBlob(
  frames: DecodedGifFrame[],
  layout: SpriteLayout,
  columns?: number
): Promise<Blob> {
  if (frames.length === 0) throw new Error('NO_FRAMES');

  const fw = frames[0].width;
  const fh = frames[0].height;
  const cols =
    layout === 'horizontal'
      ? frames.length
      : Math.max(1, Math.min(frames.length, columns || Math.ceil(Math.sqrt(frames.length))));
  const rows = Math.ceil(frames.length / cols);

  const maxSheetDim = 16384;
  const sheetW = cols * fw;
  const sheetH = rows * fh;
  if (sheetW > maxSheetDim || sheetH > maxSheetDim) {
    throw new Error('SPRITE_TOO_LARGE');
  }

  const canvas = document.createElement('canvas');
  canvas.width = sheetW;
  canvas.height = sheetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  for (let i = 0; i < frames.length; i++) {
    const img = await loadImageElement(frames[i].previewUrl);
    const col = i % cols;
    const row = Math.floor(i / cols);
    ctx.drawImage(img, col * fw, row * fh, fw, fh);
  }

  return canvasToBlob(canvas, 'image/png');
}

/**
 * Standard GIF LSB-first LZW encoder returning GIF data sub-blocks terminated by 0x00.
 */
export function encodeGifLzw(minCodeSize: number, indices: Uint8Array): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  const outBytes: number[] = [];
  let curByte = 0;
  let bitPos = 0;

  const writeBits = (code: number, size: number) => {
    curByte |= code << bitPos;
    bitPos += size;
    while (bitPos >= 8) {
      outBytes.push(curByte & 0xff);
      curByte >>= 8;
      bitPos -= 8;
    }
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const table = new Map<number, number>();

  writeBits(clearCode, codeSize);

  if (indices.length > 0) {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      const hit = table.get(key);

      if (hit !== undefined) {
        prefix = hit;
      } else {
        writeBits(prefix, codeSize);
        if (nextCode < 4096) {
          table.set(key, nextCode++);
          if (nextCode > 1 << codeSize && codeSize < 12) {
            codeSize++;
          }
        } else {
          writeBits(clearCode, codeSize);
          table.clear();
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
        }
        prefix = k;
      }
    }
    writeBits(prefix, codeSize);
  }

  writeBits(eoiCode, codeSize);
  if (bitPos > 0) {
    outBytes.push(curByte & 0xff);
  }

  // Pack into <= 255-byte sub-blocks + 0x00 terminator
  const blocks: number[] = [];
  let pos = 0;
  while (pos < outBytes.length) {
    const chunkLen = Math.min(255, outBytes.length - pos);
    blocks.push(chunkLen);
    for (let i = 0; i < chunkLen; i++) {
      blocks.push(outBytes[pos + i]);
    }
    pos += chunkLen;
  }
  blocks.push(0);
  return blocks;
}

function quantizeRgbaTo256(
  rgba: Uint8ClampedArray,
  preferredPalette?: Uint8Array | null
): { palette: Uint8Array; indices: Uint8Array; transparentIndex: number | null } {
  const pixelCount = rgba.length / 4;
  let hasAlpha = false;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] < 128) {
      hasAlpha = true;
      break;
    }
  }

  // Fast exact pass-through if original single Global Color Table covers all opaque pixels
  if (preferredPalette && preferredPalette.length >= 6) {
    const colorCount = Math.floor(preferredPalette.length / 3);
    const map = new Map<number, number>();
    for (let i = 0; i < colorCount; i++) {
      const key =
        (preferredPalette[i * 3] << 16) |
        (preferredPalette[i * 3 + 1] << 8) |
        preferredPalette[i * 3 + 2];
      if (!map.has(key)) map.set(key, i);
    }

    const canReserveTrans = !hasAlpha || colorCount < 256;
    if (canReserveTrans) {
      const transIdx = hasAlpha ? colorCount : null;
      const indices = new Uint8Array(pixelCount);
      let allMatched = true;

      for (let p = 0; p < pixelCount; p++) {
        const off = p * 4;
        if (rgba[off + 3] < 128 && transIdx !== null) {
          indices[p] = transIdx;
          continue;
        }
        const key = (rgba[off] << 16) | (rgba[off + 1] << 8) | rgba[off + 2];
        const hit = map.get(key);
        if (hit === undefined) {
          allMatched = false;
          break;
        }
        indices[p] = hit;
      }

      if (allMatched) {
        const palette = new Uint8Array(256 * 3);
        palette.set(preferredPalette.subarray(0, Math.min(preferredPalette.length, 256 * 3)));
        return { palette, indices, transparentIndex: transIdx };
      }
    }
  }

  // Median-cut 255-color palette quantizer (universal fallback for local color tables)
  const maxColors = hasAlpha ? 255 : 256;
  const step = Math.max(1, Math.floor(pixelCount / 16000));
  const samples: number[] = [];
  for (let p = 0; p < pixelCount; p += step) {
    const off = p * 4;
    if (rgba[off + 3] < 128) continue;
    samples.push(rgba[off], rgba[off + 1], rgba[off + 2]);
  }

  if (samples.length === 0) {
    return {
      palette: new Uint8Array(256 * 3),
      indices: new Uint8Array(pixelCount),
      transparentIndex: hasAlpha ? 255 : null,
    };
  }

  type Box = {
    pixels: number[];
    rMin: number;
    rMax: number;
    gMin: number;
    gMax: number;
    bMin: number;
    bMax: number;
  };
  const makeBox = (arr: number[]): Box => {
    let rMin = 255,
      rMax = 0,
      gMin = 255,
      gMax = 0,
      bMin = 255,
      bMax = 0;
    for (let i = 0; i < arr.length; i += 3) {
      const r = arr[i],
        g = arr[i + 1],
        b = arr[i + 2];
      if (r < rMin) rMin = r;
      if (r > rMax) rMax = r;
      if (g < gMin) gMin = g;
      if (g > gMax) gMax = g;
      if (b < bMin) bMin = b;
      if (b > bMax) bMax = b;
    }
    return { pixels: arr, rMin, rMax, gMin, gMax, bMin, bMax };
  };

  const boxes: Box[] = [makeBox(samples)];
  while (boxes.length < maxColors) {
    let bestIdx = -1;
    let bestRange = 0;
    let bestChannel = 0;

    for (let i = 0; i < boxes.length; i++) {
      const bx = boxes[i];
      if (bx.pixels.length <= 6) continue;
      const rR = bx.rMax - bx.rMin;
      const gR = bx.gMax - bx.gMin;
      const bR = bx.bMax - bx.bMin;
      const m = Math.max(rR, gR, bR);
      if (m > bestRange) {
        bestRange = m;
        bestIdx = i;
        bestChannel = rR >= gR && rR >= bR ? 0 : gR >= bR ? 1 : 2;
      }
    }

    if (bestIdx === -1 || bestRange <= 1) break;
    const bx = boxes.splice(bestIdx, 1)[0];
    const triples: [number, number, number][] = [];
    for (let i = 0; i < bx.pixels.length; i += 3) {
      triples.push([bx.pixels[i], bx.pixels[i + 1], bx.pixels[i + 2]]);
    }
    triples.sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = triples.length >> 1;
    const left: number[] = [];
    const right: number[] = [];
    for (let i = 0; i < mid; i++) left.push(...triples[i]);
    for (let i = mid; i < triples.length; i++) right.push(...triples[i]);
    if (left.length > 0) boxes.push(makeBox(left));
    if (right.length > 0) boxes.push(makeBox(right));
  }

  const palette = new Uint8Array(256 * 3);
  const actualCount = Math.min(maxColors, boxes.length);
  for (let i = 0; i < actualCount; i++) {
    const arr = boxes[i].pixels;
    let rSum = 0,
      gSum = 0,
      bSum = 0;
    const cnt = arr.length / 3;
    for (let j = 0; j < arr.length; j += 3) {
      rSum += arr[j];
      gSum += arr[j + 1];
      bSum += arr[j + 2];
    }
    palette[i * 3] = Math.round(rSum / cnt);
    palette[i * 3 + 1] = Math.round(gSum / cnt);
    palette[i * 3 + 2] = Math.round(bSum / cnt);
  }

  const transIdx = hasAlpha ? 255 : null;
  const cache = new Map<number, number>();
  const indices = new Uint8Array(pixelCount);

  for (let p = 0; p < pixelCount; p++) {
    const off = p * 4;
    if (rgba[off + 3] < 128 && transIdx !== null) {
      indices[p] = transIdx;
      continue;
    }
    const r = rgba[off],
      g = rgba[off + 1],
      b = rgba[off + 2];
    const key = (r << 16) | (g << 8) | b;
    const hit = cache.get(key);
    if (hit !== undefined) {
      indices[p] = hit;
      continue;
    }

    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < actualCount; i++) {
      const dr = r - palette[i * 3];
      const dg = g - palette[i * 3 + 1];
      const db = b - palette[i * 3 + 2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
        if (dist === 0) break;
      }
    }
    cache.set(key, best);
    indices[p] = best;
  }

  return { palette, indices, transparentIndex: transIdx };
}

/**
 * Pure GIF89a encoder from raw RGBA frames (usable in Node for round-trip tests and in Browser).
 */
export function encodeGif89aFromRgba(
  width: number,
  height: number,
  frames: { rgba: Uint8ClampedArray; delayCs: number }[],
  loopCount: number | null,
  preferredPalette?: Uint8Array | null
): Uint8Array {
  const out: number[] = [];

  // Header GIF89a
  out.push(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);
  // Logical Screen Descriptor (no GCT, 256-color resolution hint)
  writeUint16LE(out, width);
  writeUint16LE(out, height);
  out.push(0x70, 0x00, 0x00);

  // NETSCAPE2.0 looping extension
  if (loopCount !== null) {
    out.push(0x21, 0xff, 0x0b);
    const id = 'NETSCAPE2.0';
    for (let i = 0; i < id.length; i++) out.push(id.charCodeAt(i));
    out.push(0x03, 0x01);
    writeUint16LE(out, loopCount);
    out.push(0x00);
  }

  for (const frame of frames) {
    const { palette, indices, transparentIndex } = quantizeRgbaTo256(frame.rgba, preferredPalette);

    // Graphic Control Extension (disposal 2 = restore to bg when transparent, else 1 = keep)
    const disposal = transparentIndex !== null ? 2 : 1;
    const packed = (disposal << 2) | (transparentIndex !== null ? 1 : 0);
    out.push(0x21, 0xf9, 0x04, packed);
    writeUint16LE(out, Math.max(1, Math.round(frame.delayCs)));
    out.push(transparentIndex !== null ? transparentIndex : 0x00, 0x00);

    // Image Descriptor with Local Color Table (256 colors)
    out.push(0x2c);
    writeUint16LE(out, 0);
    writeUint16LE(out, 0);
    writeUint16LE(out, width);
    writeUint16LE(out, height);
    out.push(0x87); // Local color table flag + 256 colors (size = 7)

    for (let i = 0; i < 256 * 3; i++) out.push(palette[i]);

    // LZW Minimum Code Size = 8
    out.push(0x08);
    const lzwBlocks = encodeGifLzw(8, indices);
    for (let i = 0; i < lzwBlocks.length; i++) out.push(lzwBlocks[i]);
  }

  // Trailer
  out.push(0x3b);
  return new Uint8Array(out);
}

/**
 * Builds a smaller animated GIF containing only the selected frames.
 * When preserveSpeed is true, dropped frame delays are folded into the preceding kept frame.
 */
export async function buildReducedGifBlob(
  info: DecodedGifInfo,
  selectedIndices: Set<number>,
  preserveSpeed: boolean,
  onProgress?: (cur: number, tot: number) => void
): Promise<Blob> {
  const kept = info.frames.filter((f) => selectedIndices.has(f.index));
  if (kept.length === 0) throw new Error('NO_FRAMES');

  const delaysCs = new Array<number>(kept.length).fill(0);
  if (preserveSpeed) {
    let keptCursor = -1;
    let leadingDropped = 0;
    for (const f of info.frames) {
      const effCs = Math.max(1, Math.round(f.effectiveDelayMs / 10));
      if (selectedIndices.has(f.index)) {
        keptCursor++;
        delaysCs[keptCursor] = effCs + leadingDropped;
        leadingDropped = 0;
      } else if (keptCursor >= 0) {
        delaysCs[keptCursor] += effCs;
      } else {
        leadingDropped += effCs;
      }
    }
  } else {
    for (let i = 0; i < kept.length; i++) {
      delaysCs[i] = Math.max(1, Math.round(kept[i].effectiveDelayMs / 10));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = info.width;
  canvas.height = info.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  const rgbaFrames: { rgba: Uint8ClampedArray; delayCs: number }[] = [];
  for (let i = 0; i < kept.length; i++) {
    onProgress?.(i + 1, kept.length);
    const img = await loadImageElement(kept[i].previewUrl);
    ctx.clearRect(0, 0, info.width, info.height);
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, info.width, info.height);
    rgbaFrames.push({ rgba: imgData.data, delayCs: delaysCs[i] });
  }

  const preferredPalette = info.usedLocalColorTables ? null : info.globalColorTable;
  const gifBytes = encodeGif89aFromRgba(
    info.width,
    info.height,
    rgbaFrames,
    info.loopCount,
    preferredPalette
  );
  const copy = new ArrayBuffer(gifBytes.byteLength);
  new Uint8Array(copy).set(gifBytes);
  return new Blob([copy], { type: 'image/gif' });
}
