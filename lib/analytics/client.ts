'use client';

/**
 * @fileoverview Compatibility names for former analytics call sites.
 * Product analytics is disabled in the private application. Calls never persist,
 * send, or queue an event.
 */

import { PORTFOLIO_IMPORT_KINDS } from '@/lib/constants/portfolio';

export const ANALYTICS_CONSENT_CHANGED_EVENT =
  'patriviz:analytics-consent-changed';

export const ANALYTICS_EVENTS = {
  accountAdded: 'account_added',
  demoStarted: 'demo_started',
  importCompleted: 'import_completed',
  importFailed: 'import_failed',
  importStarted: 'import_started',
  landingViewed: 'landing_viewed',
  onboardingCompleted: 'onboarding_completed',
  onboardingStarted: 'onboarding_started',
  onboardingStepCompleted: 'onboarding_step_completed',
  portfolioCreated: 'portfolio_created',
  portfolioActivated: 'portfolio_activated',
  subscriptionPaid: 'subscription_paid',
  publicActionClicked: 'public_action_clicked',
  publicCalculatorUsed: 'public_calculator_used',
  publicPageViewed: 'public_page_viewed',
  seoPageViewed: 'seo_page_viewed',
  signupCompleted: 'signup_completed',
  signupStarted: 'signup_started',
} as const;

export const ANALYTICS_SOURCES = {
  accounts: 'accounts',
  footer: 'footer',
  landing: 'landing',
  login: 'login',
  public: 'public',
  onboarding: 'onboarding',
  seo: 'seo',
  settings: 'settings',
} as const;

export const ANALYTICS_PUBLIC_ACTIONS = {
  calculatorExampleUsed: 'calculator_example_used',
  calculatorLineAdded: 'calculator_line_added',
  calculatorLineRemoved: 'calculator_line_removed',
  calculatorScenarioDataShareConfirmed:
    'calculator_scenario_data_share_confirmed',
  calculatorScenarioDataShareStarted: 'calculator_scenario_data_share_started',
  calculatorScenarioSaved: 'calculator_scenario_saved',
  calculatorScenarioSaveStarted: 'calculator_scenario_save_started',
  calculatorScenarioSharedEmpty: 'calculator_scenario_shared_empty',
  calculatorScenariosOpened: 'calculator_scenarios_opened',
  calculatorSelected: 'calculator_selected',
  calculatorTwrRevealed: 'calculator_twr_revealed',
  calculatorVariantCreated: 'calculator_variant_created',
  ctaClicked: 'cta_clicked',
  loginStarted: 'login_started',
  signupClicked: 'signup_clicked',
  supportEmailClicked: 'support_email_clicked',
  supportEmailCopied: 'support_email_copied',
} as const;

export const ANALYTICS_CALCULATOR_TYPES = {
  modifiedDietz: 'modified_dietz',
  portfolioPerformance: 'portfolio_performance',
  tri: 'tri',
  twr: 'twr',
} as const;

export const ANALYTICS_CALCULATOR_RESULT_STATUSES = {
  ambiguousSignChanges: 'ambiguous_sign_changes',
  available: 'available',
  complete: 'complete',
  incomplete: 'incomplete',
  insufficientCashFlows: 'insufficient_cash_flows',
  insufficientPerformanceData: 'insufficient_performance_data',
  invalidFlowValue: 'invalid_flow_value',
  invalidPeriodFactor: 'invalid_period_factor',
  invalidStartValue: 'invalid_start_value',
  missingSteps: 'missing_steps',
  noSignChange: 'no_sign_change',
  notConvergent: 'not_convergent',
  unavailable: 'unavailable',
} as const;

export const ANALYTICS_ERROR_CATEGORIES = {
  clientValidation: 'client_validation',
  network: 'network',
  serverValidation: 'server_validation',
  unknown: 'unknown',
} as const;

export const ANALYTICS_IMPORT_KINDS = {
  positionsCsv: 'positions_csv',
  transactionsCsv: 'transactions_csv',
  valuationsCsv: 'valuations_csv',
} as const;

export const ANALYTICS_ONBOARDING_STEPS = {
  account: 'account',
  import: 'import',
  position: 'position',
  transaction: 'transaction',
  valuation: 'valuation',
} as const;

export type AnalyticsEvent =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];
export type AnalyticsSource =
  (typeof ANALYTICS_SOURCES)[keyof typeof ANALYTICS_SOURCES];
export type AnalyticsPublicAction =
  (typeof ANALYTICS_PUBLIC_ACTIONS)[keyof typeof ANALYTICS_PUBLIC_ACTIONS];
export type AnalyticsCalculatorType =
  (typeof ANALYTICS_CALCULATOR_TYPES)[keyof typeof ANALYTICS_CALCULATOR_TYPES];
export type AnalyticsCalculatorResultStatus =
  (typeof ANALYTICS_CALCULATOR_RESULT_STATUSES)[keyof typeof ANALYTICS_CALCULATOR_RESULT_STATUSES];
export type AnalyticsErrorCategory =
  (typeof ANALYTICS_ERROR_CATEGORIES)[keyof typeof ANALYTICS_ERROR_CATEGORIES];
export type AnalyticsImportKind =
  (typeof ANALYTICS_IMPORT_KINDS)[keyof typeof ANALYTICS_IMPORT_KINDS];
export type AnalyticsOnboardingStep =
  (typeof ANALYTICS_ONBOARDING_STEPS)[keyof typeof ANALYTICS_ONBOARDING_STEPS];

/** Historical call sites remain inert while their UI is retired gradually. */
export function captureAnalyticsEvent(
  event: AnalyticsEvent,
  properties?: Record<string, unknown>,
): void {
  void event;
  void properties;
}

/** Normalizes the path still used by legacy view wrappers. */
export function normalizeAnalyticsPathname(input: string): string {
  let pathname: string;
  try {
    pathname = new URL(input, 'https://patriviz.local').pathname;
  } catch {
    pathname = input.split(/[?#]/u)[0] || '/';
  }
  const segments = pathname.split('/').filter(Boolean);
  if (!segments.length) return '/';
  if (segments[0] === 'accounts')
    return segments[1] ? '/accounts/[accountId]' : '/accounts';
  if (segments[0] === 'admin' && segments[1] === 'accounts')
    return segments[2] ? '/admin/accounts/[userId]' : '/admin/accounts';
  return `/${segments.join('/')}`;
}

/** Maps import kinds for historical call sites without reporting them. */
export function getAnalyticsImportKind(
  kind: string,
): AnalyticsImportKind | undefined {
  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv)
    return ANALYTICS_IMPORT_KINDS.positionsCsv;
  if (kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv)
    return ANALYTICS_IMPORT_KINDS.transactionsCsv;
  if (kind === PORTFOLIO_IMPORT_KINDS.valuationsCsv)
    return ANALYTICS_IMPORT_KINDS.valuationsCsv;
  return undefined;
}
