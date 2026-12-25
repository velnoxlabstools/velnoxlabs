export interface MetadataTag {
  group: 'camera' | 'exposure' | 'datetime' | 'gps' | 'software' | 'text' | 'other';
  key: string;
  value: string;
}

export interface GpsCoords {
  latitude: number;
  longitude: number;
  altitude?: number;
}

export type DetectedImageFormat = 'jpeg' | 'png' | 'webp' | 'other';

export interface ParsedImageMetadata {
  format: DetectedImageFormat;
  width: number;
  height: number;
  orientation: number;
  hasExif: boolean;
  hasGps: boolean;
  hasXmp: boolean;
  hasIptc: boolean;
  hasIcc: boolean;
  hasComments: boolean;
  gps: GpsCoords | null;
  tags: MetadataTag[];
}

export interface StripOptions {
  keepIccProfile: boolean;
  fixOrientation: boolean;
}

export interface ProcessedImageItem {
  id: string;
  fileName: string;
  outputName: string;
  originalSize: number;
  cleanedSize: number;
  originalMeta: ParsedImageMetadata;
  cleanedMeta: ParsedImageMetadata;
  removedCount: number;
  method: 'lossless' | 'canvas';
  previewUrl: string;
  cleanedBlob: Blob;
  cleanedBytesUrl?: string;
}

function readAscii(view: DataView, start: number, len: number): string {
  const end = Math.min(view.byteLength, start + len);
  let out = '';
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) out += String.fromCharCode(code);
  }
  return out.trim();
}

function readBytesString(bytes: Uint8Array, start: number, len: number): string {
  const end = Math.min(bytes.length, start + len);
  let out = '';
  for (let i = start; i < end; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function detectFormat(bytes: Uint8Array): DetectedImageFormat {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    readBytesString(bytes, 0, 4) === 'RIFF' &&
    readBytesString(bytes, 8, 4) === 'WEBP'
  ) {
    return 'webp';
  }
  return 'other';
}

const IFD0_TAGS: Record<number, { label: string; group: MetadataTag['group'] }> = {
  0x010e: { label: 'Description', group: 'text' },
  0x010f: { label: 'Camera Make', group: 'camera' },
  0x0110: { label: 'Camera Model', group: 'camera' },
  0x0112: { label: 'Orientation', group: 'other' },
  0x0131: { label: 'Software', group: 'software' },
  0x0132: { label: 'Date / Time', group: 'datetime' },
  0x013b: { label: 'Artist / Author', group: 'text' },
  0x8298: { label: 'Copyright', group: 'text' },
};

const EXIF_TAGS: Record<number, { label: string; group: MetadataTag['group'] }> = {
  0x829a: { label: 'Exposure Time', group: 'exposure' },
  0x829d: { label: 'Aperture (F-Stop)', group: 'exposure' },
  0x8827: { label: 'ISO', group: 'exposure' },
  0x9003: { label: 'Date Taken', group: 'datetime' },
  0x9004: { label: 'Date Digitized', group: 'datetime' },
  0x920a: { label: 'Focal Length', group: 'exposure' },
  0x9209: { label: 'Flash', group: 'exposure' },
  0xa002: { label: 'EXIF Width', group: 'other' },
  0xa003: { label: 'EXIF Height', group: 'other' },
  0xa420: { label: 'Unique Image ID', group: 'other' },
  0xa430: { label: 'Camera Owner', group: 'camera' },
  0xa431: { label: 'Body Serial Number', group: 'camera' },
  0xa433: { label: 'Lens Make', group: 'camera' },
  0xa434: { label: 'Lens Model', group: 'camera' },
};

const TYPE_SIZES: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  7: 1, // UNDEFINED
  9: 4, // SLONG
  10: 8, // SRATIONAL
};

function readRational(view: DataView, offset: number, le: boolean, signed: boolean): number {
  if (offset + 8 > view.byteLength) return 0;
  const num = signed ? view.getInt32(offset, le) : view.getUint32(offset, le);
  const den = signed ? view.getInt32(offset + 4, le) : view.getUint32(offset + 4, le);
  return den === 0 ? 0 : num / den;
}

