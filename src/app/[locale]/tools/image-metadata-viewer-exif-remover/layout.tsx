import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('image-metadata-viewer-exif-remover');
}

export default function ImageMetadataViewerExifRemoverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
