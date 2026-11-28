/**
 * @fileoverview Shared route and auth query constants used across the app and
 * test suite.
 */

import { AUTH_ERROR_CODES } from '@/lib/constants/auth-errors';

export const APP_ROUTES = {
  home: '/',
  publicHeaderSession: '/api/public-header-session',
  analyticsJourney: '/api/analytics/journey',
  settings: '/settings',
  settingsBilling: '/settings/billing',
  settingsWithdrawal: '/settings/billing/withdrawal',
  billingWithdrawal: '/api/billing/withdrawal',
  billingWithdrawalReceipt: '/api/billing/withdrawal/receipt',
  authError: '/auth/error',
  login: '/login',
  demo: '/demo',
  demoAccounts: '/demo/comptes',
  admin: '/admin',
  adminAllowedEmails: '/admin/allowed-emails',
  dashboard: '/dashboard',
  checkoutPlan: '/checkout/plan',
  accounts: '/accounts',
  accountDeletionReauthCallback: '/settings/account-deletion/verified',
  adminSensitiveAuthCallback: '/admin/sensitive-auth/verified',
  settingsDataExport: '/settings/export',
  settingsDataExportReauthCallback: '/settings/data-export/verified',
  adminAccounts: '/admin/accounts',
  adminOps: '/admin/ops',
  adminWithdrawals: '/admin/withdrawals',
  privacy: '/privacy-policy',
  cookies: '/cookies-policy',
  terms: '/terms',
  subscriptionTerms: '/subscription-terms',
  legalNotice: '/legal-notice',
  about: '/a-propos',
  calculationMethod: '/methode-calculs',
  tools: '/outils',
  performancePortfolioCalculator: '/calculateur-performance-portefeuille',
  modifiedDietzCalculator: '/calculateur-modified-dietz',
  xirrPortfolioCalculator: '/calculateur-tri-portefeuille',
  twrCalculator: '/calculateur-twr',
  support: '/support',
  wealthTracking: '/suivi-patrimoine',
  manualWealthTracking: '/suivi-patrimoine-manuel',
  noBankConnectionWealthTracking: '/suivi-patrimoine-sans-connexion-bancaire',
  excelAlternativeWealthTracking: '/alternative-excel-suivi-patrimoine',
  wealthDashboard: '/tableau-de-bord-patrimoine',
  stockPortfolioTracking: '/suivi-portefeuille-bourse',
  peaTracking: '/suivi-pea',
  assuranceVieTracking: '/suivi-assurance-vie',
  ctoTracking: '/suivi-cto',
  portfolioCsvImport: '/import-csv-portefeuille',
  capitalGainsTracking: '/suivi-plus-values',
} as const;

/**
 * Builds the protected account-detail route for one persisted account id.
 *
 * @param accountId Persisted investment account identifier.
 * @returns The canonical URL for that account detail page.
 */
export function getAccountRoute(accountId: string) {
  return `${APP_ROUTES.accounts}/${accountId}`;
}

/** Builds a public detail URL for an account in the fictional demo. */
export function getDemoAccountRoute(accountId: string) {
  return `${APP_ROUTES.demoAccounts}/${accountId}`;
}

/**
 * Builds the protected admin user-detail route for one persisted user id.
 *
 * @param userId Persisted authentication user identifier.
 * @returns The canonical URL for that admin account detail page.
 */
export function getAdminAccountRoute(userId: string) {
  return `${APP_ROUTES.adminAccounts}/${userId}`;
}

/**
 * Builds the protected admin data-export route for one persisted user id.
 *
 * @param userId Persisted authentication user identifier.
 * @returns The canonical URL for that admin account export endpoint.
 */
export function getAdminAccountExportRoute(userId: string) {
  return `${getAdminAccountRoute(userId)}/export`;
}

/**
 * Builds the protected admin legal acceptance proof export route.
 *
 * @param userId Persisted authentication user identifier.
 * @param acceptanceId Persisted legal acceptance identifier.
 * @returns The canonical URL for that legal proof export endpoint.
 */
export function getAdminAccountLegalAcceptanceProofRoute(
  userId: string,
  acceptanceId: string,
) {
  return `${getAdminAccountRoute(userId)}/legal-acceptances/${acceptanceId}/proof`;
}

export const AUTH_QUERY_PARAMS = {
  error: 'error',
} as const;

export const ACCESS_DENIED_REDIRECT = `${APP_ROUTES.home}?${AUTH_QUERY_PARAMS.error}=${AUTH_ERROR_CODES.accessDenied}`;
