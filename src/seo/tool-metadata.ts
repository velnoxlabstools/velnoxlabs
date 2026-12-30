import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { siteConfig } from '@/config';
import { routing } from '@/i18n/routing';
import { getTool } from '@/services/tools';

const BASE_ORIGIN = siteConfig.url.replace(/\/$/, '');

export function getLocalizedUrl(locale: string, pathWithoutLocale: string): string {
  const cleanPath = pathWithoutLocale === '/' ? '' : pathWithoutLocale;
  if (locale === routing.defaultLocale) {
    return `${BASE_ORIGIN}${cleanPath || '/'}`;
  }
  return `${BASE_ORIGIN}/${locale}${cleanPath}`;
}

export function buildAlternates(locale: string, pathWithoutLocale: string) {
  const canonical = getLocalizedUrl(locale, pathWithoutLocale);
  const languages: Record<string, string> = Object.fromEntries(
    routing.locales.map((loc) => [loc, getLocalizedUrl(loc, pathWithoutLocale)])
  );
  languages['x-default'] = getLocalizedUrl(routing.defaultLocale, pathWithoutLocale);
  return { canonical, languages };
}

function resolveToolStrings(
  slug: string,
  tTools: Awaited<ReturnType<typeof getTranslations>>,
  tToolUI: Awaited<ReturnType<typeof getTranslations>>
) {
  const toolRecord = getTool(slug);
  const camelSlug = slug.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

  let title = toolRecord?.name ?? slug;
  let description = toolRecord?.description ?? siteConfig.description;

  const tryTools = tTools as { has: (k: string) => boolean; (k: string): string };
  const tryUI = tToolUI as { has: (k: string) => boolean; (k: string): string };

  if (tryTools.has(`${slug}.name`)) {
    title = tryTools(`${slug}.name`);
  } else if (tryTools.has(`${slug}.title`)) {
    title = tryTools(`${slug}.title`);
  } else if (tryUI.has(`${camelSlug}.title`)) {
    title = tryUI(`${camelSlug}.title`);
  }

  if (tryTools.has(`${slug}.description`)) {
    description = tryTools(`${slug}.description`);
  } else if (tryTools.has(`${slug}.subtitle`)) {
    description = tryTools(`${slug}.subtitle`);
  } else if (tryUI.has(`${camelSlug}.subtitle`)) {
    description = tryUI(`${camelSlug}.subtitle`);
  }

  return { title, description };
}

export async function buildToolMetadata(slug: string, explicitLocale?: string): Promise<Metadata> {
  const locale = explicitLocale ?? (await getLocale());
  const [tTools, tToolUI] = await Promise.all([
    getTranslations({ locale, namespace: 'Tools' }),
    getTranslations({ locale, namespace: 'ToolUI' }),
  ]);

  const { title, description } = resolveToolStrings(slug, tTools, tToolUI);
  const alternates = buildAlternates(locale, `/tools/${slug}`);

  return {
    title,
    description,
    alternates,
    openGraph: {
      type: 'website',
      siteName: siteConfig.name,
      title: `${title} | ${siteConfig.name}`,
      description,
      url: alternates.canonical,
    },
    twitter: {
      card: 'summary',
      title: `${title} | ${siteConfig.name}`,
      description,
    },
  };
}

export async function buildLocalePageMetadata(
  pathWithoutLocale: string,
  namespace: string,
  titleKey: string,
  descKey: string,
  explicitLocale?: string
): Promise<Metadata> {
  const locale = explicitLocale ?? (await getLocale());
  const t = await getTranslations({ locale, namespace });
  const tryT = t as { has: (k: string) => boolean; (k: string): string };
  const title = tryT.has(titleKey) ? tryT(titleKey) : siteConfig.name;
  const description = tryT.has(descKey) ? tryT(descKey) : siteConfig.description;
  const alternates = buildAlternates(locale, pathWithoutLocale);

  return {
    title,
    description,
    alternates,
    openGraph: {
      type: 'website',
      siteName: siteConfig.name,
      title,
      description,
      url: alternates.canonical,
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  };
}
