import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('ecommerce-profit-calculator');
}

export default function EcommerceProfitLayout({ children }: { children: React.ReactNode }) {
  return children;
}
