import type { Metadata } from 'next';
import Link from 'next/link';

import { PatrivizLogo } from '@/components/app/patriviz-logo';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { APP_ROUTES } from '@/lib/constants/routes';

export const metadata: Metadata = {
  title: 'Politique de confidentialité | Patriviz',
  description:
    'Politique de confidentialité de Patriviz pour les données de portefeuille, les comptes utilisateurs et les journaux opérationnels.',
};

const privacySections = [
  {
    body: [
      'Patriviz est une application privée destinée à visualiser des patrimoines financiers consolidés. L’accès est réservé aux utilisateurs autorisés.',
      'Les données sont utilisées pour fournir le service, sécuriser les accès, assurer la maintenance et diagnostiquer les incidents de production.',
    ],
    title: 'Finalité du traitement',
  },
  {
    body: [
      'L’application peut traiter des comptes utilisateurs, sessions, profils, paramètres fiscaux, comptes de portefeuille, positions, opérations, valorisations, imports fiscaux et lots fiscaux.',
      'Patriviz ne doit pas être utilisé pour stocker des documents d’identité, identifiants bancaires, mots de passe externes ou données personnelles sans rapport avec le suivi patrimonial.',
    ],
    title: 'Données traitées',
  },
  {
    body: [
      'Les journaux serveur sont limités à des informations techniques nécessaires au diagnostic: nom d’événement, route, opération, type d’erreur et empreinte courte du message d’erreur.',
      'Ils ne doivent pas contenir d’e-mails, noms, libellés de compte, descriptions d’opérations, montants exacts, contenus CSV importés, jetons OAuth ou jetons de session.',
    ],
    title: 'Journaux opérationnels',
  },
  {
    body: [
      'Patriviz n’utilise pas d’analytics, de traceurs publicitaires, de heatmaps ou de session replay.',
      'Si de tels outils sont ajoutés plus tard, une revue confidentialité et, si nécessaire, un mécanisme de consentement devront être mis en place avant activation.',
    ],
    title: 'Analytics et cookies',
  },
  {
    body: [
      'L’accès aux données de production, sauvegardes et journaux doit être limité aux opérateurs qui en ont besoin.',
      'Les journaux doivent être conservés uniquement pendant la durée nécessaire à l’exploitation, à la sécurité et au diagnostic des incidents.',
    ],
    title: 'Sécurité et conservation',
  },
  {
    body: [
      'Les utilisateurs concernés peuvent demander l’accès, l’export, la rectification ou la suppression de leurs données lorsque la réglementation applicable le prévoit.',
      'Les sauvegardes peuvent conserver temporairement des données supprimées jusqu’à expiration de leur durée de rétention.',
    ],
    title: 'Droits des utilisateurs',
  },
] as const;

/**
 * Public privacy policy page for Patriviz users.
 */
export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-background text-white">
      <div className="mx-auto w-full max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
        <header className="border-b border-border pb-8">
          <Link
            href={APP_ROUTES.home}
            className="transition-colors hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
          >
            <PatrivizLogo />
          </Link>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Politique de confidentialité
          </h1>
          <p className="text-muted-foreground mt-4 max-w-3xl text-base leading-7">
            Cette page décrit les données traitées par Patriviz, les limites de
            l’observabilité en production et la position actuelle sans analytics
            ni session replay.
          </p>
        </header>

        <div className="mt-8 grid gap-4">
          {privacySections.map(({ body, title }) => (
            <Card key={title} className="px-6 py-6">
              <CardLabel>Confidentialité</CardLabel>
              <CardTitle className="mt-3" size="lg">
                {title}
              </CardTitle>
              <div className="mt-4 space-y-3">
                {body.map((paragraph) => (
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
  );
}
