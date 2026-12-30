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
  return buildToolMetadata('csp-header-builder-and-validator', locale);
}

export default async function ToolLayout({ children, params }: ToolLayoutProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <ScopedToolMessages locale={locale} slug="csp-header-builder-and-validator">
      {children}
    </ScopedToolMessages>
  );
}
