import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '../_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.peaTracking);

export default async function PeaTrackingPage() {
  return await SeoLandingPage({ pageKey: 'peaTracking' });
}
