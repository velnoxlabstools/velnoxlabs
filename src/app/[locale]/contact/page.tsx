import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { buildLocalePageMetadata } from '@/seo/tool-metadata';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return buildLocalePageMetadata('/contact', 'ContactPage', 'metaTitle', 'metaDescription', locale);
}

export default async function ContactPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'ContactPage' });

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)] py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto text-center space-y-6">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--text-main)]">{t('title')}</h1>

        <p className="text-lg text-[var(--text-muted)] leading-relaxed">{t('subtitle')}</p>

        <div className="mt-12 p-8 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] backdrop-blur-sm">
          <h2 className="text-xl font-semibold text-[var(--text-main)] mb-4">{t('emailTitle')}</h2>
          <a
            href="mailto:velnoxlabss@gmail.com"
            className="text-cyan-500 hover:text-cyan-400 font-medium text-lg break-all"
          >
            velnoxlabss@gmail.com
          </a>
          <p className="mt-4 text-sm text-[var(--text-muted)]">{t('replyTime')}</p>
        </div>

        <div className="mt-8 text-sm text-[var(--text-muted)]">
          <p>{t('suggestionNote')}</p>
        </div>
      </div>
    </div>
  );
}
