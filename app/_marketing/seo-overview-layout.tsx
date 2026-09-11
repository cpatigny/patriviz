/** @fileoverview Consolidation-first SEO composition with explicit multi-account reconciliation. */
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';
import type { SeoPageConfig } from './seo-page-content';
import {
  SeoActions,
  SeoSectionBody,
  SeoStartNotice,
} from './seo-shared-sections';
import { SeoWealthPreview } from './seo-wealth-preview';
import { SeoDashboardPreview } from './seo-dashboard-preview';

/**
 * Shows the whole before explaining the indicators, using only illustrative data.
 * @param props Preserved editorial configuration for a consolidated overview.
 * @returns A reconciliation-first server-rendered composition.
 */
export function SeoOverviewLayout({ config }: { config: SeoPageConfig }) {
  const isWealthTracking = config.canonicalPath === APP_ROUTES.wealthTracking;

  return (
    <div data-seo-layout={config.layout}>
      <section className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-12">
        <h1 className="max-w-5xl text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
          {config.hero.title}
        </h1>
        <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">
          {config.hero.subtitle}
        </p>
        <div className="mt-6">
          <SeoActions config={config} accent />
          <SeoStartNotice />
        </div>
        <ul className="mt-6 grid gap-4 text-sm leading-6 text-muted-foreground sm:grid-cols-3">
          {config.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      {isWealthTracking ? <SeoWealthPreview /> : <SeoDashboardPreview />}
      <section className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-semibold sm:text-3xl">
            {config.sectionIntro.title}
          </h2>
          <p className="mt-4 leading-7 text-muted-foreground">
            {config.sectionIntro.body}
          </p>
        </div>
        <div
          className={cn(
            'mt-8 grid gap-x-10 gap-y-8',
            isWealthTracking ? '' : 'lg:grid-cols-2',
          )}
        >
          {config.primarySections.map((section) => (
            <article
              key={section.title}
              className={cn(
                'border-t border-border pt-6',
                isWealthTracking &&
                  'grid gap-4 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1fr)] lg:gap-12',
              )}
            >
              <h3 className="text-xl font-semibold">{section.title}</h3>
              <div>
                <SeoSectionBody section={section} />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
