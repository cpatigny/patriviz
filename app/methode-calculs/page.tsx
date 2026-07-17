import type { Metadata } from 'next';
import Link from 'next/link';
import { CircleAlert } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsTrackedActionLink } from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { PublicHeroBadge } from '@/components/app/public-hero-badge';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

import { buildBreadcrumbList } from '../_marketing/seo-page-content';

const METHOD_DESCRIPTION =
  'Méthode publique des calculs Patriviz : patrimoine brut, après fiscalité estimée, liquidités, plus-values, résultat réalisé et performance annuelle.';

export const metadata: Metadata = {
  title: 'Méthode de calcul Patriviz : valeur, performance et plus-values',
  description: METHOD_DESCRIPTION,
  alternates: {
    canonical: APP_ROUTES.calculationMethod,
  },
  openGraph: {
    title: 'Méthode de calcul Patriviz : valeur, performance et plus-values',
    description: METHOD_DESCRIPTION,
    url: APP_ROUTES.calculationMethod,
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Méthode de calcul Patriviz : valeur, performance et plus-values',
    description: METHOD_DESCRIPTION,
  },
};

const indicatorSections = [
  {
    id: 'patrimoine-brut',
    title: 'Patrimoine brut',
    definition:
      'Le patrimoine brut correspond à la dernière valeur consolidée des comptes valorisés.',
    data: 'Patriviz utilise les dernières valorisations par support ou solde, puis les regroupe par compte et par date.',
    formula:
      'Valeur du compte = valeur des positions ou supports + liquidités suivies, sauf comptes à solde unique.',
    example:
      'Si un PEA contient 40 000 € de positions et 1 500 € de liquidités suivies, sa valeur lue est 41 500 €.',
    limits:
      'Sans valorisation, un compte peut être absent de la valeur consolidée. Une valorisation ancienne reste une donnée ancienne.',
  },
  {
    id: 'apres-fiscalite',
    title: 'Patrimoine après fiscalité estimée',
    definition:
      'Ce KPI applique la fiscalité estimée aux comptes pour lesquels Patriviz dispose des données nécessaires.',
    data: 'Le calcul dépend du type de compte, des valorisations, des opérations, des données fiscales et du profil fiscal renseigné.',
    formula:
      'Après fiscalité estimée = valeur brute - estimation fiscale calculable.',
    example:
      'Un compte valorisé 50 000 € avec une estimation fiscale de 1 200 € contribue à hauteur indicative de 48 800 €.',
    limits:
      'Ce n’est jamais un montant fiscal officiel. Les comptes non estimables restent signalés comme tels dans la lecture.',
  },
  {
    id: 'liquidites',
    title: 'Liquidités',
    definition:
      'Les liquidités affichées viennent du suivi des opérations et, lorsque l’utilisateur les ajoute, des positions de type Liquidités.',
    data: 'Les versements, retraits, achats, ventes, dividendes et frais alimentent le solde suivi selon le type de compte.',
    formula:
      'Liquidités suivies = flux entrants - flux sortants selon les opérations enregistrées sur le compte.',
    example:
      'Après un versement de 2 000 € puis un achat de 750 €, les liquidités suivies diminuent à 1 250 €.',
    limits:
      'Patriviz ne vérifie pas un solde bancaire externe. Le chiffre dépend de la saisie et des imports appliqués.',
  },
  {
    id: 'plus-value-latente',
    title: 'Plus-value latente',
    definition:
      'La plus-value latente mesure l’écart entre la valeur actuelle des positions valorisées et le coût d’achat reconstitué à partir des opérations disponibles.',
    data: 'Patriviz utilise les positions détenues, les opérations d’achat, vente, arbitrage et les dernières valorisations.',
    formula: 'Plus-value latente = valeur actuelle − coût d’achat reconstitué.',
    example:
      'Une position valorisée 12 000 € avec une base de coût de 10 000 € affiche 2 000 € de plus-value latente.',
    limits:
      'Les comptes d’épargne à solde unique et les positions cash sont exclus. Une base de coût incohérente rend la ligne non mesurable.',
  },
  {
    id: 'resultat-realise',
    title: 'Résultat réalisé',
    definition:
      'Le résultat réalisé porte sur les ventes et arbitrages sortants dont le coût retiré peut être déterminé.',
    data: 'Le calcul utilise les mouvements de position et une base de coût moyenne pondérée lorsque les données sont suffisantes.',
    formula:
      'Résultat réalisé = produit de vente − coût moyen correspondant aux titres vendus, pour les ventes dont les données sont suffisantes.',
    example:
      'Une vente de 3 000 € dont le coût retiré est 2 400 € contribue à un résultat réalisé de 600 €.',
    limits:
      'Le statut peut être complet, partiel ou non calculable. Ce résultat est patrimonial, pas une déclaration fiscale.',
  },
  {
    id: 'performance-annuelle',
    title: 'Performance annuelle avec la méthode Modified Dietz',
    definition:
      'La performance annuelle cherche à mesurer un rendement sur une année en neutralisant les flux entrants et sortants.',
    data: 'Elle utilise une valeur de départ, une valeur de fin et les apports ou retraits datés de la période.',
    formula:
      'Méthode Modified Dietz = performance ajustée des apports et retraits datés.',
    example:
      'Si la valeur passe de 100 000 € à 110 000 € avec 4 000 € d’apports, la performance n’est pas simplement 10 % : les flux sont neutralisés.',
    limits:
      'La ligne devient non calculable si une valeur de départ, une valeur de fin ou des flux nécessaires au calcul manquent.',
  },
] as const;

