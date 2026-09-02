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
    path: APP_ROUTES.demo,
    priority: 0.85,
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
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.wealthDashboard,
    priority: 0.8,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.stockPortfolioTracking,
    priority: 0.8,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.peaTracking,
    priority: 0.78,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.assuranceVieTracking,
    priority: 0.78,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.ctoTracking,
    priority: 0.76,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.portfolioCsvImport,
    priority: 0.74,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.capitalGainsTracking,
    priority: 0.74,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.about,
    priority: 0.6,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.tools,
    priority: 0.72,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.performancePortfolioCalculator,
    priority: 0.78,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.modifiedDietzCalculator,
    priority: 0.74,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.xirrPortfolioCalculator,
    priority: 0.74,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.twrCalculator,
    priority: 0.72,
  },
  {
    changeFrequency: 'monthly',
    path: APP_ROUTES.calculationMethod,
    priority: 0.65,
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
