import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('roas-calculator');
}

export default function RoasCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
