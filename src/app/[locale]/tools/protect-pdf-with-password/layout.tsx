import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('protect-pdf-with-password');
}

export default function ProtectPdfWithPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
