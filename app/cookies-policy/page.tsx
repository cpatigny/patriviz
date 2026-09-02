import type { Metadata } from 'next';

import { PublicHeaderServer } from '@/components/app/public-header-server';
import { LegalMarkdown } from '@/components/legal/legal-markdown';
import { APP_ROUTES } from '@/lib/constants/routes';

const COOKIES_POLICY_CONTENT = `# Politique relative aux cookies et autres traceurs

Cette page décrit les cookies et mécanismes équivalents utilisés par Patriviz.

## Cookies nécessaires

Patriviz utilise des cookies ou stockages nécessaires au fonctionnement du service : authentification, sécurité des sessions, protection contre les abus, vérifications ponctuelles des actions sensibles et préférences techniques indispensables.

Ces cookies ne nécessitent pas de consentement préalable.

## Statistiques facultatives

Avec votre accord, Patriviz utilise PostHog Cloud EU afin d’analyser l’utilisation du service et de nous aider à améliorer Patriviz.

À cette fin, PostHog peut déposer ou lire des informations dans des cookies ou dans le stockage local de votre navigateur.

Ces traceurs facultatifs ne sont pas utilisés tant que vous n’avez pas donné votre accord. Ils restent désactivés si vous les refusez.

Vous pouvez modifier votre choix à tout moment depuis le lien « Gérer mes préférences de confidentialité » en bas de page.

Les événements envoyés sont limités à des informations génériques comme le type de page, la source d’acquisition, le type d’action réalisée, le type de compte, le type d’import ou l’étape d’onboarding, ainsi qu’aux identifiants techniques pseudonymes générés par PostHog nécessaires aux statistiques. Patriviz n’envoie pas de montants, noms de comptes, contenus d’import, ISIN, tickers, emails, identifiants utilisateur Patriviz bruts, referrers bruts, paramètres de requête ou messages d’erreur bruts.

## Fonctionnalités non utilisées

Patriviz n'utilise pas de traceurs publicitaires, heatmaps, session replay, surveys, toolbar, web vitals, logs, error tracking PostHog ou profilage financier.
`;

export const metadata: Metadata = {
  title: 'Politique relative aux cookies et autres traceurs',
  description:
    'Politique relative aux cookies, autres traceurs et statistiques facultatives de Patriviz.',
  alternates: {
    canonical: APP_ROUTES.cookies,
  },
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
            version="2026-07-17"
          />
        </div>
      </main>
    </>
  );
}
