import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { LegalMarkdown } from '@/components/legal/legal-markdown';

const COOKIES_POLICY_CONTENT = `# Politique relative aux cookies

Cette page décrit les cookies et mécanismes équivalents utilisés par Patriviz.

## Cookies nécessaires

Patriviz utilise des cookies ou stockages nécessaires au fonctionnement du service : authentification, sécurité des sessions, protection contre les abus, vérifications ponctuelles des actions sensibles et préférences techniques indispensables.

Ces cookies ne nécessitent pas de consentement préalable.

## Statistiques facultatives

Patriviz peut utiliser PostHog Cloud EU pour mesurer l'audience des pages publiques et les premiers jalons d'activation du produit uniquement si vous l'autorisez.

Les statistiques sont désactivées par défaut. Si vous refusez, retirez votre accord ou si la version du consentement change, PostHog n'est pas initialisé.

Les événements envoyés sont limités à des informations génériques comme le type de page, la source d'acquisition, le type d'action réalisée, le type de compte, le type d'import ou l'étape d'onboarding, ainsi qu'aux identifiants techniques pseudonymes générés par PostHog nécessaires aux statistiques. Patriviz n'envoie pas de montants, noms de comptes, contenus d'import, ISIN, tickers, emails, identifiants utilisateur Patriviz bruts, referrers bruts, paramètres de requête ou messages d'erreur bruts.

## Modifier votre choix

Vous pouvez accepter, refuser ou retirer votre accord à tout moment avec le lien "Gérer mes préférences de confidentialité" disponible dans le pied de page.

## Fonctionnalités non utilisées

Patriviz n'utilise pas de traceurs publicitaires, heatmaps, session replay, surveys, toolbar, web vitals, logs, error tracking PostHog ou profilage financier.
`;

export const metadata: Metadata = {
  title: 'Politique relative aux cookies',
  description:
    'Politique relative aux cookies et statistiques facultatives de Patriviz.',
  robots: {
    index: false,
    follow: true,
  },
};

/**
 * Public cookie policy page for required storage and optional analytics.
 */
export default async function CookiesPolicyPage() {
  return (
    <>
      <PublicHeaderServer />
      <main className="min-h-screen bg-background text-white">
        <div className="mx-auto w-full max-w-4xl px-6 py-12 lg:px-10 lg:py-16">
          <LegalMarkdown
            content={COOKIES_POLICY_CONTENT}
            version="analytics-consent-v2"
          />
        </div>
      </main>
    </>
  );
}
