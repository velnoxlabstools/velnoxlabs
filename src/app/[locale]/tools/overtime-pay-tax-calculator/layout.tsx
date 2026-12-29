import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('overtime-pay-tax-calculator');
}

export default function OvertimePayTaxCalculatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
