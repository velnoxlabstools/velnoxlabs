import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('svg-to-png-jpg-converter');
}

export default function SvgToPngJpgConverterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
