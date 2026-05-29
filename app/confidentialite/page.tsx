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

const technicalProcessors = [
  {
    data: 'Données techniques, journaux serveur, adresse IP, données nécessaires au fonctionnement de l’application',
    provider: 'Vercel',
    role: 'Hébergement de l’application et infrastructure web',
  },
  {
    data: 'Données de compte, données saisies dans l’application, données de portefeuille et de configuration',
    provider: 'Neon',
    role: 'Hébergement de la base de données',
  },
  {
    data: 'Données techniques temporaires, identifiants ou clés techniques, informations nécessaires à la sécurité et au bon fonctionnement du service',
    provider: 'Upstash',
    role: 'Service Redis utilisé notamment pour des besoins techniques comme le rate limiting ou le cache',
  },
  {
    data: 'Données techniques liées aux erreurs, contexte d’exécution, informations nécessaires au diagnostic, en évitant autant que possible les données personnelles sensibles',
    provider: 'Sentry',
    role: 'Suivi des erreurs et diagnostic technique',
  },
  {
    data: 'Données d’identification fournies par Google, notamment l’adresse email, le nom et l’identifiant Google du compte utilisé pour se connecter',
    provider: 'Google',
    role: 'Authentification via Google OAuth',
  },
] as const;

const retentionPeriods = [
  {
    category: 'Compte, profil et données de portefeuille',
    retention:
      'Pendant la durée d’utilisation du compte. En cas de suppression du compte, les données financières, imports, sessions et comptes OAuth sont supprimés ; le compte et le profil sont conservés uniquement sous forme de trace anonymisée sans email, nom ni paramètres financiers.',
  },
  {
    category:
      'Preuves d’acceptation des Conditions générales d’utilisation et de la Politique de confidentialité',
    retention:
      'Les preuves d’acceptation des Conditions générales d’utilisation et de la Politique de confidentialité sont conservées pendant la durée d’utilisation du service. En cas de suppression du compte, une preuve minimale pseudonymisée peut être conservée jusqu’à 5 ans à des fins probatoires, puis supprimée.',
  },
  {
    category: 'Sessions de connexion',
    retention:
      'Les sessions de connexion expirent après 30 jours d’inactivité. Elles peuvent être supprimées lors de la déconnexion, de la suppression du compte, d’une révocation administrateur ou dans le cadre d’opérations de nettoyage technique des sessions expirées.',
  },
  {
    category: 'Vérification renforcée pour action sensible',
    retention:
      '5 minutes maximum. Le marqueur est supprimé plus tôt lorsqu’il est consommé pour une action protégée.',
  },
  {
    category: 'Limites de débit et protection contre les abus',
    retention:
      'Durée de la fenêtre de contrôle : 5, 10 ou 15 minutes selon l’action, et jusqu’à 1 heure pour les exports, tâches planifiées ou opérations administratives.',
  },
  {
    category: 'Caches applicatifs Redis',
    retention:
      '60 secondes maximum pour les agrégats de tableau de bord et de compte.',
  },
  {
    category: 'Imports CSV temporaires de portefeuille',
    retention:
      '24 heures pour un import préparé non appliqué, 7 jours pour un import rejeté, 30 jours pour un import échoué ou appliqué.',
  },
  {
    category: 'Journaux opérationnels et événements Sentry',
    retention:
      'Durée courte limitée au diagnostic, à la sécurité et aux incidents de production. La rétention des outils d’exploitation doit être configurée au minimum nécessaire, avec une cible maximale de 30 jours hors obligation légale ou incident de sécurité nécessitant une conservation plus longue.',
  },
  {
    category: 'Sauvegardes techniques',
    retention:
      'Jusqu’à expiration de la durée de rétention configurée chez l’hébergeur de base de données. Cette durée doit rester limitée au besoin de restauration et être documentée dans les procédures d’exploitation.',
  },
] as const;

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
      'Les informations, calculs et estimations affichés sont fournis à titre indicatif et ne constituent pas un conseil financier, fiscal, juridique ou patrimonial personnalisé.',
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
      'Pour fournir, sécuriser et maintenir Patriviz, nous faisons appel à des prestataires techniques agissant comme sous-traitants ou fournisseurs de services. Ces prestataires peuvent traiter certaines données personnelles uniquement dans la mesure nécessaire à la fourniture de leurs services et selon nos instructions.',
      'Les principaux prestataires utilisés sont :',
    ],
    footer: [
      'Nous veillons à limiter les données transmises à ces prestataires au strict nécessaire. Certains prestataires peuvent traiter des données en dehors de l’Union européenne ; dans ce cas, nous nous assurons que des garanties appropriées sont prévues conformément à la réglementation applicable.',
    ],
    label: 'Sous-traitants',
    processors: technicalProcessors,
    title: 'Prestataires techniques et sous-traitants',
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
      'Les principales durées de conservation appliquées ou à configurer en production sont les suivantes :',
    ],
    label: 'Protection',
    retentionRows: retentionPeriods,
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
            {privacySections.map((section) => (
              <Card key={section.title} className="min-w-0 px-6 py-6">
                <CardLabel>{section.label}</CardLabel>
                <CardTitle className="mt-3" size="lg">
                  {section.title}
                </CardTitle>
                <div className="mt-4 space-y-3">
                  {section.body.map((paragraph) => (
                    <CardDescription key={paragraph} size="lg">
                      {paragraph}
                    </CardDescription>
                  ))}
                </div>
                {'processors' in section ? (
                  <>
                    <div className="mt-5 w-full max-w-full min-w-0 overflow-x-auto">
                      <table className="min-w-[42rem] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            <th className="py-3 pr-4 font-medium">
                              Prestataire
                            </th>
                            <th className="px-4 py-3 font-medium">Rôle</th>
                            <th className="py-3 pl-4 font-medium">
                              Données potentiellement concernées
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {section.processors.map((processor) => (
                            <tr
                              key={processor.provider}
                              className="border-b border-border/70"
                            >
                              <td className="py-3 pr-4 align-top font-medium text-white">
                                {processor.provider}
                              </td>
                              <td className="px-4 py-3 align-top text-muted-foreground">
                                {processor.role}
                              </td>
                              <td className="py-3 pl-4 align-top text-muted-foreground">
                                {processor.data}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-4 space-y-3">
                      {section.footer.map((paragraph) => (
                        <CardDescription key={paragraph} size="lg">
                          {paragraph}
                        </CardDescription>
                      ))}
                    </div>
                  </>
                ) : null}
                {'retentionRows' in section ? (
                  <div className="mt-5 w-full max-w-full min-w-0 overflow-x-auto">
                    <table className="min-w-[44rem] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground">
                          <th className="py-3 pr-4 font-medium">
                            Données concernées
                          </th>
                          <th className="py-3 pl-4 font-medium">
                            Durée ou critère de conservation
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {section.retentionRows.map((row) => (
                          <tr
                            key={row.category}
                            className="border-b border-border/70"
                          >
                            <td className="py-3 pr-4 align-top font-medium text-white">
                              {row.category}
                            </td>
                            <td className="py-3 pl-4 align-top text-muted-foreground">
                              {row.retention}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </Card>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
