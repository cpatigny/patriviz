import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

const TOOLS_DESCRIPTION =
  'Outils publics Patriviz pour choisir et calculer un rendement de portefeuille avec Modified Dietz, TRI/XIRR et TWR selon les données disponibles.';

const methods = [
  {
    title: 'Valeur de départ, valeur finale et flux datés',
    method: 'Calculateur Modified Dietz',
    question: 'Mesurer la performance du portefeuille sur une période.',
    body: 'Chaque apport ou retrait est pondéré selon sa date dans la période.',
    limit:
      'Une estimation, pas un rendement annualisé. Les mouvements très importants peuvent la rendre moins fiable.',
    href: APP_ROUTES.modifiedDietzCalculator,
    cta: 'Calculer avec Modified Dietz',
  },
  {
    title: 'Investissements et montants récupérés à des dates précises',
    method: 'Calculateur TRI portefeuille',
    question: 'Mesurer le rendement personnel annualisé de votre argent.',
    body: 'Renseignez les investissements, retraits, revenus et la valeur finale avec leurs dates.',
    limit:
      'Sur une période courte, l’annualisation peut amplifier le résultat. Plusieurs changements de signe peuvent rendre le TRI ambigu.',
    href: APP_ROUTES.xirrPortfolioCalculator,
    cta: 'Calculer mon TRI',
  },
  {
    title: 'Valorisation du portefeuille autour de chaque versement ou retrait',
    method: 'Calculateur TWR',
    question: 'Isoler la performance du portefeuille des apports et retraits.',
    body: 'Renseignez la valeur initiale, les valeurs avant les mouvements, les flux et les valeurs de fin d’étape, dans l’ordre chronologique.',
    limit:
      'Sans ces valorisations, le TWR ne peut pas être présenté comme exact. Modified Dietz demande moins de données.',
    href: APP_ROUTES.twrCalculator,
    cta: 'Calculer un TWR',
  },
] as const;

export const metadata: Metadata = {
  title: 'Outils Patriviz : calculateurs de performance portefeuille',
  description: TOOLS_DESCRIPTION,
  alternates: {
    canonical: APP_ROUTES.tools,
  },
  openGraph: {
    title: 'Outils Patriviz : calculateurs de performance portefeuille',
    description: TOOLS_DESCRIPTION,
    locale: 'fr_FR',
    siteName: 'Patriviz',
    type: 'website',
    url: APP_ROUTES.tools,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Outils Patriviz : calculateurs de performance portefeuille',
    description: TOOLS_DESCRIPTION,
  },
};

const toolsJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          item: 'https://patriviz.com',
          name: 'Accueil',
          position: 1,
        },
        {
          '@type': 'ListItem',
          item: `https://patriviz.com${APP_ROUTES.tools}`,
          name: 'Outils',
          position: 2,
        },
      ],
    },
  ],
};

/**
 * Public tools hub for Patriviz calculators.
 */
export default async function ToolsPage() {
  return (
    <>
      <AnalyticsPageView
        event="public_page_viewed"
        pathname={APP_ROUTES.tools}
        source={ANALYTICS_SOURCES.public}
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-foreground dark:text-white">
        <JsonLdScript data={toolsJsonLd} />
        <ToolsBreadcrumbs />
        <HeroSection />
        <OrientationSection />
      </main>
    </>
  );
}

