import {
  buildSeoPageMetadata,
  SEO_PAGES,
  SeoLandingPage,
} from '../_marketing/seo-pages';

export const metadata = buildSeoPageMetadata(SEO_PAGES.portfolioCsvImport);

export default async function PortfolioCsvImportPage() {
  return await SeoLandingPage({ pageKey: 'portfolioCsvImport' });
}
