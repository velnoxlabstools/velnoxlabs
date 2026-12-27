import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('profit-margin-markup-calculator');
}

export default function ProfitMarginMarkupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
