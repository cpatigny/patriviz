/**
 * @fileoverview Public performance calculator page rendering and metadata.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { EditorialAttribution } from '@/components/seo/editorial-attribution';
import type { EditorialSource } from '@/components/seo/editorial-sources';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import { ActionLink } from '@/components/ui/action';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Card, CardDescription } from '@/components/ui/card';
import {
  AnalyticsActionLink,
  AnalyticsTrackedActionLink,
} from '@/components/analytics/analytics-action';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { FREE_START_NOTICE } from '@/lib/billing/billing-acquisition-copy';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  PUBLIC_PAGE_INTENTS,
  type PublicPageIntentPath,
} from '@/lib/seo/public-page-intents';

import { createHash } from 'node:crypto';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { ScenarioOwner } from './scenarios/scenario-owner';
import { PerformanceCalculatorClient } from './performance-calculator-client';
import { CalculatorEducation } from './calculator-education';

const SITE_URL = 'https://patriviz.com';
const CALCULATOR_LAST_REVIEWED = '2026-09-02';
const GIPS_HANDBOOK_SOURCE = {
  href: 'https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/',
  label: 'GIPS Standards — Handbook for Firms',
} as const satisfies EditorialSource;
const MICROSOFT_XIRR_SOURCE = {
  href: 'https://support.microsoft.com/en-us/excel/functions/xirr-function',
  label: 'Microsoft Support — Fonction XIRR',
} as const satisfies EditorialSource;

export type CalculatorPageKey = 'global' | 'modifiedDietz' | 'tri' | 'twr';

type CalculatorPageConfig = {
  calculatorMode: 'global' | 'modified-dietz' | 'tri' | 'twr';
  canonicalPath: PublicPageIntentPath;
  editorial: {
    lastReviewed: string;
    methodSources: readonly EditorialSource[];
  };
  example: {
    body: string;
    title: string;
  };
  faq: ReadonlyArray<{ answer: string; question: string }>;
  h1: string;
  intro: string;
  primaryCta: string;
  related: ReadonlyArray<{ href: string; label: string; text: string }>;
  secondaryCta: string;
};

export const CALCULATOR_PAGES = {
  global: {
    calculatorMode: 'global',
    canonicalPath: APP_ROUTES.performancePortfolioCalculator,
    editorial: {
      lastReviewed: CALCULATOR_LAST_REVIEWED,
      methodSources: [GIPS_HANDBOOK_SOURCE, MICROSOFT_XIRR_SOURCE],
    },
    example: {
      body: 'Un portefeuille vaut 10 000 € au 15 janvier 2026, reçoit 1 000 € le 1er avril, subit un retrait de 500 € le 1er septembre et vaut 12 350 € au 15 décembre 2026. Le calculateur sépare performance de période et rendement personnel annualisé.',
      title: 'Exemple avec un versement et un retrait',
    },
    faq: [
      {
        answer:
          'Commencez par la performance sur la période pour savoir comment le portefeuille a évolué entre deux dates. Regardez le TRI/XIRR si vous voulez mesurer le rendement annualisé de l’argent investi. Utilisez le TWR seulement si vous avez des valorisations autour de chaque apport ou retrait.',
        question: 'Quelle méthode choisir ?',
      },
      {
        answer:
          'Non. Le calculateur est public et fonctionne sans compte. Les montants restent dans votre navigateur.',
        question: 'Faut-il créer un compte pour calculer ?',
      },
      {
        answer:
          'Non. Ils ne répondent pas à la même question : la performance sur la période, le rendement annualisé de votre argent, ou la performance hors effet des apports et retraits.',
        question: 'Peut-on comparer directement les trois résultats ?',
      },
    ],
    h1: 'Calculateur de performance de portefeuille avec apports et retraits',
    intro:
      'Saisissez une valeur de départ, une valeur finale et vos mouvements. Le calculateur distingue la performance du portefeuille, le rendement de votre argent et le TWR si vous avez les valorisations nécessaires.',
    primaryCta: 'Commencer le calcul',
    related: [
      {
        href: APP_ROUTES.modifiedDietzCalculator,
        label: 'Calculateur Modified Dietz',
        text: 'Comprendre la pondération des apports et retraits.',
      },
      {
        href: APP_ROUTES.xirrPortfolioCalculator,
        label: 'Calculateur TRI portefeuille',
        text: 'Mesurer le rendement annualisé de votre argent.',
      },
      {
        href: APP_ROUTES.twrCalculator,
        label: 'Calculateur TWR',
        text: 'Calculer une performance hors effet des flux.',
      },
    ],
    secondaryCta: 'Découvrir le suivi de portefeuille',
  },
  modifiedDietz: {
    calculatorMode: 'modified-dietz',
    canonicalPath: APP_ROUTES.modifiedDietzCalculator,
    editorial: {
      lastReviewed: CALCULATOR_LAST_REVIEWED,
      methodSources: [GIPS_HANDBOOK_SOURCE],
    },
    example: {
      body: 'Deux portefeuilles peuvent recevoir le même versement, mais pas à la même date. Plus le versement arrive tôt, plus il pèse dans le capital exposé et plus la performance Modified Dietz change.',
      title: 'Exemple : l’effet de la date du versement',
    },
    faq: [
      {
        answer:
          'Modified Dietz estime la performance du portefeuille sur une période. Les apports et retraits sont pris en compte selon leur date, pour éviter de les confondre avec du rendement.',
        question: 'À quoi sert Modified Dietz ?',
      },
      {
        answer:
          'Non. Le résultat est une performance sur la période choisie. Il ne devient une performance annuelle que si la période couvre réellement l’année entière.',
        question: 'La performance est-elle annualisée ?',
      },
      {
        answer:
          'Le résultat devient moins fiable si les flux sont très importants, si la période est très courte ou si une valorisation manque autour d’un mouvement important.',
        question: 'Quelles sont les limites ?',
      },
    ],
    h1: 'Calculateur Modified Dietz pour mesurer la performance d’un portefeuille',
    intro:
      'Utilisez Modified Dietz pour estimer la performance d’une période lorsque vous connaissez la valeur de départ, la valeur finale et les apports ou retraits datés.',
    primaryCta: 'Calculer avec Modified Dietz',
    related: [
      {
        href: APP_ROUTES.performancePortfolioCalculator,
        label: 'Comparer les méthodes',
        text: 'Revenir au calculateur global.',
      },
      {
        href: APP_ROUTES.xirrPortfolioCalculator,
        label: 'Calculateur TRI',
        text: 'Calculer le rendement annualisé de votre argent.',
      },
      {
        href: APP_ROUTES.twrCalculator,
        label: 'Calculateur TWR',
        text: 'Utiliser des valorisations autour des flux.',
      },
    ],
    secondaryCta: 'Suivre mes performances dans Patriviz',
  },
  tri: {
    calculatorMode: 'tri',
    canonicalPath: APP_ROUTES.xirrPortfolioCalculator,
    editorial: {
      lastReviewed: CALCULATOR_LAST_REVIEWED,
      methodSources: [MICROSOFT_XIRR_SOURCE],
    },
    example: {
      body: 'Investir 4 000 € en janvier puis 1 500 € en octobre ne produit pas le même rendement personnel qu’un investissement total dès janvier. Le TRI tient compte du calendrier.',
      title: 'Exemple : le moment où l’argent est investi compte',
    },
    faq: [
      {
        answer:
          'Le TRI/XIRR mesure le rendement annualisé de votre argent, à partir des dates d’investissement et de récupération. Il ne mesure pas directement la performance intrinsèque du portefeuille.',
        question: 'Que mesure le TRI ?',
      },
      {
        answer:
          'Vous saisissez des types de flux compréhensibles. Le calculateur convertit ensuite les investissements en flux négatifs, et les retraits, revenus ou valeur finale en flux positifs.',
        question: 'Quelle convention de signe est utilisée ?',
      },
      {
        answer:
          'Oui. Si les flux alternent plusieurs fois entre argent investi et argent récupéré, plusieurs taux mathématiques peuvent exister. Dans ce cas, le calculateur n’affiche pas un TRI unique comme s’il était certain.',
        question: 'Un TRI peut-il être ambigu ?',
      },
    ],
    h1: 'Calculateur de TRI pour un portefeuille avec des flux datés',
    intro:
      'Calculez le rendement annualisé de votre argent avec la logique XIRR, proche de TRI.PAIEMENTS dans Excel.',
    primaryCta: 'Calculer mon TRI',
    related: [
      {
        href: APP_ROUTES.performancePortfolioCalculator,
        label: 'Comparer les méthodes',
        text: 'Voir quelle méthode utiliser selon vos données.',
      },
      {
        href: APP_ROUTES.modifiedDietzCalculator,
        label: 'Calculateur Modified Dietz',
        text: 'Mesurer une performance sur période.',
      },
      {
        href: APP_ROUTES.twrCalculator,
        label: 'Calculateur TWR',
        text: 'Isoler les investissements des apports.',
      },
    ],
    secondaryCta: 'Découvrir le suivi de portefeuille',
  },
  twr: {
    calculatorMode: 'twr',
    canonicalPath: APP_ROUTES.twrCalculator,
    editorial: {
      lastReviewed: CALCULATOR_LAST_REVIEWED,
      methodSources: [GIPS_HANDBOOK_SOURCE],
    },
    example: {
      body: 'Un portefeuille progresse avant un versement, puis évolue encore après. Le TWR chaîne les rendements de chaque étape valorisée au lieu de transformer le versement en performance.',
      title: 'Exemple : chaîner plusieurs étapes valorisées',
    },
    faq: [
      {
        answer:
          'Il faut la valeur au début, la valeur juste avant chaque apport ou retrait, le montant du mouvement, puis la valeur à la fin de l’étape suivante.',
        question: 'Quelles données faut-il pour le TWR ?',
      },
      {
        answer:
          'Ces valeurs évitent de confondre un apport ou un retrait avec une variation de marché. Sans elles, le TWR ne doit pas être présenté comme un calcul exact.',
        question: 'Pourquoi demander des valeurs autour des flux ?',
      },
      {
        answer:
          'Oui. Si vous avez seulement une valeur initiale, une valeur finale et des flux datés, Modified Dietz est plus simple et demande moins de données.',
        question: 'Modified Dietz est-il plus simple ?',
      },
    ],
    h1: 'Calculateur TWR : mesurer une performance sans l’effet des versements',
    intro:
      'Calculez un TWR lorsque vous disposez des valorisations nécessaires autour des apports et retraits. Les valeurs manquantes ne sont pas inventées.',
    primaryCta: 'Calculer un TWR',
    related: [
      {
        href: APP_ROUTES.performancePortfolioCalculator,
        label: 'Comparer les méthodes',
        text: 'Revenir à l’orientation globale.',
      },
      {
        href: APP_ROUTES.modifiedDietzCalculator,
        label: 'Calculateur Modified Dietz',
        text: 'Utiliser une estimation moins exigeante.',
      },
      {
        href: APP_ROUTES.xirrPortfolioCalculator,
        label: 'Calculateur TRI',
        text: 'Mesurer le rendement personnel annualisé.',
      },
    ],
    secondaryCta: 'Suivre mes performances dans Patriviz',
  },
} as const satisfies Record<CalculatorPageKey, CalculatorPageConfig>;

/**
 * Builds metadata for a public calculator page.
 *
 * @param config Calculator page configuration.
 * @returns Static Next.js metadata.
 */
