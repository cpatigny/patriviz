/** @fileoverview Consolidation-first SEO composition with explicit multi-account reconciliation. */
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';
import type { SeoPageConfig } from './seo-page-content';
import { SeoActions, SeoSectionBody } from './seo-shared-sections';

const ACCOUNTS = [
  ['PEA', '79 850 €'],
  ['Assurance-vie', '128 450 €'],
  ['CTO', '50 300 €'],
] as const;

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
          <SeoActions config={config} />
        </div>
        <div className="mt-10 grid gap-8 border-y border-border py-8 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="text-sm text-muted-foreground">
              Exemple fictif · trois comptes valorisés au 31 août 2026
            </p>
            <h2 className="mt-4 text-xl font-semibold">
              Des comptes séparés, une valeur consolidée
            </h2>
            <p className="mt-5 font-mono text-4xl font-semibold tabular-nums sm:text-5xl">
              258 600 €
            </p>
            <p className="mt-3 max-w-prose leading-7 text-muted-foreground">
              Somme des valeurs renseignées, avant fiscalité estimée. Ce total
              ne mesure ni un gain ni un rendement.
            </p>
          </div>
          <dl className="divide-y divide-border">
            {ACCOUNTS.map(([name, value]) => (
              <div
                className="flex items-baseline justify-between gap-4 py-5"
                key={name}
              >
                <dt className="font-medium">{name}</dt>
                <dd className="whitespace-nowrap font-mono text-xl tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <ul className="mt-6 grid gap-4 text-sm leading-6 text-muted-foreground sm:grid-cols-3">
          {config.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <section className="mx-auto max-w-7xl px-6 pb-14 lg:px-10">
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
            isWealthTracking ? 'lg:grid-cols-3' : 'lg:grid-cols-2',
          )}
        >
          {config.primarySections.map((section) => (
            <article
              key={section.title}
              className="border-t border-border pt-6"
            >
              <h3 className="text-xl font-semibold">{section.title}</h3>
              <SeoSectionBody section={section} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
