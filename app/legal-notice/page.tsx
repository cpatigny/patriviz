import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { APP_ROUTES } from '@/lib/constants/routes';

export const metadata: Metadata = {
  title: 'Mentions légales',
  description: 'Mentions légales de Patriviz.',
  alternates: {
    canonical: APP_ROUTES.legalNotice,
  },
  robots: {
    index: false,
    follow: true,
  },
};

const legalNoticeSections = [
  {
    label: 'Publication',
    title: 'Directeur de la publication',
    description: ['Le directeur de la publication est Clément Patigny.'],
  },
  {
    label: 'Hébergement',
    title: 'Vercel Inc.',
    description: [
      'Le site patriviz.com est hébergé par Vercel Inc.',
      'Adresse : 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis.',
      'Site : vercel.com. Contact : vercel.com/contact.',
    ],
  },
  {
    label: 'Données personnelles',
    title: 'Confidentialité et contact RGPD',
    description: [
      'Le responsable du traitement des données personnelles est Clément Patigny, entrepreneur individuel éditant Patriviz.',
      'Les demandes relatives aux données personnelles peuvent être envoyées à support@patriviz.com.',
      'Les traitements de données personnelles sont décrits dans la Politique de confidentialité.',
    ],
  },
  {
    label: 'Propriété intellectuelle',
    title: 'Contenus et interface',
    description: [
      'Sauf mention contraire, les textes, interfaces, éléments graphiques, marques d’usage, logos et contenus publiés sur Patriviz sont réservés.',
      'Toute reproduction, représentation, adaptation ou réutilisation non autorisée est interdite.',
    ],
  },
  {
    label: 'Information',
    title: 'Absence de conseil personnalisé',
    description: [
      'Patriviz est un outil de suivi et de visualisation patrimoniale.',
      'Les informations, calculs et estimations affichés sont fournis à titre indicatif et ne constituent pas un conseil financier, fiscal, juridique ou patrimonial personnalisé.',
    ],
  },
] as const;

const publisherDetails = [
  ['Service', 'Patriviz'],
  ['Éditeur', 'Clément Patigny, entrepreneur individuel'],
  ['SIREN', '105 441 208'],
  ['SIRET', '105 441 208 00011'],
  [
    'Immatriculation',
    'Immatriculé au Registre national des entreprises (RNE) depuis le 26/05/2026',
  ],
  [
    'Activité',
    'Programmation informatique, développement, édition et exploitation d’applications web, création de sites internet et prestations de développement web',
  ],
  ['Nature de l’activité principale', 'Libérale non réglementée'],
  ['Code APE', '6201Z — Programmation informatique'],
  ['Début d’activité', '25 mai 2026'],
  ['Adresse', '173 rue de Courcelles, 75017 Paris, France'],
  ['Domiciliataire', 'Hellodom'],
  ['TVA', 'TVA non applicable, art. 293 B du CGI'],
  ['Email', 'support@patriviz.com'],
  ['Téléphone', '07 81 41 59 39'],
] as const;

/**
 * Public legal notice page for the Patriviz website.
 */
export default async function LegalNoticePage() {
  return (
    <>
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <div className="mx-auto w-full max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
          <header className="border-b border-border pb-8">
            <CardLabel>Mentions légales</CardLabel>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Mentions légales
            </h1>
            <p className="text-muted-foreground mt-4 max-w-3xl text-base leading-7">
              Informations légales relatives au site patriviz.com et au service
              Patriviz.
            </p>
          </header>

          <div className="mt-8 grid gap-4">
            <Card className="px-6 py-6">
              <CardLabel>Éditeur</CardLabel>
              <CardTitle className="mt-3" size="lg">
                Patriviz, édité par Clément Patigny
              </CardTitle>
              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                {publisherDetails.map(([label, value]) => (
                  <div
                    className="rounded-lg border border-border/70 bg-muted/30 px-4 py-3"
                    key={label}
                  >
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {label}
                    </dt>
                    <dd className="mt-1 text-sm leading-6 text-white">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>

            {legalNoticeSections.map((section) => (
              <Card className="px-6 py-6" key={section.label}>
                <CardLabel>{section.label}</CardLabel>
                <CardTitle className="mt-3" size="lg">
                  {section.title}
                </CardTitle>
                <div className="mt-4 space-y-3">
                  {section.description.map((paragraph) => (
                    <CardDescription key={paragraph} size="lg">
                      {paragraph}
                    </CardDescription>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
