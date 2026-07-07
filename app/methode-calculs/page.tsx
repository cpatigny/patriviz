import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CircleAlert } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { JsonLdScript } from '@/components/seo/json-ld-script';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { APP_ROUTES } from '@/lib/constants/routes';

const METHOD_DESCRIPTION =
  'Comprenez comment Patriviz utilise vos données saisies ou importées pour afficher valeur, répartition, performance et plus-values estimées.';

export const metadata: Metadata = {
  title: 'Méthode de calcul',
  description: METHOD_DESCRIPTION,
  alternates: {
    canonical: APP_ROUTES.calculationMethod,
  },
  openGraph: {
    title: 'Méthode de calcul | Patriviz',
    description: METHOD_DESCRIPTION,
    url: APP_ROUTES.calculationMethod,
    siteName: 'Patriviz',
    locale: 'fr_FR',
    type: 'website',
  },
};

const methodSections = [
  {
    label: 'Données',
    title: 'Les calculs partent de ce que vous ajoutez',
    body: 'Les comptes, supports, opérations, valorisations et données fiscales viennent de vos saisies ou de vos imports. Si une information manque ou est incorrecte, les chiffres affichés peuvent l’être aussi.',
  },
  {
    label: 'Lecture',
    title: 'Les vues servent à comprendre une tendance',
    body: 'Patriviz aide à relire la valeur totale, la répartition, l’évolution et les gains estimés. Ces vues donnent des repères pour suivre votre patrimoine dans le temps.',
  },
  {
    label: 'Prudence',
    title: 'Les estimations ne sont pas un conseil',
    body: 'Les plus-values et éléments fiscaux affichés restent indicatifs. Ils ne remplacent pas un relevé officiel, une déclaration fiscale ou l’avis d’un professionnel.',
  },
] as const;

const methodJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      description: METHOD_DESCRIPTION,
      inLanguage: 'fr-FR',
      name: 'Méthode de calcul Patriviz',
      url: 'https://patriviz.com/methode-calculs',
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
          item: 'https://patriviz.com/methode-calculs',
          name: 'Méthode de calcul',
          position: 2,
        },
      ],
    },
  ],
};

/**
 * Public methodology page explaining how Patriviz should be read.
 */
export default async function CalculationMethodPage() {
  return (
    <>
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <JsonLdScript data={methodJsonLd} />
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-5xl px-6 py-14 lg:px-10 lg:py-18">
            <CardLabel>Méthode de calcul</CardLabel>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Des chiffres utiles, à lire comme des estimations.
            </h1>
            <p className="mt-5 max-w-3xl text-lg leading-8 text-zinc-300">
              Patriviz transforme les données que vous ajoutez en vues de suivi:
              valeur totale, répartition, évolution, performance et plus-values
              estimées. La qualité des résultats dépend donc directement des
              informations renseignées.
            </p>
          </div>
        </section>

        <section className="border-b border-border">
          <div className="mx-auto grid w-full max-w-5xl gap-4 px-6 py-14 lg:grid-cols-3 lg:px-10 lg:py-16">
            {methodSections.map((section) => (
              <Card className="px-6 py-6" key={section.title}>
                <CardLabel>{section.label}</CardLabel>
                <CardTitle className="mt-3" size="lg">
                  {section.title}
                </CardTitle>
                <CardDescription className="mt-4">
                  {section.body}
                </CardDescription>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <div className="mx-auto grid w-full max-w-5xl gap-6 px-6 py-14 lg:grid-cols-[minmax(0,0.8fr)_minmax(16rem,0.45fr)] lg:px-10 lg:py-16">
            <div>
              <CardLabel>Ce que vous devez garder en tête</CardLabel>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Patriviz aide à suivre, pas à décider à votre place.
              </h2>
              <p className="mt-4 text-base leading-7 text-zinc-400">
                Les vues peuvent aider à repérer une évolution, une
                concentration ou une plus-value latente. Pour une décision
                d’investissement, fiscale ou patrimoniale, il faut vérifier les
                données et demander un avis adapté à votre situation.
              </p>
            </div>
            <Card className="border-app-divider-accent-soft bg-app-accent-muted px-6 py-6">
              <CircleAlert aria-hidden="true" className="h-5 w-5 text-accent" />
              <CardTitle className="mt-5" size="lg">
                Point important
              </CardTitle>
              <CardDescription className="mt-3">
                Les chiffres Patriviz ne remplacent pas les documents officiels
                de vos banques, courtiers, assureurs ou services fiscaux.
              </CardDescription>
              <Link
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-zinc-100 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                href={APP_ROUTES.support}
              >
                Poser une question
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </Card>
          </div>
        </section>
      </main>
    </>
  );
}
