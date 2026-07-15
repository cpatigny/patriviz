import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '@/app/_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.wealthTracking);

/**
 * Public SEO page for broad wealth-tracking search intent.
 */
export default async function WealthTrackingPage() {
  return await SeoLandingPage({ pageKey: 'wealthTracking' });
}
