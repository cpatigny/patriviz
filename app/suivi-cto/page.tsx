import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '../_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.ctoTracking);

export default async function CtoTrackingPage() {
  return await SeoLandingPage({ pageKey: 'ctoTracking' });
}