function readIfdEntries(
  view: DataView,
  tiffStart: number,
  ifdOffset: number,
  le: boolean
): {
  tag: number;
  type: number;
  count: number;
  rawValueOffset: number;
  valOffset: number;
}[] {
  const absOffset = tiffStart + ifdOffset;
  if (absOffset + 2 > view.byteLength) return [];
  const count = view.getUint16(absOffset, le);
  const entries = [];
  for (let i = 0; i < count; i++) {
    const entryOffset = absOffset + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOffset, le);
    const type = view.getUint16(entryOffset + 2, le);
    const valCount = view.getUint32(entryOffset + 4, le);
    const typeSize = TYPE_SIZES[type] ?? 1;
    const byteSize = typeSize * valCount;
    const rawValueOffset = entryOffset + 8;
    const valOffset =
      byteSize <= 4 ? rawValueOffset : tiffStart + view.getUint32(rawValueOffset, le);
    entries.push({ tag, type, count: valCount, rawValueOffset, valOffset });
  }
  return entries;
}

function readNumericValue(
  view: DataView,
  entry: { type: number; valOffset: number },
  le: boolean
): number {
  if (entry.type === 3 && entry.valOffset + 2 <= view.byteLength) {
    return view.getUint16(entry.valOffset, le);
  }
  if (entry.type === 4 && entry.valOffset + 4 <= view.byteLength) {
    return view.getUint32(entry.valOffset, le);
  }
  if (entry.type === 5) return readRational(view, entry.valOffset, le, false);
  if (entry.type === 10) return readRational(view, entry.valOffset, le, true);
  return 0;
}

