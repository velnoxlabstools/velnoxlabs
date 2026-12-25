import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('gif-frame-extractor');
}

export default function GifFrameExtractorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
