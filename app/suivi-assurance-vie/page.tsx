import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '../_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.assuranceVieTracking);

export default async function AssuranceVieTrackingPage() {
  return await SeoLandingPage({ pageKey: 'assuranceVieTracking' });
}
