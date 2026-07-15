import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '@/app/_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.stockPortfolioTracking);

/**
 * Public SEO page for stock portfolio tracking across PEA and CTO accounts.
 */
export default async function StockPortfolioTrackingPage() {
  return await SeoLandingPage({ pageKey: 'stockPortfolioTracking' });
}
