import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('gpa-calculator');
}

export default function GpaCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