function parseTiffExif(bytes: Uint8Array, tiffStart: number, meta: ParsedImageMetadata): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (tiffStart + 8 > view.byteLength) return;

  const endian = readBytesString(bytes, tiffStart, 2);
  if (endian !== 'II' && endian !== 'MM') return;
  const le = endian === 'II';
  const magic = view.getUint16(tiffStart + 2, le);
  if (magic !== 42) return;

  meta.hasExif = true;
  const ifd0Offset = view.getUint32(tiffStart + 4, le);
  const ifd0 = readIfdEntries(view, tiffStart, ifd0Offset, le);

  let exifIfdOffset = 0;
  let gpsIfdOffset = 0;

  for (const entry of ifd0) {
    if (entry.tag === 0x8769) {
      exifIfdOffset = view.getUint32(entry.rawValueOffset, le);
      continue;
    }
    if (entry.tag === 0x8825) {
      gpsIfdOffset = view.getUint32(entry.rawValueOffset, le);
      continue;
    }
    if (entry.tag === 0x0112) {
      const ori = readNumericValue(view, entry, le);
      if (ori >= 1 && ori <= 8) meta.orientation = ori;
    }
    const info = IFD0_TAGS[entry.tag];
    if (!info) continue;

    let value = '';
    if (entry.type === 2) {
      value = readAscii(view, entry.valOffset, entry.count);
    } else {
      const num = readNumericValue(view, entry, le);
      value = num ? String(Math.round(num * 100) / 100) : '';
    }
    if (value) {
      meta.tags.push({ group: info.group, key: info.label, value });
    }
  }

  if (exifIfdOffset > 0) {
    const exifEntries = readIfdEntries(view, tiffStart, exifIfdOffset, le);
    for (const entry of exifEntries) {
      const info = EXIF_TAGS[entry.tag];
      if (!info) continue;
      let value = '';
      if (entry.type === 2) {
        value = readAscii(view, entry.valOffset, entry.count);
      } else if (entry.tag === 0x829a) {
        const exp = readRational(view, entry.valOffset, le, false);
        value = exp > 0 ? (exp < 1 ? `1/${Math.round(1 / exp)} s` : `${exp.toFixed(2)} s`) : '';
      } else if (entry.tag === 0x829d) {
        const fn = readRational(view, entry.valOffset, le, false);
        value = fn > 0 ? `f/${fn.toFixed(1)}` : '';
      } else if (entry.tag === 0x920a) {
        const fl = readRational(view, entry.valOffset, le, false);
        value = fl > 0 ? `${fl.toFixed(1)} mm` : '';
      } else if (entry.tag === 0x9209) {
        const fl = readNumericValue(view, entry, le);
        value = (fl & 1) === 1 ? 'Fired' : 'Off';
      } else {
        const num = readNumericValue(view, entry, le);
        value = num > 0 ? String(Math.round(num)) : '';
      }
      if (value) {
        meta.tags.push({ group: info.group, key: info.label, value });
      }
    }
  }

  if (gpsIfdOffset > 0) {
    const gpsEntries = readIfdEntries(view, tiffStart, gpsIfdOffset, le);
    let latRef = 'N';
    let lonRef = 'E';
    let latVals: number[] | null = null;
    let lonVals: number[] | null = null;
    let altRef = 0;
    let altVal: number | undefined;
    let gpsDate = '';

    for (const entry of gpsEntries) {
      if (entry.tag === 0x0001 && entry.type === 2) {
        latRef = readAscii(view, entry.valOffset, entry.count).toUpperCase() || 'N';
      } else if (entry.tag === 0x0003 && entry.type === 2) {
        lonRef = readAscii(view, entry.valOffset, entry.count).toUpperCase() || 'E';
      } else if (entry.tag === 0x0002 && entry.type === 5 && entry.count >= 3) {
        latVals = [
          readRational(view, entry.valOffset, le, false),
          readRational(view, entry.valOffset + 8, le, false),
          readRational(view, entry.valOffset + 16, le, false),
        ];
      } else if (entry.tag === 0x0004 && entry.type === 5 && entry.count >= 3) {
        lonVals = [
          readRational(view, entry.valOffset, le, false),
          readRational(view, entry.valOffset + 8, le, false),
          readRational(view, entry.valOffset + 16, le, false),
        ];
      } else if (entry.tag === 0x0005 && entry.valOffset < view.byteLength) {
        altRef = view.getUint8(entry.valOffset);
      } else if (entry.tag === 0x0006 && entry.type === 5) {
        altVal = readRational(view, entry.valOffset, le, false);
      } else if (entry.tag === 0x001d && entry.type === 2) {
        gpsDate = readAscii(view, entry.valOffset, entry.count);
      }
    }

    if (latVals && lonVals) {
      let lat = latVals[0] + latVals[1] / 60 + latVals[2] / 3600;
      let lon = lonVals[0] + lonVals[1] / 60 + lonVals[2] / 3600;
      if (latRef === 'S') lat = -lat;
      if (lonRef === 'W') lon = -lon;
      if (Number.isFinite(lat) && Number.isFinite(lon) && (lat !== 0 || lon !== 0)) {
        meta.hasGps = true;
        meta.gps = {
          latitude: lat,
          longitude: lon,
          altitude:
            typeof altVal === 'number' && Number.isFinite(altVal)
              ? altRef === 1
                ? -altVal
                : altVal
              : undefined,
        };
        meta.tags.push({
          group: 'gps',
          key: 'GPS Latitude',
          value: `${Math.abs(lat).toFixed(6)}° ${lat >= 0 ? 'N' : 'S'}`,
        });
        meta.tags.push({
          group: 'gps',
          key: 'GPS Longitude',
          value: `${Math.abs(lon).toFixed(6)}° ${lon >= 0 ? 'E' : 'W'}`,
        });
        if (typeof meta.gps.altitude === 'number') {
          meta.tags.push({
            group: 'gps',
            key: 'GPS Altitude',
            value: `${meta.gps.altitude.toFixed(1)} m`,
          });
        }
        if (gpsDate) {
          meta.tags.push({ group: 'gps', key: 'GPS Date', value: gpsDate });
        }
      }
    }
  }
}

