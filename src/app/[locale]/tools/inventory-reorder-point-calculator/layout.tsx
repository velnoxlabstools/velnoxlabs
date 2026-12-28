import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('inventory-reorder-point-calculator');
}

export default function InventoryReorderPointLayout({ children }: { children: React.ReactNode }) {
  return children;
}
