import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { ScopedToolMessages } from '@/components/i18n/ScopedToolMessages';
import { buildToolMetadata } from '@/seo/tool-metadata';

interface ToolLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: ToolLayoutProps): Promise<Metadata> {
  const { locale } = await params;
  return buildToolMetadata('fence-installation-cost-calculator', locale);
}

export default async function ToolLayout({ children, params }: ToolLayoutProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <ScopedToolMessages locale={locale} slug="fence-installation-cost-calculator">
      {children}
    </ScopedToolMessages>
  );
}
