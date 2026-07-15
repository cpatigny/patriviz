import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '@/app/_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(
  SEO_PAGES.excelAlternativeWealthTracking,
);

/**
 * Public SEO page for users replacing spreadsheet-based wealth tracking.
 */
export default async function ExcelAlternativeWealthTrackingPage() {
  return await SeoLandingPage({ pageKey: 'excelAlternativeWealthTracking' });
}
