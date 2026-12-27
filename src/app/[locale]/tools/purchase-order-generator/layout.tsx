import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('purchase-order-generator');
}

export default function PurchaseOrderGeneratorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
