import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('us-state-sales-tax-calculator');
}

export default function UsStateSalesTaxCalculatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
