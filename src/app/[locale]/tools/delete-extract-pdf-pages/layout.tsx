import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('delete-extract-pdf-pages');
}

export default function DeleteExtractPdfPagesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
