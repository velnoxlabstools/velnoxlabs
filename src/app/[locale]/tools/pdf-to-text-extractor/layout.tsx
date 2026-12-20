import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('pdf-to-text-extractor');
}

export default function PdfToTextExtractorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
