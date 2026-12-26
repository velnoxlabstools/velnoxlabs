import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('citation-generator');
}

export default function CitationGeneratorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
