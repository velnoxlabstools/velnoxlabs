import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('protein-macro-calculator');
}

export default function ToolLayout({ children }: { children: React.ReactNode }) {
  return children;
}