function parseJpegMetadata(bytes: Uint8Array, meta: ParsedImageMetadata): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 2;

  while (pos + 4 <= bytes.length) {
    if (bytes[pos] !== 0xff) break;
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) break;
    const marker = bytes[pos++];
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (pos + 2 > bytes.length) break;

    const segLen = view.getUint16(pos, false);
    const segDataStart = pos + 2;
    const segEnd = pos + segLen;
    if (segLen < 2 || segEnd > bytes.length) break;

    if (marker >= 0xc0 && marker <= 0xc3 && segDataStart + 5 <= bytes.length) {
      meta.height = view.getUint16(segDataStart + 1, false);
      meta.width = view.getUint16(segDataStart + 3, false);
    } else if (marker === 0xe1) {
      const header = readBytesString(bytes, segDataStart, 6);
      if (header === 'Exif\0\0') {
        parseTiffExif(bytes, segDataStart + 6, meta);
      } else {
        const xmpHeader = readBytesString(bytes, segDataStart, 29);
        if (xmpHeader.startsWith('http://ns.adobe.com/xap/1.0/')) {
          meta.hasXmp = true;
          meta.tags.push({ group: 'software', key: 'XMP Packet', value: `${segLen - 2} bytes` });
        }
      }
    } else if (marker === 0xe2) {
      if (readBytesString(bytes, segDataStart, 11) === 'ICC_PROFILE') {
        meta.hasIcc = true;
      }
    } else if (marker === 0xed) {
      if (readBytesString(bytes, segDataStart, 13) === 'Photoshop 3.0') {
        meta.hasIptc = true;
        meta.tags.push({ group: 'text', key: 'IPTC / Photoshop', value: `${segLen - 2} bytes` });
      }
    } else if (marker === 0xfe) {
      meta.hasComments = true;
      const comment = readAscii(view, segDataStart, Math.min(120, segLen - 2));
      meta.tags.push({
        group: 'text',
        key: 'JPEG Comment',
        value: comment || `${segLen - 2} bytes`,
      });
    }

    pos = segEnd;
  }
}

function parsePngMetadata(bytes: Uint8Array, meta: ParsedImageMetadata): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 8;

  while (pos + 12 <= bytes.length) {
    const length = view.getUint32(pos, false);
    const type = readBytesString(bytes, pos + 4, 4);
    const dataStart = pos + 8;
    const chunkEnd = dataStart + length + 4;
    if (chunkEnd > bytes.length) break;

    if (type === 'IHDR' && length >= 8) {
      meta.width = view.getUint32(dataStart, false);
      meta.height = view.getUint32(dataStart + 4, false);
    } else if (type === 'eXIf') {
      parseTiffExif(bytes, dataStart, meta);
    } else if (type === 'tEXt') {
      const text = readBytesString(bytes, dataStart, length);
      const nul = text.indexOf('\0');
      const key = nul >= 0 ? text.slice(0, nul) : 'PNG Text';
      const val = nul >= 0 ? text.slice(nul + 1) : text;
      if (val.trim()) {
        meta.tags.push({ group: 'text', key: key || 'PNG Text', value: val.slice(0, 120) });
      }
    } else if (type === 'iTXt') {
      const text = readBytesString(bytes, dataStart, Math.min(length, 200));
      if (text.includes('XML:com.adobe.xmp')) {
        meta.hasXmp = true;
        meta.tags.push({ group: 'software', key: 'XMP Metadata', value: `${length} bytes` });
      } else {
        const nul = text.indexOf('\0');
        const key = nul >= 0 ? text.slice(0, nul) : 'PNG iTXt';
        meta.tags.push({ group: 'text', key: key || 'PNG iTXt', value: `${length} bytes` });
      }
    } else if (type === 'zTXt') {
      const key = readAscii(view, dataStart, Math.min(length, 80));
      meta.tags.push({ group: 'text', key: key || 'Compressed Text', value: `${length} bytes` });
    } else if (type === 'tIME' && length >= 7) {
      const y = view.getUint16(dataStart, false);
      const mo = bytes[dataStart + 2];
      const d = bytes[dataStart + 3];
      const h = bytes[dataStart + 4];
      const mi = bytes[dataStart + 5];
      const s = bytes[dataStart + 6];
      const pad = (n: number) => String(n).padStart(2, '0');
      meta.tags.push({
        group: 'datetime',
        key: 'Modified Time',
        value: `${y}-${pad(mo)}-${pad(d)} ${pad(h)}:${pad(mi)}:${pad(s)}`,
      });
    } else if (type === 'iCCP') {
      meta.hasIcc = true;
    } else if (type === 'IEND') {
      break;
    }

    pos = chunkEnd;
  }
}

