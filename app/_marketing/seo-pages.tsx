/** @fileoverview Server-rendered search-intent compositions sharing SEO and analytics contracts. */
import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { EditorialAttribution } from '@/components/seo/editorial-attribution';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import { EDITORIAL_AUTHOR } from '@/lib/seo/editorial-content';
import { SeoAccountLayout } from './seo-account-layout';
import { SeoOverviewLayout } from './seo-overview-layout';
import { SeoWorkflowLayout } from './seo-workflow-layout';
import { SeoComparisonLayout } from './seo-comparison-layout';
import { SeoDocumentationLayout } from './seo-documentation-layout';
import { getSeoPageFamily, type SeoPageFamily } from './seo-page-families';
import {
  SeoBreadcrumbs,
  SeoFaqSection,
  SeoRelatedLinks,
} from './seo-shared-sections';
import {
  buildSeoPageJsonLd,
  SEO_PAGES,
  type SeoPageConfig,
  type SeoPageKey,
} from './seo-page-content';

const FAMILY_LAYOUTS = {
  account: SeoAccountLayout,
  overview: SeoOverviewLayout,
  workflow: SeoWorkflowLayout,
  comparison: SeoComparisonLayout,
  documentation: SeoDocumentationLayout,
} satisfies Record<
  SeoPageFamily,
  (props: { config: SeoPageConfig }) => React.JSX.Element
>;

/**
 * Renders the registered composition while preserving route-level SEO and tracking.
 * @param props Stable editorial page key selected by a public route.
 * @returns A server-rendered public page for its search intent.
 */
export async function SeoLandingPage({ pageKey }: { pageKey: SeoPageKey }) {
  const config: SeoPageConfig = SEO_PAGES[pageKey];
  const family = getSeoPageFamily(pageKey);
  const Layout = FAMILY_LAYOUTS[family];
  return (
    <>
      <AnalyticsPageView
        event="seo_page_viewed"
        pathname={config.canonicalPath}
        source="seo"
      />
      <PublicHeaderServer />
      <main
        className="min-h-screen bg-background text-foreground"
        data-seo-family={family}
      >
        <JsonLdScript data={buildSeoPageJsonLd(config)} />
        <SeoBreadcrumbs config={config} />
        <Layout config={config} />
        {config.editorial ? (
          <section className="border-t border-border">
            <div className="mx-auto w-full max-w-7xl px-6 py-8 lg:px-10">
              <EditorialAttribution
                author={EDITORIAL_AUTHOR}
                lastReviewed={config.editorial.lastReviewed}
              />
            </div>
          </section>
        ) : null}
        <SeoFaqSection config={config} />
        <SeoRelatedLinks config={config} />
      </main>
    </>
  );
}

export {
  buildSeoPageMetadata,
  SEO_CLUSTER_ROUTES,
  SEO_PAGES,
} from './seo-page-content';
export type { SeoPageKey } from './seo-page-content';
