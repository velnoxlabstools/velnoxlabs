import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('study-timetable-planner');
}

export default function StudyTimetablePlannerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
