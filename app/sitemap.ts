/**
 * @fileoverview Public sitemap for search-indexable Patriviz pages.
 */

import type { MetadataRoute } from 'next';

import { APP_ROUTES } from '@/lib/constants/routes';

const SITE_URL = 'https://patriviz.com';

const indexableRoutes = [
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.home,
    priority: 1,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.wealthTracking,
    priority: 0.9,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.manualWealthTracking,
    priority: 0.85,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.noBankConnectionWealthTracking,
    priority: 0.85,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.excelAlternativeWealthTracking,
    priority: 0.75,
  },
] as const satisfies ReadonlyArray<{
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  path: string;
  priority: number;
}>;

/**
 * Returns the indexable public URLs for crawlers.
 *
 * @returns Static sitemap entries for public marketing pages only.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return indexableRoutes.map((route) => ({
    changeFrequency: route.changeFrequency,
    priority: route.priority,
    url: `${SITE_URL}${route.path}`,
  }));
}
