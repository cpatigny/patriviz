import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { PublicHeroBadge } from '@/components/app/public-hero-badge';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

const TOOLS_DESCRIPTION =
  'Outils publics Patriviz pour choisir et calculer un rendement de portefeuille avec Modified Dietz, TRI/XIRR et TWR selon les données disponibles.';

type ToolCard = {
  badge: string;
  cta: string;
  data: readonly string[];
  href: string;
  level: string;
  question: string;
  summary: string;
  title: string;
};

const featuredTool: ToolCard = {
  badge: 'Recommandé',
  cta: 'Commencer le calcul',
  data: ['valeur initiale', 'valeur finale', 'versements et retraits datés'],
  href: APP_ROUTES.performancePortfolioCalculator,
  level: 'Simple · Environ 2 minutes',
  question:
    'Vous disposez d’une valeur initiale, d’une valeur finale et de quelques versements ou retraits ?',
  summary:
    'Comparez la performance sur la période et le rendement personnel annualisé dans une même interface.',
  title: 'Calculateur de performance de portefeuille',
};

const specializedTools: readonly ToolCard[] = [
  {
    badge: 'Performance de période',
    cta: 'Calculer avec Modified Dietz',
    data: [
      'dates',
      'valeur initiale',
      'valeur finale',
      'versements et retraits',
    ],
    href: APP_ROUTES.modifiedDietzCalculator,
    level: 'Intermédiaire',
    question:
      'Vous voulez mesurer la performance d’une période en tenant compte de la date des versements et retraits ?',
    summary:
      'Modified Dietz pondère les flux pour estimer la performance de la période.',
    title: 'Calculateur Modified Dietz',
  },
  {
    badge: 'Rendement personnel',
    cta: 'Calculer mon TRI',
    data: ['investissements datés', 'retraits et revenus', 'valeur finale'],
    href: APP_ROUTES.xirrPortfolioCalculator,
    level: 'Intermédiaire · Flux datés',
    question:
      'Vous voulez connaître le rendement annualisé réellement obtenu par votre argent ?',
    summary:
      'Le TRI/XIRR mesure le rendement personnel annualisé à partir des flux datés.',
    title: 'Calculateur TRI portefeuille',
  },
  {
    badge: 'Performance hors flux',
    cta: 'Calculer un TWR',
    data: [
      'valorisations intermédiaires',
      'versements et retraits',
      'ordre chronologique',
    ],
    href: APP_ROUTES.twrCalculator,
    level: 'Avancé · Plus de données',
    question:
      'Vous disposez de valorisations autour de chaque versement ou retrait ?',
    summary:
      'Le TWR chaîne les rendements valorisés pour isoler la performance hors effet des flux.',
    title: 'Calculateur TWR',
  },
] as const;

const orientationChoices = [
  {
    body: 'Utilisez Modified Dietz pour mesurer une performance sur une période.',
    cta: 'Calculer avec Modified Dietz',
    href: APP_ROUTES.modifiedDietzCalculator,
    title: 'Valeur de départ, valeur finale et flux datés',
  },
  {
    body: 'Utilisez le TRI/XIRR pour mesurer le rendement personnel annualisé de votre argent.',
    cta: 'Calculer mon TRI',
    href: APP_ROUTES.xirrPortfolioCalculator,
    title: 'Investissements et montants récupérés à des dates précises',
  },
  {
    body: 'Utilisez le TWR pour mesurer la performance des investissements hors effet des flux.',
    cta: 'Calculer un TWR',
    href: APP_ROUTES.twrCalculator,
    title: 'Valorisation du portefeuille autour de chaque versement ou retrait',
  },
] as const;

