import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('pdf-metadata-editor');
}

export default function PdfMetadataEditorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
