/** @fileoverview Shared server-rendered SEO chrome and tracked action contracts. */
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  AnalyticsActionLink,
  AnalyticsTrackedActionLink,
} from '@/components/analytics/analytics-action';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { EditorialSources } from '@/components/seo/editorial-sources';
import { EditorialAttribution } from '@/components/seo/editorial-attribution';
import {
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { SeoPageConfig } from './seo-page-content';
import {
  FREE_START_NOTICE,
  IMPORT_CSV_PLAN_NOTICE,
} from '@/lib/billing/billing-acquisition-copy';

/** Places optional publication metadata in the page introduction it describes. */
export function SeoEditorialAttribution({ config }: { config: SeoPageConfig }) {
  if (!config.editorial) return null;

  return <EditorialAttribution lastReviewed={config.editorial.lastReviewed} />;
}

/** Preserves contextual CTA destinations and analytics for every composition. */
export function SeoActions({
  config,
  accent = config.layout === 'comparison',
}: {
  config: SeoPageConfig;
  accent?: boolean;
}) {
  const primary = getPrimaryAction(config.canonicalPath);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      {[primary, config.secondaryAction].map((action, index) => (
        <AnalyticsTrackedActionLink
          key={`${action.href}-${index}`}
          action={getPublicActionForHref(action.href)}
          calculatorType={getCalculatorAnalyticsType(action.href)}
          destinationPathname={action.href}
          href={action.href}
          pathname={config.canonicalPath}
          source={ANALYTICS_SOURCES.seo}
          variant={
            accent
              ? index === 0
                ? 'accent'
                : 'accentOutline'
              : index === 0
                ? 'primary'
                : 'surface'
          }
          className={accent ? 'px-5 py-4 text-base sm:px-6' : undefined}
        >
          {action.label}
        </AnalyticsTrackedActionLink>
      ))}
    </div>
  );
}

/** Keeps manual-first eligibility next to acquisition actions. */
export function SeoStartNotice() {
  return (
    <p className="mt-4 max-w-prose text-sm leading-6 text-muted-foreground">
      {FREE_START_NOTICE} Saisie manuelle incluse. {IMPORT_CSV_PLAN_NOTICE}
    </p>
  );
}

/** Provides a contextual next step after reading a public guide. */
export function SeoStartSection({ config }: { config: SeoPageConfig }) {
  return (
    <section
      aria-labelledby="seo-start-title"
      className="border-b border-border bg-app-accent-muted/50"
    >
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="seo-start-title"
          className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Commencez avec un compte, complétez à votre rythme.
        </h2>
        <SeoStartNotice />
        <div className="mt-6">
          <SeoActions config={config} accent />
        </div>
      </div>
    </section>
  );
}

