import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('repair-pdf');
}

export default function RepairPdfLayout({ children }: { children: React.ReactNode }) {
  return children;
}
