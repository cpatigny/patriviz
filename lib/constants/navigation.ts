/**
 * @fileoverview Shared application navigation definitions used by the
 * protected app shell on desktop and mobile surfaces.
 */

import { APP_ROUTES } from '@/lib/constants/routes';

export const APP_NAV_MATCHERS = {
  exact: 'exact',
  prefix: 'prefix',
} as const;

export type AppNavMatcher =
  (typeof APP_NAV_MATCHERS)[keyof typeof APP_NAV_MATCHERS];

export type AppNavigationItem = {
  href: string;
  label: string;
  matcher: AppNavMatcher;
  requiresAdmin?: boolean;
};

export const APP_NAVIGATION_ITEMS = [
  {
    href: APP_ROUTES.dashboard,
    label: 'Tableau de bord',
    matcher: APP_NAV_MATCHERS.exact,
    requiresAdmin: false,
  },
  {
    href: APP_ROUTES.accounts,
    label: 'Comptes',
    matcher: APP_NAV_MATCHERS.prefix,
    requiresAdmin: false,
  },
  {
    href: APP_ROUTES.admin,
    label: 'Administration',
    matcher: APP_NAV_MATCHERS.prefix,
    requiresAdmin: true,
  },
] as const satisfies readonly AppNavigationItem[];

export const DEMO_NAVIGATION_ITEMS = [
  {
    href: APP_ROUTES.demo,
    label: 'Tableau de bord',
    matcher: APP_NAV_MATCHERS.exact,
  },
  {
    href: APP_ROUTES.demoAccounts,
    label: 'Comptes',
    matcher: APP_NAV_MATCHERS.prefix,
  },
] as const satisfies readonly AppNavigationItem[];

export const APP_SECONDARY_NAVIGATION_ITEMS = [
  {
    href: APP_ROUTES.settings,
    label: 'Paramètres',
    matcher: APP_NAV_MATCHERS.exact,
    requiresAdmin: false,
  },
  {
    href: APP_ROUTES.support,
    label: 'Support',
    matcher: APP_NAV_MATCHERS.exact,
    requiresAdmin: false,
  },
] as const satisfies readonly AppNavigationItem[];

export const APP_SHELL_COPY = {
  appName: 'Patriviz',
  mobileMenuDescription:
    'Accédez aux principales sections de Patriviz et gérez votre session.',
  navigationTitle: 'Navigation',
  openMenu: 'Ouvrir le menu',
  openUserMenu: 'Ouvrir le menu utilisateur',
  subscription: 'Abonnement',
  themeButtonLabel: "Changer l'apparence",
  themeLabel: 'Apparence',
  settings: 'Paramètres',
  signOut: 'Se déconnecter',
} as const;

/**
 * Resolves whether a protected-app navigation item should be highlighted for
 * the current pathname.
 *
 * @param pathname Current pathname resolved by the shell.
 * @param item Navigation item candidate being rendered.
 * @returns `true` when the item should be shown as active.
 */
export function isAppNavigationItemActive(
  pathname: string | null,
  item: AppNavigationItem,
) {
  if (!pathname) {
    return false;
  }

  if (item.matcher === APP_NAV_MATCHERS.exact) {
    return pathname === item.href;
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
