import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '../_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.capitalGainsTracking);

export default async function CapitalGainsTrackingPage() {
  return await SeoLandingPage({ pageKey: 'capitalGainsTracking' });
}
