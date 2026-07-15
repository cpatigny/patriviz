import { APP_ROUTES } from '@/lib/constants/routes';

export type PublicHeaderLink = {
  href: string;
  label: string;
  kind?: 'support';
};

const landingNavigationLinks: readonly PublicHeaderLink[] = [
  {
    href: `${APP_ROUTES.home}#fonctionnalites`,
    label: 'Fonctionnalités',
  },
  {
    href: APP_ROUTES.demo,
    label: 'Démo',
  },
  {
    href: `${APP_ROUTES.home}#usages`,
    label: 'Guides',
  },
  {
    href: `${APP_ROUTES.home}#tarifs`,
    label: 'Tarifs',
  },
] as const;

const sharedPublicNavigationLinks: readonly PublicHeaderLink[] = [
  {
    href: `${APP_ROUTES.home}#fonctionnalites`,
    label: 'Fonctionnalités',
  },
  {
    href: `${APP_ROUTES.home}#tarifs`,
    label: 'Tarifs',
  },
  {
    href: APP_ROUTES.demo,
    label: 'Démo',
  },
  {
    href: APP_ROUTES.wealthTracking,
    label: 'Guides',
  },
  {
    href: APP_ROUTES.stockPortfolioTracking,
    label: 'Portefeuille bourse',
  },
  {
    href: APP_ROUTES.noBankConnectionWealthTracking,
    label: 'Sans connexion bancaire',
  },
  {
    href: APP_ROUTES.support,
    label: 'Support',
    kind: 'support',
  },
] as const;

/**
 * Builds public header links for landing and non-landing public pages.
 *
 * @param showLandingLinks Whether landing-page anchor links should be included.
 * @returns Crawlable public navigation links.
 */
export function getPublicHeaderLinks(showLandingLinks: boolean) {
  return showLandingLinks
    ? [...landingNavigationLinks]
    : [...sharedPublicNavigationLinks];
}