function parseWebpMetadata(bytes: Uint8Array, meta: ParsedImageMetadata): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 12;

  while (pos + 8 <= bytes.length) {
    const fourCC = readBytesString(bytes, pos, 4);
    const size = view.getUint32(pos + 4, true);
    const dataStart = pos + 8;
    const nextPos = dataStart + size + (size % 2);
    if (dataStart + size > bytes.length) break;

    if (fourCC === 'VP8X' && size >= 10) {
      const w =
        1 + (bytes[dataStart + 4] | (bytes[dataStart + 5] << 8) | (bytes[dataStart + 6] << 16));
      const h =
        1 + (bytes[dataStart + 7] | (bytes[dataStart + 8] << 8) | (bytes[dataStart + 9] << 16));
      meta.width = w;
      meta.height = h;
    } else if (fourCC === 'EXIF') {
      const hasPrefix = readBytesString(bytes, dataStart, 6) === 'Exif\0\0';
      parseTiffExif(bytes, hasPrefix ? dataStart + 6 : dataStart, meta);
    } else if (fourCC === 'XMP ') {
      meta.hasXmp = true;
      meta.tags.push({ group: 'software', key: 'XMP Packet', value: `${size} bytes` });
    } else if (fourCC === 'ICCP') {
      meta.hasIcc = true;
    }

    pos = nextPos;
  }
}

export function parseImageMetadata(bytes: Uint8Array): ParsedImageMetadata {
  const format = detectFormat(bytes);
  const meta: ParsedImageMetadata = {
    format,
    width: 0,
    height: 0,
    orientation: 1,
    hasExif: false,
    hasGps: false,
    hasXmp: false,
    hasIptc: false,
    hasIcc: false,
    hasComments: false,
    gps: null,
    tags: [],
  };

  try {
    if (format === 'jpeg') parseJpegMetadata(bytes, meta);
    else if (format === 'png') parsePngMetadata(bytes, meta);
    else if (format === 'webp') parseWebpMetadata(bytes, meta);
  } catch {
    // Gracefully return whatever tags were successfully parsed
  }

  return meta;
}

function stripJpegBytes(bytes: Uint8Array, keepIcc: boolean): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Uint8Array[] = [bytes.subarray(0, 2)]; // SOI
  let pos = 2;

  while (pos < bytes.length) {
    if (bytes[pos] !== 0xff) {
      chunks.push(bytes.subarray(pos));
      break;
    }
    const markerStart = pos;
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }
    const marker = bytes[pos++];
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(bytes.subarray(markerStart, pos));
      continue;
    }
    if (pos + 2 > bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }
    const segLen = view.getUint16(pos, false);
    const segDataStart = pos + 2;
    const segEnd = pos + segLen;
    if (segLen < 2 || segEnd > bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }

    let drop = false;
    if (marker === 0xe1 || marker === 0xec || marker === 0xed || marker === 0xfe) {
      // APP1 (EXIF/XMP), APP12 (PictureInfo/Ducky), APP13 (IPTC/Photoshop), COM
      drop = true;
    } else if (marker === 0xe2 && !keepIcc) {
      if (readBytesString(bytes, segDataStart, 11) === 'ICC_PROFILE') drop = true;
    }

    if (!drop) {
      chunks.push(bytes.subarray(markerStart, segEnd));
    }
    pos = segEnd;
  }

  return concatUint8Arrays(chunks);
}

const PNG_DROP_CHUNKS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

function stripPngBytes(bytes: Uint8Array, keepIcc: boolean): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  let pos = 8;

  while (pos + 12 <= bytes.length) {
    const length = view.getUint32(pos, false);
    const type = readBytesString(bytes, pos + 4, 4);
    const chunkEnd = pos + 8 + length + 4;
    if (chunkEnd > bytes.length) break;

    const drop = PNG_DROP_CHUNKS.has(type) || (type === 'iCCP' && !keepIcc);
    if (!drop) {
      chunks.push(bytes.subarray(pos, chunkEnd));
    }
    pos = chunkEnd;
    if (type === 'IEND') break;
  }

  return concatUint8Arrays(chunks);
}