const methodComparisonRows = [
  {
    data: 'Valeurs début/fin et flux datés',
    level: 'Intermédiaire',
    method: 'Modified Dietz',
    question: 'Comment mon portefeuille a-t-il performé sur cette période ?',
  },
  {
    data: 'Flux vus par l’investisseur',
    level: 'Intermédiaire',
    method: 'TRI/XIRR',
    question: 'Quel rendement annualisé mon argent a-t-il obtenu ?',
  },
  {
    data: 'Valorisation autour de chaque flux',
    level: 'Avancé',
    method: 'TWR',
    question:
      'Comment les investissements ont-ils performé hors effet des flux ?',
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
        <ToolsSection />
        <MethodComparisonSection />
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
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(18rem,0.45fr)] lg:px-10 lg:py-16">
        <div>
          <PublicHeroBadge>Outils gratuits</PublicHeroBadge>
          <h1 className="mt-6 max-w-4xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Calculateurs de performance de portefeuille
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">
            Choisissez le bon calculateur de rendement portefeuille selon vos
            données : Modified Dietz pour une performance de période, TRI/XIRR
            pour un rendement personnel annualisé, ou TWR lorsque les
            valorisations nécessaires existent.
          </p>
        </div>
        <Card className="h-fit px-6 py-6">
          <CardLabel>Orientation</CardLabel>
          <CardTitle className="mt-3" size="lg">
            Vous ne savez pas quelle méthode choisir ?
          </CardTitle>
          <ul className="mt-5 grid gap-3 text-base leading-7 text-muted-foreground">
            <li>Performance de période → Modified Dietz</li>
            <li>Rendement de votre argent → TRI/XIRR</li>
            <li>Performance hors versements → TWR</li>
          </ul>
          <Link
            href="#comparatif"
            className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold text-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Comparer les méthodes
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </Card>
      </div>
    </section>
  );
}

function OrientationSection() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-10 lg:px-10 lg:py-12">
        <div className="max-w-3xl">
          <CardLabel>Orientation rapide</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            De quelles données disposez-vous ?
          </h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            Vous hésitez encore ?{' '}
            <Link
              href={APP_ROUTES.performancePortfolioCalculator}
              className="font-semibold text-foreground underline underline-offset-4 transition-colors hover:text-accent"
            >
              Utilisez le calculateur global.
            </Link>
          </p>
        </div>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {orientationChoices.map((choice) => (
            <AnalyticsActionLink
              action={ANALYTICS_PUBLIC_ACTIONS.calculatorSelected}
              calculatorType={getCalculatorAnalyticsType(choice.href)}
              destinationPathname={choice.href}
              key={choice.href}
              href={choice.href}
              pathname={APP_ROUTES.tools}
              source={ANALYTICS_SOURCES.public}
              className="group flex h-full flex-col rounded-[1rem] border border-border bg-card px-5 py-5 transition-colors hover:border-accent/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <h3 className="text-base font-semibold leading-6">
                {choice.title}
              </h3>
              <p className="mt-3 text-base leading-7 text-muted-foreground">
                {choice.body}
              </p>
              <div className="mt-auto pt-4">
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  {choice.cta}
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </AnalyticsActionLink>
          ))}
        </div>
      </div>
    </section>
  );
}

