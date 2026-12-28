import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('cash-flow-forecast-calculator');
}

export default function CashFlowForecastLayout({ children }: { children: React.ReactNode }) {
  return children;
}
