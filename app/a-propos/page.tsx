import type { Metadata } from 'next';
import { ArrowRight, ShieldCheck } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsActionLink } from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';
import { EDITORIAL_AUTHOR } from '@/lib/seo/editorial-content';
import { SCHEMA_ENTITY_IDS } from '@/lib/seo/schema-entities';

const ABOUT_TITLE = 'À propos de Patriviz : création et méthode éditoriale';
const ABOUT_DESCRIPTION =
  'Découvrez Patriviz, un tableau de bord de patrimoine manuel conçu pour suivre ses comptes sans connexion bancaire.';

export const metadata: Metadata = {
  title: ABOUT_TITLE,
  description: ABOUT_DESCRIPTION,
  alternates: {
    canonical: APP_ROUTES.about,
  },
  openGraph: {
    title: ABOUT_TITLE,
    description: ABOUT_DESCRIPTION,
    url: APP_ROUTES.about,
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
};

const aboutPrinciples = [
  {
    label: 'Produit',
    title: 'Un suivi patrimonial clair',
    body: 'Patriviz aide à regrouper PEA, CTO, assurance-vie, crypto et autres comptes dans une vue plus simple à relire qu’un tableur dispersé.',
  },
  {
    label: 'Confidentialité',
    title: 'Pas de connexion bancaire',
    body: 'Le service ne demande pas vos identifiants bancaires, courtier ou assurance-vie. Les données viennent de vos saisies et des fichiers que vous choisissez d’importer.',
  },
  {
    label: 'Limites',
    title: 'Pas de conseil personnalisé',
    body: 'Patriviz est un outil de suivi et de visualisation. Les informations affichées ne remplacent pas un conseil financier, fiscal, juridique ou patrimonial.',
  },
] as const;

const aboutJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'AboutPage',
      about: { '@id': SCHEMA_ENTITY_IDS.organization },
      description: ABOUT_DESCRIPTION,
      inLanguage: 'fr-FR',
      name: 'À propos de Patriviz',
      url: 'https://patriviz.com/a-propos',
    },
    {
      '@id': SCHEMA_ENTITY_IDS.organization,
      '@type': 'Organization',
      name: 'Patriviz',
      url: 'https://patriviz.com',
    },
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
          item: 'https://patriviz.com/a-propos',
          name: 'À propos',
          position: 2,
        },
      ],
    },
  ],
};

/**
 * Public about page explaining the Patriviz product promise and limits.
 */
export default async function AboutPage() {
  return (
    <>
      <AnalyticsPageView
        event="public_page_viewed"
        pathname={APP_ROUTES.about}
        source={ANALYTICS_SOURCES.public}
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <JsonLdScript data={aboutJsonLd} />
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-5xl px-6 py-14 lg:px-10 lg:py-18">
            <CardLabel>À propos</CardLabel>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Patriviz aide à suivre son patrimoine sans connecter ses comptes.
            </h1>
            <p className="mt-5 max-w-3xl text-lg leading-8 text-zinc-300">
              Le service est pensé pour les personnes qui veulent garder une vue
              claire de leurs comptes, placements, mouvements et valorisations,
              tout en gardant la main sur les données ajoutées.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <AnalyticsActionLink
                action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--app-action-primary-border)] bg-[var(--app-action-primary-surface)] px-5 text-sm font-semibold text-[var(--app-action-primary-text)] transition-colors hover:bg-app-action-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-action-primary-ring)]"
                destinationPathname={APP_ROUTES.home}
                href={APP_ROUTES.home}
                pathname={APP_ROUTES.about}
                source={ANALYTICS_SOURCES.public}
              >
                Découvrir le produit
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </AnalyticsActionLink>
              <AnalyticsActionLink
                action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-semibold text-white transition-colors hover:border-app-border-hover hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                destinationPathname={APP_ROUTES.calculationMethod}
                href={APP_ROUTES.calculationMethod}
                pathname={APP_ROUTES.about}
                source={ANALYTICS_SOURCES.public}
              >
                Lire la méthode de calcul
              </AnalyticsActionLink>
            </div>
          </div>
        </section>

        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-5xl gap-4 px-6 py-14 lg:grid-cols-3 lg:px-10 lg:py-16">
            {aboutPrinciples.map((principle) => (
              <Card className="px-6 py-6" key={principle.title}>
                <CardLabel>{principle.label}</CardLabel>
                <CardTitle className="mt-3" size="lg">
                  {principle.title}
                </CardTitle>
                <CardDescription className="mt-4">
                  {principle.body}
                </CardDescription>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-5xl gap-4 px-6 py-14 lg:grid-cols-3 lg:px-10 lg:py-16">
            <Card className="px-6 py-6">
              <CardLabel>Création</CardLabel>
              <CardTitle className="mt-3" size="lg">
                Qui construit Patriviz ?
              </CardTitle>
              <CardDescription className="mt-4">
                Patriviz est créé et développé par {EDITORIAL_AUTHOR.name},{' '}
                {EDITORIAL_AUTHOR.role}. Son expérience de première main porte
                sur la construction de Patriviz et la mise en œuvre de ses
                calculs produit, pas sur une expertise financière
                professionnelle.
              </CardDescription>
            </Card>
            <Card className="px-6 py-6">
              <CardLabel>Méthode éditoriale</CardLabel>
              <CardTitle className="mt-3" size="lg">
                Des sources à placer au bon endroit
              </CardTitle>
              <CardDescription className="mt-4">
                Pour les contenus explicatifs, la méthode consiste à
                sélectionner des sources officielles exactes et à les placer au
                plus près des informations qu&apos;elles étayent.
              </CardDescription>
            </Card>
            <Card className="px-6 py-6">
              <CardLabel>Corrections</CardLabel>
              <CardTitle className="mt-3" size="lg">
                Une information à corriger ?
              </CardTitle>
              <CardDescription className="mt-4">
                Signalez toute erreur, imprécision ou question sur le produit au
                support Patriviz afin qu&apos;elle puisse être examinée.
              </CardDescription>
            </Card>
          </div>
        </section>

        <section>
          <div className="mx-auto grid w-full max-w-5xl gap-6 px-6 py-14 lg:grid-cols-[minmax(0,0.8fr)_minmax(16rem,0.45fr)] lg:px-10 lg:py-16">
            <div>
              <CardLabel>Édition</CardLabel>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Création et développement du produit.
              </h2>
              <p className="mt-4 text-base leading-7 text-zinc-400">
                Les données utilisées par Patriviz viennent de vos saisies et
                des fichiers que vous choisissez d&apos;importer. Le service
                n&apos;est pas un conseil financier, fiscal, juridique ou
                patrimonial personnalisé.
              </p>
            </div>
            <Card className="px-6 py-6">
              <ShieldCheck aria-hidden="true" className="h-5 w-5 text-accent" />
              <CardTitle className="mt-5" size="lg">
                Transparence et support
              </CardTitle>
              <CardDescription className="mt-3">
                Les demandes produit, compte, confidentialité et RGPD passent
                par le support Patriviz.
              </CardDescription>
              <AnalyticsActionLink
                action={ANALYTICS_PUBLIC_ACTIONS.ctaClicked}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-zinc-100 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                destinationPathname={APP_ROUTES.support}
                href={APP_ROUTES.support}
                pathname={APP_ROUTES.about}
                source={ANALYTICS_SOURCES.public}
              >
                Signaler une correction ou contacter le support
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </AnalyticsActionLink>
            </Card>
          </div>
        </section>
      </main>
    </>
  );
}