function ToolsSection() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <FeaturedToolCard tool={featuredTool} />
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {specializedTools.map((tool) => (
            <ToolCardLink key={tool.href} tool={tool} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedToolCard({ tool }: { tool: ToolCard }) {
  return (
    <AnalyticsActionLink
      action={ANALYTICS_PUBLIC_ACTIONS.calculatorSelected}
      calculatorType={getCalculatorAnalyticsType(tool.href)}
      destinationPathname={tool.href}
      href={tool.href}
      pathname={APP_ROUTES.tools}
      source={ANALYTICS_SOURCES.public}
      className="group block rounded-[1.25rem] border border-app-divider-accent-soft bg-app-accent-muted/30 px-6 py-6 transition-colors hover:border-accent/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 lg:px-8 lg:py-8"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(18rem,0.45fr)]">
        <div>
          <span className="inline-flex rounded-full border border-accent/20 bg-accent/10 px-3 py-1 text-sm font-medium text-accent">
            Recommandé pour commencer
          </span>
          <CardTitle className="mt-5" size="xl">
            {tool.title}
          </CardTitle>
          <p className="mt-4 max-w-2xl text-base font-medium leading-7 text-foreground dark:text-white">
            {tool.question}
          </p>
          <CardDescription className="mt-3 max-w-2xl text-base leading-7">
            Vous ne savez pas quelle méthode choisir ? Commencez ici : le
            calculateur compare les indicateurs disponibles à partir d’un
            formulaire simple.
          </CardDescription>
          <CardDescription className="mt-3 max-w-2xl text-base leading-7">
            {tool.summary}
          </CardDescription>
        </div>
        <div className="rounded-[1rem] border border-border bg-background/55 px-5 py-5">
          <ToolDetails data={tool.data} level={tool.level} />
          <span className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-sm font-semibold text-background transition-colors group-hover:bg-accent group-hover:text-background">
            {tool.cta}
            <ArrowRight
              aria-hidden="true"
              className="size-4 transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </div>
      </div>
    </AnalyticsActionLink>
  );
}

function ToolCardLink({ tool }: { tool: ToolCard }) {
  return (
    <AnalyticsActionLink
      action={ANALYTICS_PUBLIC_ACTIONS.calculatorSelected}
      calculatorType={getCalculatorAnalyticsType(tool.href)}
      destinationPathname={tool.href}
      href={tool.href}
      pathname={APP_ROUTES.tools}
      source={ANALYTICS_SOURCES.public}
      className="group flex h-full flex-col rounded-[1rem] border border-border bg-card px-6 py-6 transition-colors hover:border-accent/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
    >
      <span className="inline-flex self-start rounded-full border border-border px-3 py-1 text-sm font-medium text-muted-foreground">
        {tool.badge}
      </span>
      <CardTitle className="mt-4" size="lg">
        {tool.title}
      </CardTitle>
      <p className="mt-3 text-base font-medium leading-7 text-foreground dark:text-white">
        {tool.question}
      </p>
      <CardDescription className="mt-3 text-base leading-7">
        {tool.summary}
      </CardDescription>
      <div className="mt-5">
        <ToolDetails data={tool.data} level={tool.level} />
      </div>
      <div className="mt-auto pt-5">
        <span className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold transition-colors group-hover:border-accent/35">
          {tool.cta}
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </AnalyticsActionLink>
  );
}

function ToolDetails({
  data,
  level,
}: {
  data: readonly string[];
  level: string;
}) {
  return (
    <dl className="grid gap-4 text-sm leading-6">
      <div>
        <dt className="font-semibold text-foreground dark:text-white">
          Données nécessaires
        </dt>
        <dd className="mt-2 text-foreground/70 dark:text-zinc-300">
          <ul className="grid gap-1">
            {data.map((item) => (
              <li key={item}>- {item}</li>
            ))}
          </ul>
        </dd>
      </div>
      <div>
        <dt className="font-semibold text-foreground dark:text-white">
          Niveau
        </dt>
        <dd className="mt-1 text-foreground/70 dark:text-zinc-300">{level}</dd>
      </div>
    </dl>
  );
}

function MethodComparisonSection() {
  return (
    <section id="comparatif">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.34fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <CardLabel>Choix de méthode</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Quelle question voulez-vous résoudre ?
          </h2>
          <p className="mt-4 text-base leading-7 text-foreground/70 dark:text-zinc-300">
            Ces méthodes répondent à des questions différentes. Leurs résultats
            ne doivent pas être additionnés ni interprétés comme des mesures
            équivalentes.
          </p>
        </div>
        <div className="grid gap-3">
          <div className="hidden grid-cols-[minmax(0,1.25fr)_minmax(9rem,0.55fr)_minmax(10rem,0.75fr)_minmax(7rem,0.45fr)] rounded-t-[1rem] border border-border bg-card px-4 py-3 text-sm font-semibold lg:grid">
            <span>Votre question</span>
            <span>Méthode</span>
            <span>Données nécessaires</span>
            <span>Niveau</span>
          </div>
          {methodComparisonRows.map((row) => (
            <div
              key={row.method}
              className={cn(
                'rounded-[1rem] border border-border bg-card px-5 py-5 text-base leading-7 lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(9rem,0.55fr)_minmax(10rem,0.75fr)_minmax(7rem,0.45fr)] lg:gap-4 lg:rounded-none lg:px-4 lg:py-4',
                row.method === 'TWR' && 'lg:rounded-b-[1rem]',
              )}
            >
              <div>
                <span className="block text-sm font-semibold text-accent lg:hidden">
                  Votre question
                </span>
                <span>{row.question}</span>
              </div>
              <div className="mt-4 lg:mt-0">
                <span className="block text-sm font-semibold text-accent lg:hidden">
                  Méthode
                </span>
                <span className="font-semibold">{row.method}</span>
              </div>
              <div className="mt-4 text-foreground/70 dark:text-zinc-300 lg:mt-0">
                <span className="block text-sm font-semibold text-foreground dark:text-white lg:hidden">
                  Données nécessaires
                </span>
                <span>{row.data}</span>
              </div>
              <div className="mt-4 text-foreground/70 dark:text-zinc-300 lg:mt-0">
                <span className="block text-sm font-semibold text-foreground dark:text-white lg:hidden">
                  Niveau
                </span>
                <span>{row.level}</span>
              </div>
            </div>
          ))}
        </div>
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
