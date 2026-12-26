import type { Metadata } from 'next';
import { buildToolMetadata } from '@/seo/tool-metadata';

export async function generateMetadata(): Promise<Metadata> {
  return buildToolMetadata('social-media-trends-explorer');
}

export default function SocialMediaTrendsExplorerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
