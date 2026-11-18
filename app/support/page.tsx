import type { Metadata } from 'next';
import { CheckCircle2, KeyRound, Mail, ShieldAlert } from 'lucide-react';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { AnalyticsTrackedActionLink } from '@/components/analytics/analytics-action';
import { AnalyticsPageView } from '@/components/analytics/analytics-page-view';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  ANALYTICS_PUBLIC_ACTIONS,
  ANALYTICS_SOURCES,
} from '@/lib/analytics/client';
import { APP_ROUTES } from '@/lib/constants/routes';

import { SupportEmailCopyButton } from './support-email-copy-button';

const SUPPORT_EMAIL = 'clementpatigny.pro@gmail.com';

const supportTopics = [
  {
    body: 'Signalez un comportement inattendu, une erreur de calcul apparente ou un problème d’accès à votre espace.',
    label: 'Produit',
    title: 'Bug ou question sur le service',
  },
  {
    body: 'Demandez de l’aide pour l’export, la suppression, la rectification ou l’accès à vos données personnelles.',
    label: 'Données',
    title: 'Confidentialité et RGPD',
  },
  {
    body: 'Indiquez tout comportement suspect lié à un compte, une connexion ou une action sensible.',
    label: 'Sécurité',
    title: 'Compte ou sécurité',
  },
] as const;

const SUPPORT_REQUEST_GUIDELINES = [
  'Indiquez la page concernée, l’action tentée et le résultat observé.',
  'Précisez votre navigateur, votre appareil et le moment approximatif du problème.',
  'Pour un import CSV, décrivez le type d’import et le message affiché plutôt que d’envoyer le fichier complet.',
] as const;

const ACCOUNT_RECOVERY_GUIDELINES = [
  'Contactez le support depuis l’adresse e-mail du nouveau compte Patriviz qui recevra le transfert.',
  'Créez ce nouveau compte avant de nous écrire, puis n’y ajoutez aucune donnée.',
  'Le support vous demandera des éléments permettant de vérifier l’ancien abonnement payant, par exemple l’e-mail de facturation Stripe, une facture récente ou des informations de paiement partielles.',
] as const;

export const metadata: Metadata = {
  title: 'Support',
  description:
    'Contacter le support Patriviz pour les questions produit, compte, confidentialité, sécurité et demandes RGPD.',
  alternates: {
    canonical: APP_ROUTES.support,
  },
  robots: {
    index: false,
    follow: true,
  },
};

/**
 * Public support contact page for Patriviz users.
 */
export default async function SupportPage() {
  const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    'Demande support Patriviz',
  )}`;

  return (
    <>
      <AnalyticsPageView
        event="public_page_viewed"
        pathname={APP_ROUTES.support}
        source={ANALYTICS_SOURCES.public}
      />
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-foreground">
        <div className="mx-auto w-full max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
          <header className="border-b border-border pb-8">
            <CardLabel>Support</CardLabel>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground dark:text-white sm:text-4xl">
              Contacter Patriviz
            </h1>
            <p className="text-muted-foreground mt-4 max-w-3xl text-base leading-7">
              Pour une question produit, un problème de compte, une demande RGPD
              ou un signalement de sécurité, contactez le support par e-mail.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <AnalyticsTrackedActionLink
                action={ANALYTICS_PUBLIC_ACTIONS.supportEmailClicked}
                destinationPathname={APP_ROUTES.support}
                href={mailtoHref}
                pathname={APP_ROUTES.support}
                source={ANALYTICS_SOURCES.public}
                variant="primary"
                iconStart={<Mail aria-hidden="true" className="h-4 w-4" />}
              >
                Écrire au support
              </AnalyticsTrackedActionLink>
            </div>
          </header>

          <div className="mt-8 grid gap-4">
            <Card className="px-6 py-6">
              <CardLabel>Contact</CardLabel>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <CardTitle size="lg">{SUPPORT_EMAIL}</CardTitle>
                <SupportEmailCopyButton email={SUPPORT_EMAIL} />
              </div>
              <CardDescription className="mt-4" size="lg">
                Les demandes sont traitées par e-mail. Une réponse est apportée
                dans les meilleurs délais, généralement sous 2 à 5 jours ouvrés
                selon la nature de la demande.
              </CardDescription>
            </Card>

            <Card className="px-6 py-6">
              <CardLabel>Demande efficace</CardLabel>
              <CardTitle className="mt-3" size="lg">
                Informations utiles à inclure
              </CardTitle>
              <ul className="mt-4 grid gap-3 text-sm leading-6 text-muted-foreground">
                {SUPPORT_REQUEST_GUIDELINES.map((guideline) => (
                  <li key={guideline} className="flex items-start gap-3">
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    />
                    <span>{guideline}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="px-6 py-6">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground dark:text-zinc-200">
                  <KeyRound aria-hidden="true" className="h-4.5 w-4.5" />
                </span>
                <div>
                  <CardLabel>Perte d’accès</CardLabel>
                  <CardTitle className="mt-3" size="lg">
                    Nouveau compte requis pour le transfert
                  </CardTitle>
                  <CardDescription className="mt-3" size="lg">
                    Si vous avez perdu l’accès au compte Google utilisé avec
                    Patriviz, créez un nouveau compte avec l’adresse e-mail
                    depuis laquelle vous contactez le support.
                  </CardDescription>
                  <ul className="mt-4 grid gap-3 text-sm leading-6 text-muted-foreground">
                    {ACCOUNT_RECOVERY_GUIDELINES.map((guideline) => (
                      <li key={guideline} className="flex items-start gap-3">
                        <CheckCircle2
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        />
                        <span>{guideline}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>

            <div className="grid gap-4 md:grid-cols-3">
              {supportTopics.map(({ body, label, title }) => (
                <Card key={title} className="px-6 py-6">
                  <CardLabel>{label}</CardLabel>
                  <CardTitle className="mt-3" size="lg">
                    {title}
                  </CardTitle>
                  <CardDescription className="mt-4">{body}</CardDescription>
                </Card>
              ))}
            </div>

            <Card className="border-red-500/30 bg-red-50 px-6 py-6 dark:border-red-500/25 dark:bg-red-500/[0.06]">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-500/30 bg-red-100 text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-200">
                  <ShieldAlert aria-hidden="true" className="h-4.5 w-4.5" />
                </span>
                <div>
                  <CardTitle
                    className="text-red-800 dark:text-red-100"
                    size="lg"
                  >
                    Ne transmettez pas de données sensibles inutiles
                  </CardTitle>
                  <CardDescription
                    className="mt-3 text-red-700 dark:text-red-100/75"
                    size="lg"
                  >
                    N’envoyez pas de mots de passe, codes de connexion,
                    documents d’identité, exports CSV complets, captures
                    contenant des montants détaillés ou données financières
                    sensibles si ce n’est pas strictement nécessaire au
                    traitement de votre demande.
                  </CardDescription>
                  <CardDescription
                    className="mt-3 text-red-700 dark:text-red-100/75"
                    size="lg"
                  >
                    Pour signaler une faille ou un comportement suspect, ajoutez
                    [Sécurité] dans l’objet de l’e-mail afin de faciliter le
                    tri.
                  </CardDescription>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
