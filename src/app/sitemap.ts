import type { MetadataRoute } from 'next';
import { getAllRoutes } from '@/services/routing';
import { getTool } from '@/services/tools';
import { routing } from '@/i18n/routing';
import { getLocalizedUrl } from '@/seo/tool-metadata';

export const revalidate = 86400;

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = getAllRoutes();
  const entries: MetadataRoute.Sitemap = [];

  for (const r of routes) {
    const toolRecord = r.type === 'tool' && r.slug ? getTool(r.slug) : undefined;
    const languages = Object.fromEntries(
      routing.locales.map((loc) => [loc, getLocalizedUrl(loc, r.path)])
    );

    for (const locale of routing.locales) {
      entries.push({
        url: getLocalizedUrl(locale, r.path),
        lastModified: toolRecord?.updatedAt ? new Date(toolRecord.updatedAt) : undefined,
        changeFrequency: r.changeFrequency,
        priority:
          locale === routing.defaultLocale
            ? r.priority
            : Math.max(0.1, Number(((r.priority ?? 0.5) - 0.1).toFixed(1))),
        alternates: {
          languages,
        },
      });
    }
  }

  return entries;
}
