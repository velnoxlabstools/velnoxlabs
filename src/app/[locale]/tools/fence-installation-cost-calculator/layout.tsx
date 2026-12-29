import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('fence-installation-cost-calculator');
}

export default function FenceInstallationCostCalculatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
