import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { APP_ROUTES } from '@/lib/constants/routes';

const TOOLS_DESCRIPTION =
  'Outils publics Patriviz pour calculer une performance de portefeuille, Modified Dietz, TRI/XIRR et TWR avec les bonnes conventions.';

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

const toolLinks = [
  {
    href: APP_ROUTES.performancePortfolioCalculator,
    label: 'Calculateur de performance portefeuille',
    text: 'Comparer Modified Dietz, TRI/XIRR et TWR à partir d’un cas simple.',
  },
  {
    href: APP_ROUTES.modifiedDietzCalculator,
    label: 'Calculateur Modified Dietz',
    text: 'Estimer une performance de période avec apports et retraits datés.',
  },
  {
    href: APP_ROUTES.xirrPortfolioCalculator,
    label: 'Calculateur TRI portefeuille',
    text: 'Calculer un rendement personnel annualisé à partir de flux datés.',
  },
  {
    href: APP_ROUTES.twrCalculator,
    label: 'Calculateur TWR',
    text: 'Chaîner des rendements lorsque les valorisations nécessaires existent.',
  },
] as const;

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
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-foreground dark:text-white">
        <JsonLdScript data={toolsJsonLd} />
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-7xl px-6 py-12 lg:px-10 lg:py-16">
            <Badge variant="surface" size="pill">
              Outils gratuits
            </Badge>
            <h1 className="mt-6 max-w-4xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Calculateurs de performance de portefeuille
            </h1>
            <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">
              Ces outils publics aident à choisir la bonne lecture : performance
              de période, rendement personnel annualisé ou performance hors
              effet des flux.
            </p>
          </div>
        </section>
        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-4 px-6 py-12 sm:grid-cols-2 lg:px-10 lg:py-16">
            {toolLinks.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-[1rem] border border-border bg-card px-6 py-6 transition hover:border-app-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <CardLabel>Calculateur</CardLabel>
                <CardTitle className="mt-3" size="lg">
                  {tool.label}
                </CardTitle>
                <CardDescription className="mt-3">{tool.text}</CardDescription>
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-medium">
                  Ouvrir l’outil
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[minmax(0,0.38fr)_minmax(0,1fr)] lg:px-10 lg:py-16">
            <div>
              <CardLabel>Choix de méthode</CardLabel>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                Une question, un indicateur
              </h2>
            </div>
            <Card className="px-6 py-6">
              <dl className="grid gap-4 text-sm leading-6">
                <div>
                  <dt className="font-semibold">Performance de période</dt>
                  <dd className="text-muted-foreground">
                    Utilisez Modified Dietz quand vous avez une valeur initiale,
                    une valeur finale, des apports et des retraits.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">
                    Rendement personnel annualisé
                  </dt>
                  <dd className="text-muted-foreground">
                    Utilisez TRI/XIRR pour mesurer le rendement vécu par votre
                    argent selon les dates d’investissement.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Performance hors flux</dt>
                  <dd className="text-muted-foreground">
                    Utilisez TWR lorsque vous disposez de valorisations autour
                    de chaque versement ou retrait.
                  </dd>
                </div>
              </dl>
            </Card>
          </div>
        </section>
      </main>
    </>
  );
}
