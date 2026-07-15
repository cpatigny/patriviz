import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '@/app/_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(
  SEO_PAGES.noBankConnectionWealthTracking,
);

/**
 * Public SEO page for no-bank-connection wealth-tracking search intent.
 */
export default async function NoBankConnectionWealthTrackingPage() {
  return await SeoLandingPage({ pageKey: 'noBankConnectionWealthTracking' });
}