/** Renders editorial detail without imposing a card or page layout. */
export function SeoSectionBody({
  section,
}: {
  section: SeoPageConfig['primarySections'][number];
}) {
  const List = section.ordered ? 'ol' : 'ul';
  return (
    <>
      <p className="mt-3 max-w-prose leading-7 text-muted-foreground">
        {section.body}
      </p>
      {section.items ? (
        <List
          className={`mt-4 space-y-2 pl-5 leading-7 text-muted-foreground ${section.ordered ? 'list-decimal' : 'list-disc'}`}
        >
          {section.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </List>
      ) : null}
      {section.sources && section.sources.length > 0 ? (
        <EditorialSources
          sectionTitle={section.title}
          sources={section.sources}
        />
      ) : null}
    </>
  );
}

/** Renders the visible breadcrumb trail without turning category labels into dead links. */
export function SeoBreadcrumbs({ config }: { config: SeoPageConfig }) {
  const category = getBreadcrumbFooterCategory(config.canonicalPath);

  return (
    <Breadcrumb
      aria-label="Fil d’Ariane"
      className="border-b border-border bg-background/80"
    >
      <BreadcrumbList className="mx-auto w-full max-w-7xl gap-2 px-6 py-3 text-base leading-6 text-muted-foreground lg:px-10">
        <BreadcrumbItem>
          <BreadcrumbLink
            render={<Link href={APP_ROUTES.home} />}
            className="hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Accueil
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="text-muted-foreground">
          /
        </BreadcrumbSeparator>
        <BreadcrumbItem>
          <span className="text-muted-foreground">{category.label}</span>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="text-muted-foreground">
          /
        </BreadcrumbSeparator>
        <BreadcrumbItem>
          <BreadcrumbPage className="text-foreground">
            {config.title.split(':')[0]?.trim()}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/** Renders the same questions and answers consumed by the FAQ structured data. */
export function SeoFaqSection({ config }: { config: SeoPageConfig }) {
  if (config.faq.length === 0) {
    return null;
  }

  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {config.faqIntro.title}
          </h2>
        </div>
        <div className="grid gap-4">
          {config.faq.map(({ answer, question }) => (
            <Card key={question} className="px-6 py-6">
              {config.layout === 'comparison' ? (
                <h3 className="text-xl font-semibold tracking-tight">
                  {question}
                </h3>
              ) : (
                <CardTitle size="lg">{question}</CardTitle>
              )}
              <CardDescription className="mt-3" size="lg">
                {answer}
              </CardDescription>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Renders the configured editorial links with their existing analytics metadata. */
export function SeoRelatedLinks({ config }: { config: SeoPageConfig }) {
  return (
    <section>
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {config.relatedIntro.title}
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            {config.relatedIntro.body}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {config.relatedLinks.map((link) => (
            <AnalyticsActionLink
              action={getPublicActionForHref(link.href)}
              calculatorType={getCalculatorAnalyticsType(link.href)}
              destinationPathname={link.href}
              key={link.href}
              href={link.href}
              pathname={config.canonicalPath}
              source={ANALYTICS_SOURCES.seo}
              className="group rounded-[1rem] border border-border bg-card px-5 py-5 transition-colors hover:border-app-border-hover hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="text-base font-semibold text-foreground">
                {link.label}
              </span>
              <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                {link.description}
              </span>
              <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors group-hover:text-foreground">
                Lire {link.label}
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                />
              </span>
            </AnalyticsActionLink>
          ))}
        </div>
      </div>
    </section>
  );
}

function getBreadcrumbFooterCategory(path: string) {
  if (
    path === APP_ROUTES.wealthDashboard ||
    path === APP_ROUTES.stockPortfolioTracking ||
    path === APP_ROUTES.peaTracking ||
    path === APP_ROUTES.assuranceVieTracking ||
    path === APP_ROUTES.ctoTracking ||
    path === APP_ROUTES.portfolioCsvImport ||
    path === APP_ROUTES.capitalGainsTracking
  ) {
    return {
      label: 'Comptes',
    };
  }

  return {
    label: 'Guides',
  };
}

/**
 * Keeps the contextual destination and label of each public search intent.
 * @param path Canonical SEO pathname.
 * @returns The existing primary action, with the generic signup as default.
 */
export function getPrimaryAction(path: string) {
  if (path === APP_ROUTES.wealthDashboard) {
    return {
      href: APP_ROUTES.demo,
      label: 'Explorer le tableau de bord',
    };
  }

  if (path === APP_ROUTES.portfolioCsvImport) {
    return {
      href: APP_ROUTES.demo,
      label: 'Voir le tableau de bord démo',
    };
  }

  if (path === APP_ROUTES.peaTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Commencer le suivi de mon PEA',
    };
  }

  if (path === APP_ROUTES.stockPortfolioTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Commencer mon suivi de portefeuille',
    };
  }

  if (path === APP_ROUTES.ctoTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Commencer le suivi de mon CTO',
    };
  }

  if (path === APP_ROUTES.assuranceVieTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Ajouter une assurance-vie',
    };
  }

  if (path === APP_ROUTES.excelAlternativeWealthTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Essayer une alternative à Excel',
    };
  }

  if (path === APP_ROUTES.noBankConnectionWealthTracking) {
    return {
      href: APP_ROUTES.login,
      label: 'Commencer sans connecter mes comptes',
    };
  }

  return {
    href: APP_ROUTES.login,
    label: 'Créer mon suivi gratuitement',
  };
}

/**
 * Classifies a public link without changing the collected event categories.
 * @param href Public link destination.
 * @returns The existing signup, calculator-selection or CTA action.
 */
export function getPublicActionForHref(href: string) {
  if (href === APP_ROUTES.login) {
    return ANALYTICS_PUBLIC_ACTIONS.signupClicked;
  }

  if (getCalculatorAnalyticsType(href)) {
    return ANALYTICS_PUBLIC_ACTIONS.calculatorSelected;
  }

  return ANALYTICS_PUBLIC_ACTIONS.ctaClicked;
}

/**
 * Associates a calculator route with its existing analytics identifier.
 * @param href Public link destination.
 * @returns The calculator type, or undefined for other destinations.
 */
export function getCalculatorAnalyticsType(href: string) {
  if (href === APP_ROUTES.modifiedDietzCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.modifiedDietz;
  }

  if (href === APP_ROUTES.xirrPortfolioCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.tri;
  }

  if (href === APP_ROUTES.twrCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.twr;
  }

  if (href === APP_ROUTES.performancePortfolioCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.portfolioPerformance;
  }

  return undefined;
}
