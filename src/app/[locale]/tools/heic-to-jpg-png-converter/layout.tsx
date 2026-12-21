import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('heic-to-jpg-png-converter');
}

export default function HeicToJpgPngConverterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
