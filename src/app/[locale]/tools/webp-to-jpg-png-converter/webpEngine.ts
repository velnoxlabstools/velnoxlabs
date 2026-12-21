export type WebpOutputFormat = 'image/jpeg' | 'image/png';

export interface ConvertedWebpItem {
  originalName: string;
  outputName: string;
  originalSize: number;
  outputSize: number;
  blob: Blob;
  previewUrl: string;
}

function stripExt(name: string): string {
  return name.replace(/\.(webp|avif)$/i, '') || 'image';
}

export async function convertWebpOrAvifFile(
  file: File,
  format: WebpOutputFormat,
  quality: number
): Promise<ConvertedWebpItem> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('DECODE_FAILED'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('NO_CANVAS');

    if (format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(img, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('ENCODE_FAILED'))),
        format,
        format === 'image/png' ? undefined : quality
      );
    });

    const ext = format === 'image/png' ? 'png' : 'jpg';
    const outputName = `${stripExt(file.name)}.${ext}`;
    const previewUrl = URL.createObjectURL(blob);

    return {
      originalName: file.name,
      outputName,
      originalSize: file.size,
      outputSize: blob.size,
      blob,
      previewUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function buildZipFromWebpItems(items: ConvertedWebpItem[]): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  for (const item of items) {
    zip.file(item.outputName, item.blob);
  }
  return zip.generateAsync({ type: 'blob' });
}