function ToolsBreadcrumbs() {
  return (
    <Breadcrumb
      aria-label="Fil d’Ariane"
      className="border-b border-border bg-background/80"
    >
      <BreadcrumbList className="mx-auto w-full max-w-7xl gap-2 px-6 py-3 text-base leading-6 text-muted-foreground lg:px-10">
        <BreadcrumbItem>
          <BreadcrumbLink
            render={<Link href={APP_ROUTES.home} />}
            className="hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Accueil
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator>/</BreadcrumbSeparator>
        <BreadcrumbItem>
          <BreadcrumbPage>Outils</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function HeroSection() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-10 lg:px-10 lg:py-12">
        <h1 className="max-w-4xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Calculateurs de performance de portefeuille
        </h1>
        <p className="mt-4 max-w-prose text-lg leading-8 text-muted-foreground">
          Un calcul ponctuel, sans compte. Vos montants restent dans votre
          navigateur. Choisissez une méthode à partir des données dont vous
          disposez.
        </p>
        <div className="mt-8 grid gap-6 rounded-2xl border border-border bg-card p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <h2 className="text-xl font-semibold">
              Calculateur de performance de portefeuille
            </h2>
            <p className="mt-3 max-w-prose text-base leading-7 text-muted-foreground">
              Vous hésitez ? Comparez la performance de période et le rendement
              personnel annualisé avec une valeur initiale, une valeur finale et
              vos flux datés.
            </p>
          </div>
          <AnalyticsActionLink
            action={ANALYTICS_PUBLIC_ACTIONS.calculatorSelected}
            calculatorType={ANALYTICS_CALCULATOR_TYPES.portfolioPerformance}
            destinationPathname={APP_ROUTES.performancePortfolioCalculator}
            href={APP_ROUTES.performancePortfolioCalculator}
            pathname={APP_ROUTES.tools}
            source={ANALYTICS_SOURCES.public}
            className="inline-flex items-center gap-2 rounded-lg py-3 font-semibold text-accent underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Commencer le calcul{' '}
            <ArrowRight aria-hidden="true" className="size-4" />
          </AnalyticsActionLink>
        </div>
      </div>
    </section>
  );
}

function OrientationSection() {
  return (
    <section aria-labelledby="choose-method-title">
      <div className="mx-auto w-full max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <h2
          id="choose-method-title"
          className="text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          De quelles données disposez-vous ?
        </h2>
        <p className="mt-4 max-w-prose text-base leading-7 text-muted-foreground">
          Ces méthodes répondent à des questions différentes. Leurs résultats ne
          doivent pas être additionnés ni interprétés comme des mesures
          équivalentes.
        </p>
        <ul
          aria-label="Choisir selon mes données"
          className="mt-8 divide-y divide-border border-y border-border"
        >
          {methods.map((method) => (
            <li
              key={method.href}
              className="grid gap-5 py-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] lg:gap-12"
            >
              <div>
                <h3 className="max-w-prose text-xl font-semibold leading-8">
                  {method.title}
                </h3>
                <p className="mt-3 max-w-prose text-base leading-7 text-muted-foreground">
                  {method.body}
                </p>
              </div>
              <div>
                <p className="font-semibold">{method.method}</p>
                <p className="mt-2 text-base leading-7">{method.question}</p>
                <p className="mt-3 max-w-prose text-sm leading-6 text-muted-foreground">
                  <span className="font-semibold">Limite : </span>
                  {method.limit}
                </p>
                <AnalyticsActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.calculatorSelected}
                  calculatorType={getCalculatorAnalyticsType(method.href)}
                  destinationPathname={method.href}
                  href={method.href}
                  pathname={APP_ROUTES.tools}
                  source={ANALYTICS_SOURCES.public}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg py-3 font-semibold text-accent underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  {method.cta}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </AnalyticsActionLink>
              </div>
            </li>
          ))}
        </ul>
        <Link
          href={APP_ROUTES.calculationMethod}
          className="mt-6 inline-flex rounded-lg py-3 text-sm font-semibold underline underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          Lire la méthode de calcul Patriviz
        </Link>
      </div>
    </section>
  );
}

function getCalculatorAnalyticsType(href: string) {
  if (href === APP_ROUTES.modifiedDietzCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.modifiedDietz;
  }

  if (href === APP_ROUTES.xirrPortfolioCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.tri;
  }

  if (href === APP_ROUTES.twrCalculator) {
    return ANALYTICS_CALCULATOR_TYPES.twr;
  }

  return ANALYTICS_CALCULATOR_TYPES.portfolioPerformance;
}
