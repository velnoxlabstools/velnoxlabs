import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('monthly-budget-planner');
}

export default function MonthlyBudgetPlannerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
