import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'DocsPage' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    robots: { index: false, follow: false },
  };
}

export default async function DocumentationPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'DocsPage' });

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)] py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto text-center space-y-6">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--text-main)]">{t('title')}</h1>
        <p className="text-lg text-[var(--text-muted)] leading-relaxed">{t('subtitle')}</p>
        <div className="mt-12 p-12 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] backdrop-blur-sm">
          <p className="text-2xl font-semibold text-cyan-500 mb-2">{t('comingSoon')}</p>
          <p className="text-[var(--text-muted)]">{t('comingSoonText')}</p>
        </div>
      </div>
    </div>
  );
}
