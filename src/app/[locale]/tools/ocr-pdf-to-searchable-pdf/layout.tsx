import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('ocr-pdf-to-searchable-pdf');
}

export default function OcrPdfToSearchablePdfLayout({ children }: { children: React.ReactNode }) {
  return children;
}
