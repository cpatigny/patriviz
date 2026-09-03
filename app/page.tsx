import type { Metadata } from 'next';
import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { SignInLinkButton } from '@/components/auth/sign-in-link-button';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import {
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLANS,
} from '@/lib/billing/billing-plans';
import { APP_ROUTES } from '@/lib/constants/routes';
import { SCHEMA_ENTITY_IDS } from '@/lib/seo/schema-entities';
import { LandingHero } from './_marketing/landing-hero';
import { LandingProofSections } from './_marketing/landing-proof-sections';
import { LandingGettingStarted } from './_marketing/landing-getting-started';
import {
  LandingPricingSection,
  pricingPlans,
} from './_marketing/landing-pricing-section';

const HOME_DESCRIPTION =
  'Suivez PEA, assurance-vie, CTO, crypto et autres comptes dans un tableau de bord clair, sans connecter vos comptes financiers.';

export const metadata: Metadata = {
  title: 'Suivi de patrimoine manuel sans connexion bancaire',
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: APP_ROUTES.home,
  },
  openGraph: {
    title: 'Suivi de patrimoine manuel sans connexion bancaire | Patriviz',
    description: HOME_DESCRIPTION,
    url: APP_ROUTES.home,
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Suivi de patrimoine manuel sans connexion bancaire | Patriviz',
    description: HOME_DESCRIPTION,
  },
};

const trustHighlights = [
  'Pas d’identifiants bancaires demandés',
  'Pas de synchronisation automatique',
  'Données ajoutées, corrigées et supprimées par vous',
  'Export et suppression du compte depuis l’espace utilisateur',
] as const;

const conversionObjections = [
  {
    answer:
      'Patriviz ne demande pas d’identifiants bancaires, courtier ou assurance-vie. Vous choisissez les données à saisir ou importer.',
    objection: 'Je ne veux pas connecter mes comptes financiers.',
  },
  {
    answer:
      'Excel reste possible, mais Patriviz structure les comptes, supports, opérations, valorisations et calculs pour éviter un suivi dispersé.',
    objection: 'J’ai déjà un fichier Excel.',
  },
  {
    answer:
      'Commencez par un premier compte et sa valeur actuelle. Vous pourrez enrichir l’historique et utiliser les imports CSV plus tard.',
    objection: 'Je n’ai pas envie de tout ressaisir.',
  },
] as const;

/**
 * Public landing page for Patriviz acquisition and Google sign-in.
 */
export default async function HomePage() {
  return (
    <>
      <AnalyticsPageView
        event="landing_viewed"
        pathname={APP_ROUTES.home}
        source="landing"
      />
      <PublicHeaderServer showLandingLinks />
      <main className="min-h-screen overflow-x-hidden bg-background text-foreground">
        <JsonLdScript data={buildHomeJsonLd()} />
        <LandingHero />
        <LandingProofSections />
        <LandingGettingStarted />
        <LandingPricingSection />
        <ObjectionSection />
        <OfferSection />
      </main>
    </>
  );
}

function buildHomeJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@id': SCHEMA_ENTITY_IDS.organization,
        '@type': 'Organization',
        name: 'Patriviz',
        url: 'https://patriviz.com',
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          url: 'https://patriviz.com/support',
        },
      },
      {
        '@id': SCHEMA_ENTITY_IDS.website,
        '@type': 'WebSite',
        description: HOME_DESCRIPTION,
        inLanguage: 'fr-FR',
        name: 'Patriviz',
        publisher: { '@id': SCHEMA_ENTITY_IDS.organization },
        url: 'https://patriviz.com',
      },
      {
        '@id': SCHEMA_ENTITY_IDS.software,
        '@type': 'SoftwareApplication',
        applicationCategory: 'FinanceApplication',
        description: HOME_DESCRIPTION,
        name: 'Patriviz',
        offers: pricingPlans.map((plan) => ({
          '@type': 'Offer',
          name: plan.name,
          price: plan.selectedPlan
            ? BILLING_PLAN_MONTHLY_PRICES[plan.selectedPlan]
            : BILLING_PLAN_MONTHLY_PRICES[BILLING_PLANS.free],
          priceCurrency: 'EUR',
        })),
        operatingSystem: 'Web',
        publisher: { '@id': SCHEMA_ENTITY_IDS.organization },
        url: 'https://patriviz.com',
      },
    ],
  };
}

function ObjectionSection() {
  return (
    <section
      className="border-b border-border"
      aria-labelledby="questions-title"
    >
      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-16 lg:grid-cols-[0.75fr_1fr] lg:gap-20 lg:px-10 lg:py-24">
        <div>
          <h2
            id="questions-title"
            className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Avant de commencer
          </h2>
          <p className="mt-5 text-base leading-7 text-muted-foreground">
            Pas de synchronisation automatique : vous choisissez les données à
            renseigner, à corriger ou à supprimer.
          </p>
        </div>
        <dl className="divide-y divide-border">
          {conversionObjections.map(({ answer, objection }) => (
            <div key={objection} className="py-6 first:pt-0">
              <dt className="text-lg font-semibold">{objection}</dt>
              <dd className="mt-3 text-base leading-7 text-muted-foreground">
                {answer}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function OfferSection() {
  return (
    <section
      id="connexion"
      className="scroll-mt-24 bg-card"
      aria-labelledby="invitation-title"
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-[1fr_0.8fr] lg:gap-20 lg:px-10 lg:py-24">
        <div>
          <h2
            id="invitation-title"
            className="max-w-lg text-balance text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Commencez par un compte. Voyez déjà plus clair.
          </h2>
          <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
            Créez votre espace avec Google et ajoutez un premier compte. À vous
            de voir si Patriviz remplace votre suivi actuel.
          </p>
          <SignInLinkButton
            label="Commencer gratuitement"
            className="mt-7 w-full py-4 sm:w-auto"
          />
        </div>
        <div className="lg:pt-2">
          <h3 className="text-lg font-semibold">
            Vos données restent sous votre contrôle
          </h3>
          <ul className="mt-5 space-y-4 text-sm leading-6 text-muted-foreground">
            {trustHighlights.map((highlight) => (
              <li key={highlight}>{highlight}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