const methodFaq = [
  {
    question: 'Les calculs Patriviz sont-ils des montants officiels ?',
    answer:
      'Non. Patriviz fournit des indicateurs de suivi et des estimations. Les documents des banques, courtiers, assureurs et services fiscaux restent les références officielles.',
  },
  {
    question: 'Pourquoi un indicateur peut-il être non calculable ?',
    answer:
      'Il peut manquer une valorisation, une borne de période, une base de coût fiable ou une donnée fiscale nécessaire à l’estimation.',
  },
  {
    question: 'La performance est-elle identique à la plus-value ?',
    answer:
      'Non. La plus-value mesure un écart de valeur sur des positions. La performance annuelle neutralise les flux pour estimer un rendement de période.',
  },
] as const;

const methodJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    buildBreadcrumbList(
      APP_ROUTES.calculationMethod,
      'Comment Patriviz calcule ses indicateurs',
    ),
    {
      '@type': 'FAQPage',
      mainEntity: methodFaq.map(({ answer, question }) => ({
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

/**
 * Public methodology page explaining the indicators shown by Patriviz.
 */
export default async function CalculationMethodPage() {
  return (
    <>
      <AnalyticsPageView
        event="public_page_viewed"
        pathname={APP_ROUTES.calculationMethod}
        source={ANALYTICS_SOURCES.public}
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <JsonLdScript data={methodJsonLd} />
        <nav
          aria-label="Fil d’Ariane"
          className="border-b border-border bg-background/80"
        >
          <ol className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-2 px-6 py-3 text-base leading-6 text-zinc-200 lg:px-10">
            <li>
              <Link
                href={APP_ROUTES.home}
                className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
              >
                Accueil
              </Link>
            </li>
            <li aria-hidden="true" className="text-zinc-400">
              /
            </li>
            <li>
              <Link
                href={APP_ROUTES.calculationMethod}
                className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
              >
                Indicateurs et calculs
              </Link>
            </li>
            <li aria-hidden="true" className="text-zinc-400">
              /
            </li>
            <li aria-current="page" className="text-white">
              Méthode de calcul
            </li>
          </ol>
        </nav>
        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(18rem,0.42fr)] lg:px-10 lg:py-16">
            <div>
              <PublicHeroBadge>Méthode de calcul</PublicHeroBadge>
              <h1 className="mt-6 max-w-4xl text-balance text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
                Comment Patriviz calcule ses indicateurs
              </h1>
              <p className="mt-5 max-w-3xl text-pretty text-lg leading-8 text-zinc-300">
                Patriviz transforme les données que vous saisissez ou importez
                en indicateurs de suivi. Cette page décrit les définitions,
                préconditions, exemples et limites sans présenter ces chiffres
                comme des montants fiscaux officiels.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <AnalyticsTrackedActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.signupClicked}
                  destinationPathname={APP_ROUTES.login}
                  href={APP_ROUTES.login}
                  pathname={APP_ROUTES.calculationMethod}
                  source={ANALYTICS_SOURCES.public}
                  variant="primary"
                >
                  Créer mon suivi gratuitement
                </AnalyticsTrackedActionLink>
                <AnalyticsTrackedActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                  destinationPathname={APP_ROUTES.capitalGainsTracking}
                  href={APP_ROUTES.capitalGainsTracking}
                  pathname={APP_ROUTES.calculationMethod}
                  source={ANALYTICS_SOURCES.public}
                  variant="surface"
                >
                  Comprendre les plus-values
                </AnalyticsTrackedActionLink>
                <AnalyticsTrackedActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.calculatorSelected}
                  calculatorType={
                    ANALYTICS_CALCULATOR_TYPES.portfolioPerformance
                  }
                  destinationPathname={
                    APP_ROUTES.performancePortfolioCalculator
                  }
                  href={APP_ROUTES.performancePortfolioCalculator}
                  pathname={APP_ROUTES.calculationMethod}
                  source={ANALYTICS_SOURCES.public}
                  variant="surface"
                >
                  Calculer une performance
                </AnalyticsTrackedActionLink>
              </div>
            </div>
            <Card className="h-fit px-6 py-6 lg:sticky lg:top-24">
              <CardLabel>Sommaire</CardLabel>
              <nav aria-label="Sommaire méthode" className="mt-5 grid gap-2">
                {indicatorSections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                  >
                    {section.title}
                  </a>
                ))}
              </nav>
            </Card>
          </div>
        </section>

        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-7xl px-6 py-14 lg:px-10 lg:py-16">
            <div className="grid gap-4">
              {indicatorSections.map((section) => (
                <article
                  id={section.id}
                  key={section.id}
                  className="scroll-mt-24 rounded-[1rem] border border-border bg-card px-6 py-6"
                >
                  <CardLabel>Indicateur</CardLabel>
                  <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
                    {section.title}
                  </h2>
                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    <MethodFact label="Définition" value={section.definition} />
                    <MethodFact
                      label="Données utilisées"
                      value={section.data}
                    />
                    <MethodFact
                      label="Logique simplifiée"
                      value={section.formula}
                      className="lg:col-span-2"
                      emphasis
                    />
                    <MethodFact label="Exemple" value={section.example} />
                    <MethodFact
                      label="Limites"
                      value={section.limits}
                      className="lg:col-span-2"
                    />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-6 px-6 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.42fr)] lg:px-10 lg:py-16">
            <div>
              <CardLabel>Prudence</CardLabel>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Les indicateurs aident à suivre, pas à décider à votre place.
              </h2>
              <p className="mt-4 max-w-3xl text-base leading-7 text-zinc-400">
                Les calculs dépendent de la qualité des données ajoutées, de la
                disponibilité des valorisations et de la fiscalité estimée
                renseignée. Pour une décision fiscale, patrimoniale ou
                d’investissement, vérifiez les documents officiels et demandez
                un avis adapté à votre situation.
              </p>
              <p className="mt-4 max-w-3xl text-base leading-7 text-zinc-400">
                La méthode Modified Dietz neutralise les apports et retraits
                datés pour éviter de lire un versement comme une performance.
              </p>
            </div>
            <Card className="border-app-divider-accent-soft bg-app-accent-muted px-6 py-6">
              <CircleAlert aria-hidden="true" className="size-5 text-accent" />
              <CardTitle className="mt-5" size="lg">
                Estimation seulement
              </CardTitle>
              <CardDescription className="mt-3">
                Les montants après fiscalité estimée et les plus-values affichés
                dans Patriviz ne remplacent pas une déclaration, un IFU, un
                relevé courtier ou un document assureur.
              </CardDescription>
            </Card>
          </div>
        </section>

        <section>
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-14 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
            <div>
              <CardLabel>Questions fréquentes</CardLabel>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Les limites à connaître.
              </h2>
            </div>
            <div className="grid gap-4">
              {methodFaq.map(({ answer, question }) => (
                <Card key={question} className="px-6 py-6">
                  <CardTitle size="lg">{question}</CardTitle>
                  <CardDescription className="mt-3" size="lg">
                    {answer}
                  </CardDescription>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function MethodFact({
  className,
  emphasis = false,
  label,
  value,
}: {
  className?: string;
  emphasis?: boolean;
  label: string;
  value: string;
}) {
  return (
    <div
      className={`rounded-xl border ${
        emphasis
          ? 'border-app-divider-accent-soft bg-app-accent-muted px-5 py-5'
          : 'border-border bg-background/45 px-4 py-4'
      } ${className ?? ''}`}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
        {label}
      </p>
      <p
        className={`mt-3 leading-6 ${
          emphasis
            ? 'font-mono text-lg font-semibold text-white sm:text-xl'
            : 'text-sm text-zinc-300'
        }`}
      >
        {value}
      </p>
    </div>
  );
}
