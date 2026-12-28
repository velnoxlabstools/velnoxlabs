import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('break-even-point-calculator');
}

export default function BreakEvenPointLayout({ children }: { children: React.ReactNode }) {
  return children;
}
