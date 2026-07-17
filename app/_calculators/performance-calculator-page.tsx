/**
 * @fileoverview Public performance calculator page rendering and metadata.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { PublicHeroBadge } from '@/components/app/public-hero-badge';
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
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ANALYTICS_SOURCES } from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

import { PerformanceCalculatorClient } from './performance-calculator-client';

const SITE_URL = 'https://patriviz.com';

export type CalculatorPageKey = 'global' | 'modifiedDietz' | 'tri' | 'twr';

type CalculatorPageConfig = {
  calculatorMode: 'global' | 'modified-dietz' | 'tri' | 'twr';
  canonicalPath: string;
  description: string;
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
  title: string;
};

export const CALCULATOR_PAGES = {
  global: {
    calculatorMode: 'global',
    canonicalPath: APP_ROUTES.performancePortfolioCalculator,
    description:
      'Calculez la performance d’un portefeuille avec apports et retraits, puis comprenez quand utiliser Modified Dietz, TRI/XIRR ou TWR.',
    example: {
      body: 'Un portefeuille vaut 10 000 € au 1er janvier, reçoit 1 000 € en avril, subit un retrait de 500 € en septembre et vaut 12 350 € au 31 décembre. Le calculateur sépare performance de période et rendement personnel annualisé.',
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
    title: 'Calculateur performance portefeuille : apports, retraits et TRI',
  },
  modifiedDietz: {
    calculatorMode: 'modified-dietz',
    canonicalPath: APP_ROUTES.modifiedDietzCalculator,
    description:
      'Calculez une performance sur la période avec Modified Dietz lorsque votre portefeuille a reçu des apports ou subi des retraits.',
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
    title:
      'Calculateur Modified Dietz : formule et performance de portefeuille',
  },
  tri: {
    calculatorMode: 'tri',
    canonicalPath: APP_ROUTES.xirrPortfolioCalculator,
    description:
      'Calculez un TRI/XIRR à partir de flux datés : investissements, retraits, revenus et valeur finale du portefeuille.',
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
    title: 'Calculateur TRI portefeuille : XIRR et flux datés',
  },
  twr: {
    calculatorMode: 'twr',
    canonicalPath: APP_ROUTES.twrCalculator,
    description:
      'Calculez un TWR à partir de valorisations autour des apports et retraits, pour isoler la performance du portefeuille.',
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
    title: 'Calculateur TWR : performance hors versements et retraits',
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
  return {
    title: config.title,
    description: config.description,
    alternates: {
      canonical: config.canonicalPath,
    },
    openGraph: {
      title: `${config.title} | Patriviz`,
      description: config.description,
      locale: 'fr_FR',
      siteName: 'Patriviz',
      type: 'website',
      url: config.canonicalPath,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${config.title} | Patriviz`,
      description: config.description,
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
        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(18rem,0.42fr)] lg:px-10 lg:py-16">
            <div>
              <PublicHeroBadge>Outil gratuit</PublicHeroBadge>
              <h1 className="mt-6 max-w-4xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                {config.h1}
              </h1>
              <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">
                {config.intro}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <ActionLink href="#calculateur" variant="primary">
                  {config.primaryCta}
                </ActionLink>
                <ActionLink href={APP_ROUTES.demo} variant="surface">
                  {config.secondaryCta}
                </ActionLink>
              </div>
            </div>
            <Card className="h-fit px-6 py-6">
              <CardLabel>Exemple</CardLabel>
              <CardTitle className="mt-3" size="lg">
                {config.example.title}
              </CardTitle>
              <CardDescription className="mt-3">
                {config.example.body}
              </CardDescription>
            </Card>
          </div>
        </section>

        <section id="calculateur" className="border-b border-border">
          <div className="mx-auto w-full max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
            <PerformanceCalculatorClient mode={config.calculatorMode} />
          </div>
        </section>

        <CalculatorEducationSection pageKey={pageKey} />

        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
            <div>
              <CardLabel>Questions fréquentes</CardLabel>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                Comprendre le résultat
              </h2>
            </div>
            <div className="grid gap-4">
              {config.faq.map(({ answer, question }) => (
                <Card key={question} className="px-6 py-6">
                  <CardTitle size="lg">{question}</CardTitle>
                  <CardDescription className="mt-3">{answer}</CardDescription>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section>
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
            <div>
              <CardLabel>À lire ensuite</CardLabel>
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
      </main>
    </>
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

function CalculatorEducationSection({
  pageKey,
}: {
  pageKey: CalculatorPageKey;
}) {
  if (pageKey === 'global') {
    return <GlobalMethodComparisonSection />;
  }

  if (pageKey === 'modifiedDietz') {
    return <ModifiedDietzEducationSection />;
  }

  if (pageKey === 'tri') {
    return <TriEducationSection />;
  }

  return <TwrEducationSection />;
}

function GlobalMethodComparisonSection() {
  const rows = [
    {
      advantage: 'Lisible avec peu de données.',
      limit: 'Reste une estimation si les mouvements sont très importants.',
      method: 'Modified Dietz',
      need: 'Mesurer la performance du portefeuille sur une période.',
      requiredData: 'Valeur initiale, valeur finale, flux datés.',
    },
    {
      advantage: 'Tient compte du moment où l’argent est investi.',
      limit: 'Peut devenir ambigu si les flux changent plusieurs fois de sens.',
      method: 'TRI/XIRR',
      need: 'Lire le rendement annualisé personnel.',
      requiredData: 'Investissements, retraits, revenus, valeur finale.',
    },
    {
      advantage:
        'Isole la performance du portefeuille des apports et retraits.',
      limit: 'Demande des valorisations autour des flux.',
      method: 'TWR',
      need: 'Neutraliser l’effet des apports et retraits.',
      requiredData: 'Valeurs avant/après flux et fins de sous-périodes.',
    },
  ];

  return (
    <section className="border-b border-border">
      <div className="mx-auto w-full max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
        <CardLabel>Orientation</CardLabel>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
          Quelle méthode utiliser ?
        </h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {rows.map((row) => (
            <Card key={row.method} className="px-5 py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle size="lg">{row.method}</CardTitle>
                <span className="rounded-full border border-app-divider-accent-soft bg-app-accent-muted px-3 py-1 text-xs font-medium text-accent">
                  Méthode
                </span>
              </div>
              <p className="mt-4 text-sm font-medium leading-6 text-foreground dark:text-white">
                {row.need}
              </p>
              <dl className="mt-5 grid gap-4 text-sm leading-6">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                    Données nécessaires
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    {row.requiredData}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                    Avantage
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    {row.advantage}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                    Limite
                  </dt>
                  <dd className="mt-1 text-muted-foreground">{row.limit}</dd>
                </div>
              </dl>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function ModifiedDietzEducationSection() {
  return (
    <StaticEducationShell
      eyebrow="Formule"
      title="Comprendre Modified Dietz"
      items={[
        'Modified Dietz estime la performance du portefeuille entre deux dates.',
        'Le calcul retire l’effet mécanique des apports et retraits du gain observé.',
        'Chaque mouvement est pondéré selon le temps passé dans la période.',
        'Un apport en début de période pèse plus qu’un apport arrivé juste avant la fin.',
        'Le résultat reste une performance sur la période, pas une annualisation automatique.',
        'Le TRI répond à une autre question : le rendement annualisé de votre argent.',
      ]}
    />
  );
}

function TriEducationSection() {
  return (
    <StaticEducationShell
      eyebrow="Annualisation"
      title="Comprendre le TRI/XIRR"
      items={[
        'Le TRI/XIRR mesure le rendement annualisé de l’argent investi.',
        'Le calcul tient compte de la date exacte de chaque investissement, retrait, revenu et valeur finale.',
        'Les investissements sont traités comme de l’argent qui sort de votre poche.',
        'Les retraits, revenus et la valeur finale sont traités comme de l’argent récupéré.',
        'Sur une période courte, le taux annualisé peut amplifier fortement le résultat observé.',
        'Avec plusieurs changements de signe, plusieurs TRI peuvent exister.',
        'Dans Excel, la logique correspond à TRI.PAIEMENTS avec des montants datés.',
      ]}
    />
  );
}

function TwrEducationSection() {
  return (
    <StaticEducationShell
      eyebrow="Chaînage"
      title="Comprendre le TWR"
      items={[
        'Le TWR mesure la performance du portefeuille en neutralisant les apports et retraits.',
        'La période est découpée à chaque mouvement d’argent externe.',
        'Chaque étape mesure une variation entre deux valorisations réellement connues.',
        'Les rendements des étapes sont ensuite chaînés pour obtenir la performance totale.',
        'Les valeurs autour des flux évitent de confondre marché, frais, arrondis et mouvement d’argent.',
        'Sans ces valorisations, il vaut mieux afficher Modified Dietz plutôt qu’un TWR approximatif.',
      ]}
    />
  );
}

function StaticEducationShell({
  eyebrow,
  items,
  title,
}: {
  eyebrow: string;
  items: readonly string[];
  title: string;
}) {
  const [leadItem, ...supportingItems] = items;

  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <CardLabel>{eyebrow}</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h2>
        </div>
        <div className="grid gap-4 lg:items-start">
          {leadItem ? (
            <div className="self-start rounded-2xl border border-app-divider-accent-soft bg-app-accent-muted/25 px-6 py-6">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">
                À retenir
              </p>
              <p className="mt-4 text-lg font-semibold leading-8 text-foreground dark:text-white">
                {leadItem}
              </p>
            </div>
          ) : null}
          <div className="grid gap-3">
            {supportingItems.map((item, index) => (
              <div
                key={item}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4"
              >
                <span className="flex size-7 items-center justify-center self-center rounded-full border border-app-divider-accent-soft bg-app-accent-muted text-xs font-semibold text-accent">
                  {index + 1}
                </span>
                <p className="self-center text-sm leading-6 text-muted-foreground">
                  {item}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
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
