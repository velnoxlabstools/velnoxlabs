import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('remove-pdf-metadata');
}

export default function RemovePdfMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
