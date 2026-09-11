import type { Metadata } from 'next';
import Link from 'next/link';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsTrackedActionLink } from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { EditorialAttribution } from '@/components/seo/editorial-attribution';
import {
  EditorialSources,
  type EditorialSource,
} from '@/components/seo/editorial-sources';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import {
  ANALYTICS_CALCULATOR_TYPES,
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';
import { PUBLIC_PAGE_INTENTS } from '@/lib/seo/public-page-intents';

import { buildBreadcrumbList } from '../_marketing/seo-page-content';

const METHOD_INTENT = PUBLIC_PAGE_INTENTS[APP_ROUTES.calculationMethod];
const METHOD_DESCRIPTION = METHOD_INTENT.description;
const METHOD_LAST_REVIEWED = '2026-09-02';

type IndicatorSection = {
  id: string;
  title: string;
  definition: string;
  data: string;
  formula: string;
  example: string;
  limits: string;
  sources?: readonly EditorialSource[];
};

export const metadata: Metadata = {
  title: METHOD_INTENT.title,
  description: METHOD_DESCRIPTION,
  alternates: {
    canonical: APP_ROUTES.calculationMethod,
  },
  openGraph: {
    title: METHOD_INTENT.title,
    description: METHOD_DESCRIPTION,
    url: APP_ROUTES.calculationMethod,
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: METHOD_INTENT.title,
    description: METHOD_DESCRIPTION,
  },
};

const indicatorSections: readonly IndicatorSection[] = [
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
      'L’administration fiscale définit officiellement la plus ou moins-value de cession comme la différence entre le prix de cession net et le prix d’acquisition ou de souscription, selon les règles officielles propres à chacune de ces bases. Patriviz reconstruit pour son suivi patrimonial un coût moyen pondéré à partir des mouvements disponibles ; ce calcul n’est pas celui de la déclaration fiscale.',
    data: 'Le calcul utilise les mouvements de position et une base de coût moyenne pondérée lorsque les données sont suffisantes.',
    formula:
      'Résultat réalisé = produit de vente − coût moyen correspondant aux titres vendus, pour les ventes dont les données sont suffisantes.',
    example:
      'Une vente de 3 000 € dont le coût retiré est 2 400 € contribue à un résultat réalisé de 600 €.',
    limits:
      'Le statut peut être complet, partiel ou non calculable. Ce résultat est patrimonial, pas une déclaration fiscale.',
    sources: [
      {
        href: 'https://www.impots.gouv.fr/particulier/les-cessions-mobilieres',
        label: 'impots.gouv.fr — Les cessions mobilières',
      },
    ],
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
    sources: [
      {
        href: 'https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/',
        label: 'GIPS Standards — Handbook for Firms',
      },
    ],
  },
];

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
      <main className="min-h-screen bg-background text-foreground">
        <JsonLdScript data={methodJsonLd} />
        <nav aria-label="Fil d’Ariane" className="border-b border-border">
          <ol className="mx-auto flex max-w-7xl flex-wrap gap-2 px-6 py-3 text-sm text-muted-foreground lg:px-10">
            <li>
              <Link
                href={APP_ROUTES.home}
                className="hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Accueil
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">Méthode de calcul</li>
          </ol>
        </nav>
        <div className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-12">
          <header className="max-w-4xl">
            <h1
              id="method-title"
              className="text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl"
            >
              Comment Patriviz calcule ses indicateurs
            </h1>
            <p className="mt-5 text-lg leading-8 text-muted-foreground">
              Patriviz transforme les données que vous saisissez ou importez en
              indicateurs de suivi. Cette page décrit les définitions,
              préconditions, exemples et limites sans présenter ces chiffres
              comme des montants fiscaux officiels.
            </p>
            <div className="mt-6 text-sm leading-6 text-muted-foreground">
              <EditorialAttribution lastReviewed={METHOD_LAST_REVIEWED} />
            </div>
          </header>
          <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,0.4fr)_minmax(0,1fr)] lg:gap-16">
            <nav
              aria-label="Sommaire méthode"
              className="border-y border-border py-5 lg:sticky lg:top-24"
            >
              <p className="text-lg font-semibold">Retrouver un indicateur</p>
              <p className="mt-2 mb-4 text-sm leading-6 text-muted-foreground">
                Données utilisées, logique du calcul, exemple et limites :
                chaque indicateur se lit dans le même ordre.
              </p>
              <ul className="space-y-1">
                {indicatorSections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block rounded-lg px-3 py-3 text-sm font-medium leading-6 hover:bg-app-accent-muted hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ul>
              <a
                href="#limites-generales"
                className="mt-4 block border-t border-border px-3 pt-4 pb-2 text-sm font-medium text-accent underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Consulter les limites générales
              </a>
            </nav>
            <article
              aria-labelledby="method-title"
              className="min-w-0 max-w-prose"
            >
              {indicatorSections.map((section) => (
                <section
                  id={section.id}
                  key={section.id}
                  className="scroll-mt-24 border-b border-border pb-10 [&+section]:pt-10"
                >
                  <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
                    {section.title}
                  </h2>
                  <p className="mt-4 text-lg leading-8">{section.definition}</p>
                  <MethodFact label="Données utilisées" value={section.data} />
                  <MethodFact
                    label="Logique simplifiée"
                    value={section.formula}
                    variant="formula"
                  />
                  <MethodFact
                    label="Exemple illustratif"
                    value={section.example}
                  />
                  <MethodFact
                    label="Limites"
                    value={section.limits}
                    variant="limits"
                  />
                  {section.sources ? (
                    <EditorialSources
                      sectionTitle={section.title}
                      sources={section.sources}
                    />
                  ) : null}
                </section>
              ))}
              <section className="mt-10">
                <h2 className="text-2xl font-semibold">
                  Les indicateurs aident à suivre, pas à décider à votre place.
                </h2>
                <p className="mt-4 leading-7 text-muted-foreground">
                  Les calculs dépendent de la qualité des données ajoutées, de
                  la disponibilité des valorisations et de la fiscalité estimée
                  renseignée. Pour une décision fiscale, patrimoniale ou
                  d’investissement, vérifiez les documents officiels et demandez
                  un avis adapté à votre situation.
                </p>
                <p className="mt-4 leading-7 text-muted-foreground">
                  La méthode Modified Dietz neutralise les apports et retraits
                  datés pour éviter de lire un versement comme une performance.
                </p>
                <aside className="mt-6 rounded-xl border border-border bg-card p-5">
                  <h3 className="font-semibold">Estimation seulement</h3>
                  <p className="mt-3 leading-7 text-muted-foreground">
                    Les montants après fiscalité estimée et les plus-values
                    affichés dans Patriviz ne remplacent pas une déclaration, un
                    IFU, un relevé courtier ou un document assureur.
                  </p>
                </aside>
              </section>
              <section
                id="limites-generales"
                className="mt-10 scroll-mt-24 border-t border-border pt-8"
              >
                <h2 className="text-2xl font-semibold">
                  Les limites à connaître.
                </h2>
                <div className="mt-6 space-y-6">
                  {methodFaq.map(({ answer, question }) => (
                    <div key={question}>
                      <h3 className="text-lg font-semibold">{question}</h3>
                      <p className="mt-3 leading-7 text-muted-foreground">
                        {answer}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <AnalyticsTrackedActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.signupClicked}
                  destinationPathname={APP_ROUTES.login}
                  href={APP_ROUTES.login}
                  pathname={APP_ROUTES.calculationMethod}
                  source={ANALYTICS_SOURCES.public}
                  variant="accent"
                >
                  Créer mon suivi gratuitement
                </AnalyticsTrackedActionLink>
                <AnalyticsTrackedActionLink
                  action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                  destinationPathname={APP_ROUTES.capitalGainsTracking}
                  href={APP_ROUTES.capitalGainsTracking}
                  pathname={APP_ROUTES.calculationMethod}
                  source={ANALYTICS_SOURCES.public}
                  variant="accentOutline"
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
                  variant="accentOutline"
                >
                  Calculer une performance
                </AnalyticsTrackedActionLink>
              </div>
            </article>
          </div>
        </div>
      </main>
    </>
  );
}

function MethodFact({
  variant = 'default',
  label,
  value,
}: {
  variant?: 'default' | 'formula' | 'limits';
  label: string;
  value: string;
}) {
  return (
    <div
      className={
        variant === 'formula'
          ? 'mt-6 rounded-xl border border-app-divider-accent-soft bg-app-accent-muted/50 p-5 sm:p-6'
          : variant === 'limits'
            ? 'mt-6 border-t border-border pt-5'
            : 'mt-6'
      }
    >
      <h3 className="text-sm font-semibold">{label}</h3>
      <p
        className={`mt-2 leading-7 ${variant === 'formula' ? 'text-lg font-medium text-foreground' : 'text-muted-foreground'}`}
      >
        {value}
      </p>
    </div>
  );
}
