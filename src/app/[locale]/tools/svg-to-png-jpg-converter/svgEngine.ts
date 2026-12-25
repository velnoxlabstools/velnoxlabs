export type SvgOutputFormat = 'image/png' | 'image/jpeg' | 'image/webp';

export interface ParsedSvgInfo {
  name: string;
  markup: string;
  baseWidth: number;
  baseHeight: number;
  originalSize: number;
}

export interface ConvertedSvgItem {
  id: string;
  sourceName: string;
  outputName: string;
  width: number;
  height: number;
  originalSize: number;
  outputSize: number;
  blob: Blob;
  previewUrl: string;
}

export interface SvgRenderOptions {
  format: SvgOutputFormat;
  scale: number;
  customWidth?: number;
  customHeight?: number;
  quality: number;
  transparentBg: boolean;
  bgColor: string;
}

export const MAX_EXPORT_DIM = 8192;

function parseLengthAttr(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;

  const match = /^([0-9]*\.?[0-9]+)\s*(px|pt|pc|cm|mm|in)?$/i.exec(trimmed);
  if (!match) return null;
  const value = Number.parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;

  const unit = (match[2] ?? 'px').toLowerCase();
  const unitFactor: Record<string, number> = {
    px: 1,
    pt: 96 / 72,
    pc: 16,
    in: 96,
    cm: 96 / 2.54,
    mm: 96 / 25.4,
  };
  return value * (unitFactor[unit] ?? 1);
}

function parseSvgDocument(markup: string): SVGSVGElement {
  const trimmed = markup.trim();
  if (!trimmed) {
    throw new Error('EMPTY_SVG');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(trimmed, 'image/svg+xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('INVALID_SVG');
  }

  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') {
    throw new Error('INVALID_SVG');
  }

  return root as unknown as SVGSVGElement;
}

export function extractSvgDimensions(svgEl: SVGSVGElement): { width: number; height: number } {
  const attrW = parseLengthAttr(svgEl.getAttribute('width'));
  const attrH = parseLengthAttr(svgEl.getAttribute('height'));
  const viewBoxRaw = svgEl.getAttribute('viewBox');

  let vbW: number | null = null;
  let vbH: number | null = null;
  if (viewBoxRaw) {
    const parts = viewBoxRaw
      .trim()
      .split(/[\s,]+/)
      .map((p) => Number.parseFloat(p));
    if (
      parts.length === 4 &&
      parts.every((n) => Number.isFinite(n)) &&
      parts[2] > 0 &&
      parts[3] > 0
    ) {
      vbW = parts[2];
      vbH = parts[3];
    }
  }

  let width = 512;
  let height = 512;

  if (attrW && attrH) {
    width = attrW;
    height = attrH;
  } else if (attrW && vbW && vbH) {
    width = attrW;
    height = (attrW * vbH) / vbW;
  } else if (attrH && vbW && vbH) {
    height = attrH;
    width = (attrH * vbW) / vbH;
  } else if (vbW && vbH) {
    width = vbW;
    height = vbH;
  } else if (attrW) {
    width = attrW;
    height = attrW;
  } else if (attrH) {
    width = attrH;
    height = attrH;
  }

  return {
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
  };
}

export function parseSvgSource(markup: string, name: string): ParsedSvgInfo {
  const svgEl = parseSvgDocument(markup);
  const { width, height } = extractSvgDimensions(svgEl);
  return {
    name,
    markup,
    baseWidth: width,
    baseHeight: height,
    originalSize: new Blob([markup], { type: 'image/svg+xml' }).size,
  };
}

function sanitizeAndPrepareSvg(svgEl: SVGSVGElement, targetW: number, targetH: number): string {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;

  clone.querySelectorAll('script, foreignObject').forEach((node) => node.remove());
  clone.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.toLowerCase().startsWith('on')) {
        el.removeAttribute(attr.name);
      }
    }
  });
  for (const attr of Array.from(clone.attributes)) {
    if (attr.name.toLowerCase().startsWith('on')) {
      clone.removeAttribute(attr.name);
    }
  }

  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  if (!clone.getAttribute('viewBox')) {
    const { width, height } = extractSvgDimensions(svgEl);
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  clone.setAttribute('width', String(targetW));
  clone.setAttribute('height', String(targetH));

  return new XMLSerializer().serializeToString(clone);
}

export function stripSvgExt(name: string): string {
  return name.replace(/\.svg$/i, '') || 'vector-image';
}

export function getExtForSvgOutput(format: SvgOutputFormat): string {
  if (format === 'image/jpeg') return 'jpg';
  if (format === 'image/webp') return 'webp';
  return 'png';
}

export function clampExportSize(width: number, height: number): { width: number; height: number } {
  let w = Math.max(1, Math.round(width));
  let h = Math.max(1, Math.round(height));
  if (w > MAX_EXPORT_DIM || h > MAX_EXPORT_DIM) {
    const ratio = Math.min(MAX_EXPORT_DIM / w, MAX_EXPORT_DIM / h);
    w = Math.max(1, Math.round(w * ratio));
    h = Math.max(1, Math.round(h * ratio));
  }
  return { width: w, height: h };
}

export async function renderSvgToRaster(
  info: ParsedSvgInfo,
  options: SvgRenderOptions
): Promise<ConvertedSvgItem> {
  const svgEl = parseSvgDocument(info.markup);
  const rawW =
    options.customWidth && options.customWidth > 0
      ? options.customWidth
      : info.baseWidth * options.scale;
  const rawH =
    options.customHeight && options.customHeight > 0
      ? options.customHeight
      : info.baseHeight * options.scale;
  const { width, height } = clampExportSize(rawW, rawH);

  const preparedMarkup = sanitizeAndPrepareSvg(svgEl, width, height);
  const svgBlob = new Blob([preparedMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('RENDER_FAILED'));
      el.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('NO_CANVAS');

    const shouldFillBg = options.format === 'image/jpeg' || !options.transparentBg;
    if (shouldFillBg) {
      ctx.fillStyle = options.bgColor || '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('ENCODE_FAILED'))),
        options.format,
        options.format === 'image/png' ? undefined : options.quality
      );
    });

    const ext = getExtForSvgOutput(options.format);
    const outputName = `${stripSvgExt(info.name)}-${width}x${height}.${ext}`;
    const previewUrl = URL.createObjectURL(blob);

    return {
      id: `${outputName}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sourceName: info.name,
      outputName,
      width,
      height,
      originalSize: info.originalSize,
      outputSize: blob.size,
      blob,
      previewUrl,
    };
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function buildZipFromSvgItems(items: ConvertedSvgItem[]): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const usedNames = new Set<string>();
  for (const item of items) {
    let name = item.outputName;
    if (usedNames.has(name)) {
      const dotIdx = name.lastIndexOf('.');
      const base = dotIdx >= 0 ? name.slice(0, dotIdx) : name;
      const ext = dotIdx >= 0 ? name.slice(dotIdx) : '';
      let counter = 2;
      while (usedNames.has(`${base}-${counter}${ext}`)) counter++;
      name = `${base}-${counter}${ext}`;
    }
    usedNames.add(name);
    zip.file(name, item.blob);
  }
  return zip.generateAsync({ type: 'blob' });
}
