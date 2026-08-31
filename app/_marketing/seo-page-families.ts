/** @fileoverview Explicit search-intent families, independent of editorial headings and visual labels. */
import type { SeoPageKey } from './seo-page-content';

export type SeoPageFamily =
  | 'account'
  | 'overview'
  | 'workflow'
  | 'comparison'
  | 'documentation';

const SEO_PAGE_FAMILIES = {
  peaTracking: 'account',
  ctoTracking: 'account',
  assuranceVieTracking: 'account',
  stockPortfolioTracking: 'account',
  wealthTracking: 'overview',
  wealthDashboard: 'overview',
  manualWealthTracking: 'workflow',
  noBankConnectionWealthTracking: 'workflow',
  excelAlternativeWealthTracking: 'comparison',
  portfolioCsvImport: 'documentation',
  capitalGainsTracking: 'documentation',
} as const satisfies Record<SeoPageKey, SeoPageFamily>;

/**
 * Selects the composition for a known public search intent.
 * @param pageKey Stable SEO content key.
 * @returns The explicitly registered presentation family.
 */
export function getSeoPageFamily(pageKey: SeoPageKey): SeoPageFamily {
  return SEO_PAGE_FAMILIES[pageKey];
}