function stripWebpBytes(bytes: Uint8Array, keepIcc: boolean): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept: Uint8Array[] = [];
  let pos = 12;

  while (pos + 8 <= bytes.length) {
    const fourCC = readBytesString(bytes, pos, 4);
    const size = view.getUint32(pos + 4, true);
    const nextPos = pos + 8 + size + (size % 2);
    if (pos + 8 + size > bytes.length) break;

    const drop = fourCC === 'EXIF' || fourCC === 'XMP ' || (fourCC === 'ICCP' && !keepIcc);
    if (!drop) {
      const slice = bytes.slice(pos, Math.min(bytes.length, nextPos));
      if (fourCC === 'VP8X' && slice.length >= 12) {
        // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04) flags; optionally ICC (bit 5 = 0x20)
        slice[8] &= ~(0x08 | 0x04);
        if (!keepIcc) slice[8] &= ~0x20;
      }
      kept.push(slice);
    }
    pos = nextPos;
  }

  const payload = concatUint8Arrays(kept);
  const out = new Uint8Array(12 + payload.length);
  out.set(bytes.subarray(0, 4), 0); // RIFF
  const outView = new DataView(out.buffer);
  outView.setUint32(4, 4 + payload.length, true);
  out.set(bytes.subarray(8, 12), 8); // WEBP
  out.set(payload, 12);
  return out;
}

function concatUint8Arrays(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function reencodeViaCanvas(file: File, mime: string): Promise<Uint8Array> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('DECODE_FAILED'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('NO_CANVAS');
    ctx.drawImage(img, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('ENCODE_FAILED'))),
        mime,
        mime === 'image/png' ? undefined : 0.94
      );
    });
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

function mimeForFormat(format: DetectedImageFormat, fallback: string): string {
  if (format === 'jpeg') return 'image/jpeg';
  if (format === 'png') return 'image/png';
  if (format === 'webp') return 'image/webp';
  return fallback || 'image/png';
}

function buildCleanOutputName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot <= 0) return `${fileName}-clean.png`;
  return `${fileName.slice(0, dot)}-clean${fileName.slice(dot)}`;
}

export async function inspectAndCleanImage(
  file: File,
  options: StripOptions
): Promise<ProcessedImageItem> {
  const rawBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(rawBuffer);
  const originalMeta = parseImageMetadata(rawBytes);

  let cleanedBytes: Uint8Array;
  let method: 'lossless' | 'canvas' = 'lossless';
  let outputMime = mimeForFormat(originalMeta.format, file.type);

  const needsCanvasRotation = options.fixOrientation && originalMeta.orientation > 1;

  if (originalMeta.format === 'jpeg' && !needsCanvasRotation) {
    cleanedBytes = stripJpegBytes(rawBytes, options.keepIccProfile);
  } else if (originalMeta.format === 'png') {
    cleanedBytes = stripPngBytes(rawBytes, options.keepIccProfile);
  } else if (originalMeta.format === 'webp' && !needsCanvasRotation) {
    cleanedBytes = stripWebpBytes(rawBytes, options.keepIccProfile);
  } else {
    outputMime =
      originalMeta.format === 'jpeg'
        ? 'image/jpeg'
        : originalMeta.format === 'webp'
          ? 'image/webp'
          : 'image/png';
    cleanedBytes = await reencodeViaCanvas(file, outputMime);
    method = 'canvas';
  }

  const cleanedMeta = parseImageMetadata(cleanedBytes);
  const safeCopy = new Uint8Array(cleanedBytes.byteLength);
  safeCopy.set(cleanedBytes);
  const cleanedBlob = new Blob([safeCopy], { type: outputMime });
  const previewUrl = URL.createObjectURL(cleanedBlob);

  const removedCount = Math.max(0, originalMeta.tags.length - cleanedMeta.tags.length);

  return {
    id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fileName: file.name,
    outputName: buildCleanOutputName(file.name),
    originalSize: file.size,
    cleanedSize: cleanedBlob.size,
    originalMeta,
    cleanedMeta,
    removedCount,
    method,
    previewUrl,
    cleanedBlob,
  };
}

export async function buildZipFromCleanedImages(items: ProcessedImageItem[]): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const used = new Set<string>();
  for (const item of items) {
    let name = item.outputName;
    if (used.has(name)) {
      const dot = name.lastIndexOf('.');
      const base = dot >= 0 ? name.slice(0, dot) : name;
      const ext = dot >= 0 ? name.slice(dot) : '';
      let n = 2;
      while (used.has(`${base}-${n}${ext}`)) n++;
      name = `${base}-${n}${ext}`;
    }
    used.add(name);
    zip.file(name, item.cleanedBlob);
  }
  return zip.generateAsync({ type: 'blob' });
}
