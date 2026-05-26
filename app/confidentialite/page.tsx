import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';

export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  description:
    'Politique de confidentialité de Patriviz pour les données de portefeuille, les comptes utilisateurs et les journaux opérationnels.',
  robots: {
    index: false,
    follow: true,
  },
};

const privacySections = [
  {
    body: [
      'Le responsable du traitement est l’exploitant du service Patriviz.',
      'Pour toute demande relative aux données personnelles, les utilisateurs peuvent contacter : support@patriviz.com.',
    ],
    label: 'Gouvernance',
    title: 'Responsable et contact',
  },
  {
    body: [
      'Patriviz est une application de suivi et de visualisation de patrimoines financiers consolidés. Les pages publiques du site sont accessibles librement. Les fonctionnalités de gestion patrimoniale nécessitent un compte utilisateur ou une autorisation d’accès.',
      'Les données sont utilisées pour fournir le service, sécuriser les accès, assurer la maintenance et diagnostiquer les incidents de production.',
      'Les bases légales principales sont l’exécution du service demandé par l’utilisateur disposant d’un compte et l’intérêt légitime de l’exploitant pour la sécurité, la prévention des abus, la maintenance et le diagnostic des incidents.',
    ],
    label: 'Usage',
    title: 'Finalité du traitement',
  },
  {
    body: [
      'L’application peut traiter des comptes utilisateurs, sessions, profils, paramètres fiscaux, comptes de portefeuille, positions, opérations, valorisations, imports fiscaux et éléments d’historique fiscal nécessaires aux calculs patrimoniaux et fiscaux estimés.',
      'Patriviz ne doit pas être utilisé pour stocker des documents d’identité, identifiants bancaires, mots de passe externes ou données personnelles sans rapport avec le suivi patrimonial.',
    ],
    label: 'Périmètre',
    title: 'Données traitées',
  },
  {
    body: [
      'Les journaux serveur sont limités à des informations techniques nécessaires au diagnostic : nom d’événement, route, opération, type d’erreur et empreinte courte du message d’erreur.',
      'Ils ne doivent pas contenir d’e-mails, noms, libellés de compte, descriptions d’opérations, montants exacts, contenus CSV importés, jetons OAuth ou jetons de session.',
      'Lorsque Sentry est activé, il sert uniquement au suivi essentiel des erreurs, de la sécurité et de la fiabilité. Les événements sont filtrés avant envoi pour retirer contexte utilisateur, cookies, en-têtes d’autorisation, métadonnées de requête, corps de requête, paramètres d’URL, messages d’erreur bruts et champs pouvant contenir des données personnelles ou financières. Le projet Sentry doit aussi empêcher le stockage des adresses IP.',
    ],
    label: 'Exploitation',
    title: 'Journaux opérationnels',
  },
  {
    body: [
      'Patriviz n’utilise pas d’analytics, de traceurs publicitaires, de heatmaps, de profilage, de suivi de parcours produit ou de session replay.',
      'Les seuls cookies ou mécanismes équivalents utilisés sont strictement nécessaires au fonctionnement du service : authentification, sécurité des sessions, protection contre les abus, vérification ponctuelle des actions sensibles et préférences techniques indispensables.',
      'Ces traceurs ne sont pas utilisés à des fins publicitaires, de mesure d’audience ou de suivi comportemental. Dans cette configuration, ils ne nécessitent pas de consentement préalable, mais sont décrits dans la présente politique. Patriviz n’affiche donc pas de bandeau cookies.',
      'Les limites de débit, caches applicatifs et marqueurs temporaires de vérification sensible peuvent s’appuyer sur Redis côté serveur. Ces traitements servent uniquement à sécuriser et fournir le service.',
      'Si des traceurs non essentiels sont ajoutés ultérieurement, y compris Session Replay, analytics ou suivi comportemental, ils feront l’objet d’une revue préalable et, lorsque requis, d’un mécanisme de consentement avant activation.',
    ],
    label: 'Traceurs',
    title: 'Analytics et cookies',
  },
  {
    body: [
      'L’accès aux données de production, sauvegardes et journaux doit être limité aux opérateurs qui en ont besoin.',
      'Les données de portefeuille sont conservées pendant la durée d’utilisation du compte, puis supprimées ou anonymisées lors de la suppression du compte lorsque la réglementation applicable le permet.',
      'Les journaux opérationnels sont conservés pendant une durée courte et proportionnée aux besoins d’exploitation, de sécurité et de diagnostic des incidents, dans la limite des durées configurées chez l’hébergeur et les outils d’exploitation utilisés.',
      'Les sauvegardes peuvent conserver temporairement des données supprimées jusqu’à expiration de leur durée de rétention technique.',
    ],
    label: 'Protection',
    title: 'Sécurité et conservation',
  },
  {
    body: [
      'Les utilisateurs concernés peuvent demander l’accès, la rectification, la suppression, l’opposition, la limitation du traitement et la portabilité de leurs données lorsque ces droits sont applicables.',
      'Les utilisateurs peuvent télécharger l’export JSON de leurs données depuis les paramètres du compte. Un export administrateur existe aussi pour traiter les demandes de droits lorsque l’utilisateur ne peut pas accéder lui-même à son espace.',
      'Les demandes d’exercice de droits reçoivent une réponse dans un délai d’un mois à compter de leur réception, sauf prolongation permise par la réglementation applicable.',
      'Vous disposez également du droit d’introduire une réclamation auprès de la CNIL si vous estimez que le traitement de vos données personnelles ne respecte pas la réglementation applicable. Nous vous invitons toutefois à nous contacter au préalable afin que nous puissions traiter votre demande.',
    ],
    label: 'Recours',
    title: 'Droits des utilisateurs',
  },
] as const;

/**
 * Public privacy policy page for Patriviz users.
 */
export default async function PrivacyPolicyPage() {
  return (
    <>
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <div className="mx-auto w-full max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
          <header className="border-b border-border pb-8">
            <CardLabel>Confidentialité</CardLabel>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Politique de confidentialité
            </h1>
            <p className="text-muted-foreground mt-4 max-w-3xl text-base leading-7">
              Cette page décrit les données traitées par Patriviz, les mesures
              de confidentialité appliquées au service et l’usage actuel des
              cookies et traceurs.
            </p>
          </header>

          <div className="mt-8 grid gap-4">
            {privacySections.map(({ body, label, title }) => (
              <Card key={title} className="px-6 py-6">
                <CardLabel>{label}</CardLabel>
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
    </>
  );
}
