import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('attendance-calculator');
}

export default function AttendanceCalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
