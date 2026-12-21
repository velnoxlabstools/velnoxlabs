export type HeicOutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ConvertedHeicItem {
  originalName: string;
  outputName: string;
  originalSize: number;
  outputSize: number;
  blob: Blob;
  previewUrl: string;
}

export function getExtForFormat(fmt: HeicOutputFormat): string {
  if (fmt === 'image/png') return 'png';
  if (fmt === 'image/webp') return 'webp';
  return 'jpg';
}

export function stripHeicExt(name: string): string {
  return name.replace(/\.(heic|heif)$/i, '') || 'photo';
}

export async function convertHeicFile(
  file: File,
  format: HeicOutputFormat,
  quality: number
): Promise<ConvertedHeicItem> {
  const heic2anyModule = await import('heic2any');
  const heic2any = heic2anyModule.default;

  const result = await heic2any({
    blob: file,
    toType: format,
    quality: format === 'image/png' ? undefined : quality,
  });

  const blob = Array.isArray(result) ? result[0] : result;
  const outputName = `${stripHeicExt(file.name)}.${getExtForFormat(format)}`;
  const previewUrl = URL.createObjectURL(blob);

  return {
    originalName: file.name,
    outputName,
    originalSize: file.size,
    outputSize: blob.size,
    blob,
    previewUrl,
  };
}

export async function buildZipFromConverted(items: ConvertedHeicItem[]): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  for (const item of items) {
    zip.file(item.outputName, item.blob);
  }
  return zip.generateAsync({ type: 'blob' });
}
