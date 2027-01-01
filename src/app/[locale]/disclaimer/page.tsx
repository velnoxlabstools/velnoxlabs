import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { siteConfig } from '@/config';
import { buildLocalePageMetadata } from '@/seo/tool-metadata';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return buildLocalePageMetadata(
    '/disclaimer',
    'DisclaimerPage',
    'metaTitle',
    'metaDescription',
    locale
  );
}

export default async function DisclaimerPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'DisclaimerPage' });

  const baseOrigin = siteConfig.url.replace(/\/$/, '');
  const localePrefix = locale === 'en' ? '' : `/${locale}`;
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: siteConfig.name,
        item: `${baseOrigin}${localePrefix || '/'}`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: t('title'),
        item: `${baseOrigin}${localePrefix}/disclaimer`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)] py-16 px-4 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-[var(--text-main)]">
            {t('title')}
          </h1>
          <p className="mt-4 text-sm text-[var(--text-muted)]">{t('lastUpdated')}</p>
          <p className="mt-4 text-[var(--text-muted)] leading-relaxed">{t('intro')}</p>
        </div>

        <div className="space-y-6 text-[var(--text-muted)] leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-[var(--text-main)] mb-3">
              {t('section1Title')}
            </h2>
            <p>{t('section1Text')}</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-[var(--text-main)] mb-3">
              {t('section2Title')}
            </h2>
            <p>{t('section2Text')}</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-[var(--text-main)] mb-3">
              {t('section3Title')}
            </h2>
            <p>{t('section3Text')}</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-[var(--text-main)] mb-3">
              {t('section4Title')}
            </h2>
            <p>
              {t('section4Text')}{' '}
              <a href="mailto:velnoxlabss@gmail.com" className="text-cyan-500 hover:text-cyan-400">
                velnoxlabss@gmail.com
              </a>
              .
            </p>
          </section>
        </div>

        <div className="pt-4 border-t border-[var(--border-color)] flex flex-wrap gap-4 text-sm">
          <Link
            href="/privacy-policy"
            prefetch={false}
            className="text-cyan-500 hover:text-cyan-400"
          >
            {t('linkPrivacy')}
          </Link>
          <Link
            href="/terms-of-service"
            prefetch={false}
            className="text-cyan-500 hover:text-cyan-400"
          >
            {t('linkTerms')}
          </Link>
          <Link href="/contact" prefetch={false} className="text-cyan-500 hover:text-cyan-400">
            {t('linkContact')}
          </Link>
        </div>
      </div>
    </div>
  );
}
