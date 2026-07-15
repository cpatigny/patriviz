/**
 * @fileoverview Public performance calculator page rendering and metadata.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import { ActionLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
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
      'Calculateur de performance de portefeuille avec versements et retraits : Modified Dietz, TRI/XIRR et TWR lorsque les valorisations nécessaires existent.',
    example: {
      body: 'Un portefeuille vaut 10 000 € au 1er janvier, reçoit 1 000 € en avril, subit un retrait de 500 € en septembre et vaut 12 350 € au 31 décembre. Le calculateur sépare performance de période et rendement personnel annualisé.',
      title: 'Exemple avec un versement et un retrait',
    },
    faq: [
      {
        answer:
          'Commencez par Modified Dietz pour mesurer la performance de la période avec des apports et retraits datés. Utilisez le TRI/XIRR pour lire le rendement annualisé de votre argent. Utilisez le TWR seulement si vous avez des valorisations autour des flux.',
        question: 'Quelle méthode choisir ?',
      },
      {
        answer:
          'Non. Le calculateur reste public et affiche les résultats sans compte. Les montants ne sont pas envoyés à Patriviz.',
        question: 'Faut-il créer un compte pour calculer ?',
      },
      {
        answer:
          'Non. Ces indicateurs répondent à des questions différentes : performance de période, rendement personnel annualisé et performance hors effet des flux.',
        question: 'Peut-on comparer directement les trois résultats ?',
      },
    ],
    h1: 'Calculateur de performance de portefeuille avec versements et retraits',
    intro:
      'Calculez une performance de portefeuille sans confondre apports, retraits et rendement. La page vous aide à choisir entre Modified Dietz, TRI/XIRR et TWR.',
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
        text: 'Mesurer un rendement personnel annualisé.',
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
      'Calculateur Modified Dietz pour estimer une performance de portefeuille en pondérant les versements et retraits selon leur date.',
    example: {
      body: 'Deux portefeuilles peuvent recevoir le même versement, mais pas à la même date. Plus le versement arrive tôt, plus il pèse dans le capital exposé et plus la performance Modified Dietz change.',
      title: 'Exemple : l’effet de la date du versement',
    },
    faq: [
      {
        answer:
          'Modified Dietz estime la performance de la période en neutralisant les apports et retraits, pondérés selon le temps passé dans la période.',
        question: 'À quoi sert Modified Dietz ?',
      },
      {
        answer:
          'Non. Elle retourne une performance sur la période. Elle ne devient une performance annuelle que si la période couvre réellement l’année mesurée.',
        question: 'La performance est-elle annualisée ?',
      },
      {
        answer:
          'Elle devient fragile avec des flux très importants, une période très courte, un dénominateur nul ou des valorisations manquantes autour de mouvements importants.',
        question: 'Quelles sont les limites ?',
      },
    ],
    h1: 'Calculateur Modified Dietz pour mesurer la performance d’un portefeuille',
    intro:
      'Utilisez Modified Dietz pour estimer une performance de période quand votre portefeuille a connu des versements ou retraits datés.',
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
        text: 'Lire le rendement annualisé de votre argent.',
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
      'Calculateur de TRI portefeuille et XIRR pour flux datés : investissements, retraits, revenus et valeur finale.',
    example: {
      body: 'Investir 4 000 € en janvier puis 1 500 € en octobre ne produit pas le même rendement personnel qu’un investissement total dès janvier. Le TRI tient compte du calendrier.',
      title: 'Exemple : le moment où l’argent est investi compte',
    },
    faq: [
      {
        answer:
          'Le TRI/XIRR mesure un rendement personnel annualisé à partir de flux datés. Il ne mesure pas directement la performance intrinsèque du portefeuille.',
        question: 'Que mesure le TRI ?',
      },
      {
        answer:
          'Les investissements sont interprétés comme flux négatifs. Les retraits, revenus et valeur finale sont interprétés comme flux positifs.',
        question: 'Quelle convention de signe est utilisée ?',
      },
      {
        answer:
          'Oui. Avec plusieurs changements de signe, plusieurs taux mathématiques peuvent exister. Le calculateur affiche alors un résultat potentiellement ambigu.',
        question: 'Un TRI peut-il être ambigu ?',
      },
    ],
    h1: 'Calculateur de TRI pour un portefeuille avec des flux datés',
    intro:
      'Calculez un rendement personnel annualisé avec la logique XIRR, proche de TRI.PAIEMENTS dans Excel.',
    primaryCta: 'Calculer mon TRI',
    related: [
      {
        href: APP_ROUTES.performancePortfolioCalculator,
        label: 'Comparer les méthodes',
        text: 'Voir quand préférer Modified Dietz ou TWR.',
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
      'Calculateur TWR à partir de valorisations avant et après versements ou retraits, pour mesurer une performance hors effet des flux.',
    example: {
      body: 'Un portefeuille progresse avant un versement, puis évolue encore après. Le TWR chaîne les rendements de chaque étape valorisée au lieu de transformer le versement en performance.',
      title: 'Exemple : chaîner plusieurs étapes valorisées',
    },
    faq: [
      {
        answer:
          'Il faut une valeur de début, une valeur juste avant chaque flux, le montant du flux, puis une valeur de fin de la période suivante.',
        question: 'Quelles données faut-il pour le TWR ?',
      },
      {
        answer:
          'Elles évitent de confondre un mouvement d’argent avec une variation de marché. Sans elles, le TWR ne doit pas être présenté comme un calcul exact.',
        question: 'Pourquoi demander des valeurs autour des flux ?',
      },
      {
        answer:
          'Oui. Si vous n’avez qu’une valeur initiale, une valeur finale et des flux, Modified Dietz est une estimation moins exigeante en données.',
        question: 'Modified Dietz est-il plus simple ?',
      },
    ],
    h1: 'Calculateur TWR : mesurer une performance sans l’effet des versements',
    intro:
      'Calculez un TWR calculable avec les valorisations nécessaires, sans interpoler silencieusement les valeurs manquantes.',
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
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-foreground dark:text-white">
        <JsonLdScript data={buildCalculatorJsonLd(config)} />
        <CalculatorBreadcrumbs config={config} />
        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(18rem,0.42fr)] lg:px-10 lg:py-16">
            <div>
              <Badge variant="surface" size="pill">
                Outil gratuit
              </Badge>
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
    <nav
      aria-label="Fil d’Ariane"
      className="border-b border-border bg-background/80"
    >
      <ol className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-2 px-6 py-3 text-base leading-6 text-muted-foreground lg:px-10">
        <li>
          <Link href={APP_ROUTES.home}>Accueil</Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link href={APP_ROUTES.tools}>Outils</Link>
        </li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="text-foreground dark:text-white">
          {config.h1}
        </li>
      </ol>
    </nav>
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
      advantage: 'Simple avec peu de données.',
      limit: 'Reste une estimation si les flux sont très importants.',
      method: 'Modified Dietz',
      need: 'Mesurer la performance d’une période avec apports ou retraits.',
      requiredData: 'Valeur initiale, valeur finale, flux datés.',
    },
    {
      advantage: 'Reflète le calendrier réel de votre argent.',
      limit: 'Peut être ambigu avec plusieurs changements de signe.',
      method: 'TRI/XIRR',
      need: 'Lire le rendement annualisé personnel.',
      requiredData: 'Investissements, retraits, revenus, valeur finale.',
    },
    {
      advantage: 'Isole mieux la performance des investissements.',
      limit: 'Demande des valorisations autour des flux.',
      method: 'TWR',
      need: 'Neutraliser l’effet des versements et retraits.',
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
        <div className="mt-6 overflow-x-auto rounded-[1rem] border border-border bg-card">
          <table className="min-w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Besoin</th>
                <th className="px-4 py-3">Méthode</th>
                <th className="px-4 py-3">Données nécessaires</th>
                <th className="px-4 py-3">Avantage</th>
                <th className="px-4 py-3">Limite</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.method} className="border-t border-border">
                  <td className="px-4 py-3">{row.need}</td>
                  <td className="px-4 py-3 font-semibold">{row.method}</td>
                  <td className="px-4 py-3">{row.requiredData}</td>
                  <td className="px-4 py-3">{row.advantage}</td>
                  <td className="px-4 py-3">{row.limit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function ModifiedDietzEducationSection() {
  return (
    <StaticEducationShell
      eyebrow="Formule"
      title="Comment lire Modified Dietz"
      items={[
        'Formule : performance = gain ou perte hors flux / capital pondéré.',
        'Le gain hors flux correspond à valeur finale − valeur initiale − versements + retraits.',
        'Chaque flux reçoit un poids temporel : jours restants dans la période / durée totale.',
        'Un versement en début de période pèse plus dans le dénominateur qu’un versement tardif.',
        'La méthode reste une performance de période, pas une annualisation automatique.',
        'Elle diffère du TRI, qui mesure le rendement personnel annualisé, et du TWR, qui chaîne des sous-périodes valorisées.',
      ]}
    />
  );
}

function TriEducationSection() {
  return (
    <StaticEducationShell
      eyebrow="Annualisation"
      title="TRI classique, XIRR et flux datés"
      items={[
        'Le TRI classique suppose souvent des périodes régulières. XIRR accepte des dates irrégulières.',
        'Le calcul cherche le taux qui annule la valeur actuelle nette des flux investisseur.',
        'Les investissements sont négatifs ; retraits, revenus et valeur finale sont positifs.',
        'Sur une période courte, le taux annualisé peut amplifier fortement le résultat observé.',
        'Sans changement de signe, aucune solution exploitable n’existe.',
        'Avec plusieurs changements de signe, plusieurs taux mathématiques peuvent exister.',
        'Dans Excel, la logique correspond à TRI.PAIEMENTS avec des montants datés.',
      ]}
    />
  );
}

function TwrEducationSection() {
  return (
    <StaticEducationShell
      eyebrow="Chaînage"
      title="Sous-périodes et valorisations nécessaires"
      items={[
        'Le TWR découpe la période à chaque flux externe.',
        'Une sous-période mesure la variation entre deux valorisations, sans transformer un versement en performance.',
        'Les rendements de sous-période sont chaînés géométriquement : (1+r1) × (1+r2) × … − 1.',
        'Les valeurs juste avant et juste après flux évitent de confondre marché, frais, arrondis et mouvement d’argent.',
        'Sans ces valorisations, le TWR ne doit pas être présenté comme un calcul exact.',
        'Modified Dietz est plus simple mais reste une approximation quand les valorisations intermédiaires manquent.',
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
  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
        <div>
          <CardLabel>{eyebrow}</CardLabel>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h2>
        </div>
        <Card className="px-6 py-6">
          <ul className="grid gap-3 text-sm leading-6 text-muted-foreground">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>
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
