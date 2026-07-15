import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '../_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.wealthDashboard);

export default async function WealthDashboardPage() {
  return await SeoLandingPage({ pageKey: 'wealthDashboard' });
}
