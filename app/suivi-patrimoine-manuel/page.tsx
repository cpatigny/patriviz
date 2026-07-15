import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '@/app/_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.manualWealthTracking);

/**
 * Public SEO page for manual wealth-tracking search intent.
 */
export default async function ManualWealthTrackingPage() {
  return await SeoLandingPage({ pageKey: 'manualWealthTracking' });
}
