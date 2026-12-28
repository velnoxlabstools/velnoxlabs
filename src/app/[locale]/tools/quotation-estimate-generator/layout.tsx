import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('quotation-estimate-generator');
}

export default function QuotationEstimateGeneratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