export function buildCalculatorPageMetadata(
  config: CalculatorPageConfig,
): Metadata {
  const intent = PUBLIC_PAGE_INTENTS[config.canonicalPath];

  return {
    title: intent.title,
    description: intent.description,
    alternates: {
      canonical: config.canonicalPath,
    },
    openGraph: {
      title: `${intent.title} | Patriviz`,
      description: intent.description,
      locale: 'fr_FR',
      siteName: 'Patriviz',
      type: 'website',
      url: config.canonicalPath,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${intent.title} | Patriviz`,
      description: intent.description,
    },
  };
}

/**
 * Renders a public calculator page.
 *
 * @param props Calculator page key.
 * @returns Static editorial content and interactive calculator.
 */
export async function PerformanceCalculatorPage({
  pageKey,
}: {
  pageKey: CalculatorPageKey;
}) {
  const config = CALCULATOR_PAGES[pageKey];
  const { id } = await getAuthenticatedAppUser();
  const owner = createHash('sha256')
    .update('calculator:' + id)
    .digest('hex');
  return (
    <>
      <AnalyticsPageView
        event="public_page_viewed"
        pathname={config.canonicalPath}
        source={ANALYTICS_SOURCES.public}
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-foreground dark:text-white">
        <JsonLdScript data={buildCalculatorJsonLd(config)} />
        <CalculatorBreadcrumbs config={config} />
        <section>
          <div className="mx-auto w-full max-w-7xl px-6 pt-8 pb-6 lg:px-10">
            <h1 className="max-w-5xl text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
              {config.h1}
            </h1>
            <p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground">
              Un calcul ponctuel, sans compte. Vos montants restent dans votre
              navigateur.
            </p>
            <EditorialAttribution
              lastReviewed={config.editorial.lastReviewed}
            />
            {pageKey !== 'global' ? (
              <nav
                aria-label="Repères du calculateur"
                className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm"
              >
                {[
                  ['#calculateur', 'Faire le calcul'],
                  ['#methode', 'Comprendre la méthode'],
                  ['#exemple', 'Lire l’exemple'],
                  ['#calculator-faq-title', 'Interpréter le résultat'],
                ].map(([href, label]) => (
                  <a
                    key={href}
                    href={href}
                    className="rounded py-2 font-medium text-accent underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {label}
                  </a>
                ))}
              </nav>
            ) : null}
          </div>
        </section>

        <section
          id="calculateur"
          className="scroll-mt-24 border-b border-border"
        >
          <div className="mx-auto w-full max-w-7xl px-6 pb-10 lg:px-10">
            <ScenarioOwner key={owner} value={owner}>
              <PerformanceCalculatorClient mode={config.calculatorMode} />
            </ScenarioOwner>
            <p
              className="mt-4 max-w-4xl text-xs leading-5 text-muted-foreground"
              role="note"
            >
              Les résultats sont des calculs fournis à titre informatif, fondés
              sur les données que vous saisissez ; ils ne constituent pas un
              conseil financier individualisé.
            </p>
          </div>
        </section>

        {pageKey === 'global' ? (
          <CalculatorFollowUp config={config} prominent />
        ) : null}

        <CalculatorEducation
          pageKey={pageKey}
          sources={config.editorial.methodSources}
        />

        <section
          id="exemple"
          className={`scroll-mt-24 border-b border-border ${pageKey !== 'global' ? 'bg-app-accent-muted/50' : ''}`}
        >
          <div className="mx-auto w-full max-w-7xl px-6 py-10 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-tight">
              {config.example.title}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
              Exemple fictif. {config.example.body}
            </p>
            <div className="mt-6">
              <ActionLink
                href={APP_ROUTES.demo}
                variant={pageKey === 'global' ? 'surface' : 'accentOutline'}
              >
                {config.secondaryCta}
              </ActionLink>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="calculator-faq-title"
          className="border-b border-border"
        >
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
            <div>
              <h2
                id="calculator-faq-title"
                className="scroll-mt-24 text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                Comprendre le résultat
              </h2>
            </div>
            <div className="grid gap-4">
              {config.faq.map(({ answer, question }) => (
                <Card key={question} className="px-6 py-6">
                  <h3 className="text-lg font-semibold">{question}</h3>
                  <CardDescription className="mt-3">{answer}</CardDescription>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section>
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
            <div>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                Choisir la bonne méthode
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {config.related.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group rounded-[1rem] border border-border bg-card px-5 py-5 transition hover:border-app-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  <span className="font-semibold">{link.label}</span>
                  <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                    {link.text}
                  </span>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-medium">
                    {getRelatedCtaLabel(link.href)}
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
        {pageKey !== 'global' ? <CalculatorFollowUp config={config} /> : null}
      </main>
    </>
  );
}

/** Offers optional ongoing tracking after a completed public calculation. */
function CalculatorFollowUp({
  config,
  prominent = false,
}: {
  config: CalculatorPageConfig;
  prominent?: boolean;
}) {
  return (
    <section
      className={
        prominent
          ? 'border-b border-border bg-app-accent-muted/50'
          : 'border-t border-border'
      }
    >
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-6 px-6 py-10 lg:px-10">
        <div className="max-w-prose">
          <h2 className="text-xl font-semibold">
            Suivre ces informations dans le temps
          </h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            Ajoutez vos comptes et leurs données dans Patriviz. Ce calcul
            ponctuel n’est pas enregistré automatiquement dans votre suivi.
          </p>
          {prominent ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {FREE_START_NOTICE}
            </p>
          ) : null}
        </div>
        {prominent ? (
          <AnalyticsTrackedActionLink
            href={APP_ROUTES.login}
            action={ANALYTICS_PUBLIC_ACTIONS.signupClicked}
            destinationPathname={APP_ROUTES.login}
            pathname={config.canonicalPath}
            source={ANALYTICS_SOURCES.public}
            variant="accent"
          >
            Commencer mon suivi dans Patriviz
          </AnalyticsTrackedActionLink>
        ) : (
          <AnalyticsActionLink
            href={APP_ROUTES.login}
            action={ANALYTICS_PUBLIC_ACTIONS.signupClicked}
            destinationPathname={APP_ROUTES.login}
            pathname={config.canonicalPath}
            source={ANALYTICS_SOURCES.public}
            className="rounded-lg py-3 font-semibold underline underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Commencer mon suivi dans Patriviz
          </AnalyticsActionLink>
        )}
      </div>
    </section>
  );
}

function CalculatorBreadcrumbs({ config }: { config: CalculatorPageConfig }) {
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
          <BreadcrumbLink
            render={<Link href={APP_ROUTES.tools} />}
            className="hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Outils
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="hidden lg:inline-flex">
          /
        </BreadcrumbSeparator>
        <BreadcrumbItem className="hidden lg:inline-flex">
          <BreadcrumbPage className="text-foreground dark:text-white">
            {config.h1}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function getRelatedCtaLabel(href: string) {
  if (href === APP_ROUTES.modifiedDietzCalculator) {
    return 'Calculer avec Modified Dietz';
  }

  if (href === APP_ROUTES.xirrPortfolioCalculator) {
    return 'Calculer mon TRI';
  }

  if (href === APP_ROUTES.twrCalculator) {
    return 'Calculer un TWR';
  }

  return 'Commencer le calcul';
}

function buildCalculatorJsonLd(config: CalculatorPageConfig) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            item: SITE_URL,
            name: 'Accueil',
            position: 1,
          },
          {
            '@type': 'ListItem',
            item: `${SITE_URL}${APP_ROUTES.tools}`,
            name: 'Outils',
            position: 2,
          },
          {
            '@type': 'ListItem',
            item: `${SITE_URL}${config.canonicalPath}`,
            name: config.h1,
            position: 3,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: config.faq.map(({ answer, question }) => ({
          '@type': 'Question',
          acceptedAnswer: {
            '@type': 'Answer',
            text: answer,
          },
          name: question,
        })),
      },
    ],
  };
}
