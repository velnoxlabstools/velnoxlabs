import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('unlock-pdf-with-password');
}

export default function UnlockPdfWithPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
