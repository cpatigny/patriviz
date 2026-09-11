'use client';

/**
 * @fileoverview Privacy-gated PostHog browser analytics for Patriviz.
 */

import type {
  BeforeSendFn,
  CaptureResult,
  JsonType,
  PostHog,
} from 'posthog-js/dist/module.no-external';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_IMPORT_KINDS,
} from '@/lib/constants/portfolio';
import {
  ACQUISITION_COOKIE,
  ACQUISITION_VALUES,
  parseAcquisition,
  parseAcquisitionCookie,
  type Acquisition,
} from './acquisition';
import {
  ANALYTICS_CONSENT_COOKIE,
  ANALYTICS_CONSENT_VERSION,
  type AnalyticsConsentStatus,
  parseAnalyticsConsentStatus,
} from './consent';

export {
  ANALYTICS_CONSENT_COOKIE,
  ANALYTICS_CONSENT_STATUSES,
  ANALYTICS_CONSENT_VERSION,
  type AnalyticsConsentStatus,
} from './consent';
export const ANALYTICS_CONSENT_CHANGED_EVENT =
  'patriviz:analytics-consent-changed';
export const ANALYTICS_JOURNEY_CHANGED_EVENT =
  'patriviz:analytics-journey-changed';
export const POSTHOG_EU_HOST = 'https://eu.i.posthog.com';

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
export type AnalyticsAccountKind =
  (typeof PORTFOLIO_ACCOUNT_KINDS)[keyof typeof PORTFOLIO_ACCOUNT_KINDS];

type AnalyticsEventProps = Acquisition &
  Partial<{
    account_kind: AnalyticsAccountKind;
    action: AnalyticsPublicAction;
    calculator_type: AnalyticsCalculatorType;
    destination_pathname: string;
    error_category: AnalyticsErrorCategory;
    import_kind: AnalyticsImportKind;
    onboarding_step: AnalyticsOnboardingStep;
    pathname: string;
    result_status: AnalyticsCalculatorResultStatus;
    source: AnalyticsSource;
  }>;
type AnalyticsPropKey = keyof AnalyticsEventProps;

const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 183;
const ALLOWED_EVENTS = new Set<AnalyticsEvent>(Object.values(ANALYTICS_EVENTS));
const ALLOWED_PROP_KEYS = new Set<AnalyticsPropKey>([
  'campaign_source',
  'campaign_medium',
  'campaign_name',
  'account_kind',
  'action',
  'calculator_type',
  'destination_pathname',
  'error_category',
  'import_kind',
  'onboarding_step',
  'pathname',
  'result_status',
  'source',
]);
const REQUIRED_POSTHOG_INTERNAL_PROP_KEYS = new Set([
  '$device_id',
  '$insert_id',
  '$lib',
  '$lib_version',
  '$session_id',
  'distinct_id',
  'token',
]);
const ACCOUNT_KIND_VALUES = new Set<string>(
  Object.values(PORTFOLIO_ACCOUNT_KINDS),
);
const ACTION_VALUES = new Set<string>(Object.values(ANALYTICS_PUBLIC_ACTIONS));
const CALCULATOR_TYPE_VALUES = new Set<string>(
  Object.values(ANALYTICS_CALCULATOR_TYPES),
);
const CALCULATOR_RESULT_STATUS_VALUES = new Set<string>(
  Object.values(ANALYTICS_CALCULATOR_RESULT_STATUSES),
);
const ERROR_CATEGORY_VALUES = new Set<string>(
  Object.values(ANALYTICS_ERROR_CATEGORIES),
);
const IMPORT_KIND_VALUES = new Set<string>(
  Object.values(ANALYTICS_IMPORT_KINDS),
);
const ONBOARDING_STEP_VALUES = new Set<string>(
  Object.values(ANALYTICS_ONBOARDING_STEPS),
);
const ALLOWED_POSTHOG_HOSTS = new Set([POSTHOG_EU_HOST]);
const SOURCE_VALUES = new Set<string>(Object.values(ANALYTICS_SOURCES));
const ANALYTICS_PROP_SANITIZERS = {
  campaign_source: sanitizeEnumProp(ACQUISITION_VALUES.campaign_source),
  campaign_medium: sanitizeEnumProp(ACQUISITION_VALUES.campaign_medium),
  campaign_name: sanitizeEnumProp(ACQUISITION_VALUES.campaign_name),
  account_kind: sanitizeEnumProp(ACCOUNT_KIND_VALUES),
  action: sanitizeEnumProp(ACTION_VALUES),
  calculator_type: sanitizeEnumProp(CALCULATOR_TYPE_VALUES),
  destination_pathname: (value: unknown) =>
    typeof value === 'string' ? normalizeAnalyticsPathname(value) : undefined,
  error_category: sanitizeEnumProp(ERROR_CATEGORY_VALUES),
  import_kind: sanitizeEnumProp(IMPORT_KIND_VALUES),
  onboarding_step: sanitizeEnumProp(ONBOARDING_STEP_VALUES),
  pathname: (value: unknown) =>
    typeof value === 'string' ? normalizeAnalyticsPathname(value) : undefined,
  result_status: sanitizeEnumProp(CALCULATOR_RESULT_STATUS_VALUES),
  source: sanitizeEnumProp(SOURCE_VALUES),
} as const satisfies Record<
  AnalyticsPropKey,
  (value: unknown) => string | undefined
>;

let initialized = false;
let posthogClient: PostHogClient | null = null;
let posthogInitializationPromise: Promise<boolean> | null = null;
let posthogLoadPromise: Promise<PostHogClient> | null = null;

type PostHogClient = PostHog;

/** @returns Whether this build has a supported PostHog project configuration. */
export function isAnalyticsConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY && getPostHogApiHost());
}

/**
 * Initializes PostHog when the current browser has granted analytics consent.
 *
 * @returns True when PostHog is available for capture calls.
 */
export async function initAnalyticsIfConsented() {
  if (!isBrowser() || getAnalyticsConsentStatus() !== 'granted') {
    clearAcquisitionCookie();
    return false;
  }

  rememberAcquisition();

  const posthogProjectKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;

  if (!posthogProjectKey) {
    return false;
  }

  const postHogApiHost = getPostHogApiHost();

  if (!postHogApiHost) {
    return false;
  }

  let posthog: PostHogClient;

  try {
    posthog = await loadPostHogClient();
  } catch {
    return false;
  }

  if (getAnalyticsConsentStatus() !== 'granted') {
    return false;
  }

  if (!initialized) {
    posthogInitializationPromise ??= runPostHogOperation(() =>
      posthog.init(posthogProjectKey, {
        api_host: postHogApiHost,
        autocapture: false,
        before_send: filterAnalyticsCapture,
        capture_pageview: false,
        capture_pageleave: false,
        capture_performance: false,
        disable_session_recording: true,
        opt_out_capturing_by_default: false,
        opt_out_useragent_filter: process.env.NODE_ENV === 'development',
        persistence: 'localStorage+cookie',
        advanced_disable_feature_flags: true,
        advanced_disable_toolbar_metrics: true,
      }),
    ).then((succeeded) => {
      initialized = succeeded;

      if (!succeeded) {
        posthogInitializationPromise = null;
      }

      return succeeded;
    });

    if (!(await posthogInitializationPromise)) {
      return false;
    }
  }

  if (getAnalyticsConsentStatus() !== 'granted') {
    await disablePostHogClient(posthog);
    return false;
  }

  return runPostHogOperation(() =>
    posthog.opt_in_capturing({ captureEventName: false }),
  );
}

/**
 * Captures one allowlisted analytics event after consent and property filtering.
 *
 * @param event Strict analytics event name.
 * @param props Optional allowlisted event properties.
 */
export function captureAnalyticsEvent(
  event: AnalyticsEvent,
  props: AnalyticsEventProps = {},
) {
  if (!ALLOWED_EVENTS.has(event)) {
    return;
  }

  void captureAllowedAnalyticsEvent(event, props);
  if (
    isBrowser() &&
    getAnalyticsConsentStatus() === 'granted' &&
    (
      [
        ANALYTICS_EVENTS.accountAdded,
        ANALYTICS_EVENTS.onboardingStepCompleted,
        ANALYTICS_EVENTS.onboardingCompleted,
        ANALYTICS_EVENTS.importCompleted,
      ] as AnalyticsEvent[]
    ).includes(event)
  ) {
    window.dispatchEvent(new Event(ANALYTICS_JOURNEY_CHANGED_EVENT));
  }
}

async function captureAllowedAnalyticsEvent(
  event: AnalyticsEvent,
  props: AnalyticsEventProps,
) {
  if (!(await initAnalyticsIfConsented())) {
    return;
  }

  const safeProps = sanitizeAnalyticsProps({
    ...parseAcquisitionCookie(getCookieValue(ACQUISITION_COOKIE)),
    ...props,
  });
  const posthog = posthogClient;

  if (!posthog) {
    return;
  }

  await runPostHogOperation(() =>
    posthog.capture(event, safeProps, {
      send_instantly: true,
      transport: 'fetch',
    }),
  );
}

/**
 * Persists granted analytics consent for the current legal version.
 */
export function grantAnalyticsConsent() {
  const previousStatus = getAnalyticsConsentStatus();
  setAnalyticsConsentCookie('granted');
  const initialization = initAnalyticsIfConsented();

  if (previousStatus !== 'granted') {
    notifyAnalyticsConsentChanged();
  }

  return initialization;
}

/**
 * Persists denied analytics consent for the current legal version.
 */
export function denyAnalyticsConsent() {
  setAnalyticsConsentCookie('denied');
  clearAcquisitionCookie();
  if (initialized && posthogClient) {
    void disablePostHogClient(posthogClient);
  }
  notifyAnalyticsConsentChanged();
}

/**
 * Revokes a previously granted analytics consent and resets PostHog state.
 */
export function revokeAnalyticsConsent() {
  denyAnalyticsConsent();
}

/**
 * Reads the current analytics consent status from the browser cookie.
 *
 * @returns The current status or `pending` when missing, invalid, or outdated.
 */
export function getAnalyticsConsentStatus(): AnalyticsConsentStatus {
  return parseAnalyticsConsentStatus(getCookieValue(ANALYTICS_CONSENT_COOKIE));
}

/**
 * Normalizes browser paths before analytics capture.
 *
 * @param input Raw path or URL-like value.
 * @returns A stable path without query, hash, or dynamic identifiers.
 */
export function normalizeAnalyticsPathname(input: string) {
  const pathname = extractPathname(input);
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length === 0) {
    return '/';
  }

  const [first, second, third] = segments;

  if (first === 'accounts') {
    return second ? '/accounts/[accountId]' : '/accounts';
  }

  if (first === 'admin' && second === 'accounts') {
    return third ? '/admin/accounts/[userId]' : '/admin/accounts';
  }

  return `/${segments.map(normalizePathSegment).join('/')}`;
}

const filterAnalyticsCapture: BeforeSendFn = (capture) => {
  if (!capture || !isAnalyticsEvent(capture.event)) {
    return null;
  }

  const sanitizedProperties = sanitizeAnalyticsProps(capture.properties ?? {});
  const internalProperties = sanitizePostHogInternalProps(
    capture.properties ?? {},
  );

  return {
    ...capture,
    properties: {
      ...internalProperties,
      ...sanitizedProperties,
    },
  };
};

function sanitizeAnalyticsProps(props: Record<string, unknown>) {
  const safeProps: AnalyticsEventProps = {};

  for (const [key, value] of Object.entries(props)) {
    if (!isAnalyticsPropKey(key)) {
      continue;
    }

    const sanitizedValue = ANALYTICS_PROP_SANITIZERS[key](value);

    if (sanitizedValue === undefined) {
      continue;
    }

    safeProps[key] = sanitizedValue as never;
  }

  return Object.fromEntries(
    Object.entries(safeProps).filter(([, value]) => value !== undefined),
  ) as Record<string, JsonType>;
}

function sanitizePostHogInternalProps(props: Record<string, unknown>) {
  const safeProps: Record<string, JsonType> = {};

  for (const [key, value] of Object.entries(props)) {
    if (
      REQUIRED_POSTHOG_INTERNAL_PROP_KEYS.has(key) &&
      (typeof value === 'string' || typeof value === 'number')
    ) {
      safeProps[key] = value;
    }
  }

  return safeProps;
}

/**
 * Converts internal portfolio import kinds to privacy-safe analytics enums.
 *
 * @param kind Internal portfolio import kind.
 * @returns Analytics import kind enum, or undefined for unsupported input.
 */
export function getAnalyticsImportKind(
  kind: string,
): AnalyticsImportKind | undefined {
  if (kind === PORTFOLIO_IMPORT_KINDS.positionsCsv) {
    return ANALYTICS_IMPORT_KINDS.positionsCsv;
  }

  if (kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    return ANALYTICS_IMPORT_KINDS.transactionsCsv;
  }

  if (kind === PORTFOLIO_IMPORT_KINDS.valuationsCsv) {
    return ANALYTICS_IMPORT_KINDS.valuationsCsv;
  }

  return undefined;
}

function sanitizeEnumProp(allowedValues: Set<string>) {
  return (value: unknown) =>
    typeof value === 'string' && allowedValues.has(value) ? value : undefined;
}

function isAnalyticsPropKey(key: string): key is AnalyticsPropKey {
  return ALLOWED_PROP_KEYS.has(key as AnalyticsPropKey);
}

function setAnalyticsConsentCookie(
  status: Exclude<AnalyticsConsentStatus, 'pending'>,
) {
  if (!isBrowser()) {
    return;
  }

  // Reconfirming a grant keeps its observation baseline. A fresh agreement
  // gets a distinct cycle so actions during refusal are not replayed later.
  const observationId =
    status === 'granted' ? getGrantedObservationId() : undefined;
  document.cookie = [
    `${ANALYTICS_CONSENT_COOKIE}=${getAnalyticsConsentCookieValue(status, observationId)}`,
    'Path=/',
    `Max-Age=${CONSENT_MAX_AGE_SECONDS}`,
    'SameSite=Lax',
    window.location.protocol === 'https:' ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

function getAnalyticsConsentCookieValue(
  status: Exclude<AnalyticsConsentStatus, 'pending'>,
  observationId?: string,
) {
  return encodeURIComponent(
    JSON.stringify({
      version: ANALYTICS_CONSENT_VERSION,
      status,
      ...(observationId ? { observationId } : {}),
    }),
  );
}

function getGrantedObservationId(): string {
  if (getAnalyticsConsentStatus() === 'granted') {
    try {
      const record = JSON.parse(
        decodeURIComponent(getCookieValue(ANALYTICS_CONSENT_COOKIE) ?? '{}'),
      ) as { observationId?: unknown };
      if (
        typeof record.observationId === 'string' &&
        /^[0-9a-f-]{36}$/u.test(record.observationId)
      )
        return record.observationId;
    } catch {
      // Invalid records start a new observation cycle below.
    }
  }
  return window.crypto.randomUUID();
}

function notifyAnalyticsConsentChanged() {
  if (!isBrowser()) {
    return;
  }

  window.dispatchEvent(new Event(ANALYTICS_CONSENT_CHANGED_EVENT));
}

function getCookieValue(name: string) {
  if (!isBrowser()) {
    return null;
  }

  const prefix = `${name}=`;
  const match = document.cookie
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix));

  return match ? match.slice(prefix.length) : null;
}

function clearAcquisitionCookie() {
  if (isBrowser())
    document.cookie = `${ACQUISITION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

function rememberAcquisition() {
  const stored = parseAcquisitionCookie(getCookieValue(ACQUISITION_COOKIE));
  if (Object.keys(stored).length) return;
  const attribution = parseAcquisition(
    new URLSearchParams(window.location.search),
  );
  if (!Object.keys(attribution).length) return;
  const value = encodeURIComponent(
    JSON.stringify({ version: ANALYTICS_CONSENT_VERSION, attribution }),
  );
  document.cookie = `${ACQUISITION_COOKIE}=${value}; Path=/; Max-Age=2592000; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
}

function extractPathname(input: string) {
  try {
    return new URL(input, window.location.origin).pathname;
  } catch {
    return input.split(/[?#]/u)[0] || '/';
  }
}

function normalizePathSegment(segment: string) {
  if (isLikelyDynamicIdentifier(segment)) {
    return '[id]';
  }

  return encodeURIComponent(decodeURIComponent(segment));
}

function isLikelyDynamicIdentifier(segment: string) {
  return (
    /^[0-9a-f]{8,}$/iu.test(segment) ||
    /^[a-z0-9]{16,}$/iu.test(segment) ||
    /^c[a-z0-9]{20,}$/iu.test(segment)
  );
}

function isAnalyticsEvent(
  event: CaptureResult['event'],
): event is AnalyticsEvent {
  return (
    typeof event === 'string' && ALLOWED_EVENTS.has(event as AnalyticsEvent)
  );
}

function getPostHogApiHost() {
  const configuredHost =
    process.env.NEXT_PUBLIC_POSTHOG_HOST ?? POSTHOG_EU_HOST;

  return configuredHost && ALLOWED_POSTHOG_HOSTS.has(configuredHost)
    ? configuredHost
    : null;
}

function isBrowser() {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

async function loadPostHogClient() {
  if (posthogClient) {
    return posthogClient;
  }

  posthogLoadPromise ??= import('posthog-js/dist/module.no-external')
    .then((module) => {
      posthogClient = module.default;
      return module.default;
    })
    .catch((error: unknown) => {
      posthogLoadPromise = null;
      throw error;
    });

  return posthogLoadPromise;
}

async function disablePostHogClient(posthog: PostHogClient) {
  await Promise.all([
    runPostHogOperation(() => posthog.opt_out_capturing()),
    runPostHogOperation(() => posthog.reset()),
  ]);
}

function runPostHogOperation(operation: () => unknown): Promise<boolean> {
  try {
    return Promise.resolve(operation()).then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

function resetAnalyticsModuleState() {
  initialized = false;
  posthogClient = null;
  posthogInitializationPromise = null;
  posthogLoadPromise = null;
}

export const __analyticsTestUtils = {
  filterAnalyticsCapture,
  getAnalyticsConsentCookieValue,
  resetAnalyticsModuleState,
  sanitizeAnalyticsProps,
  sanitizePostHogInternalProps,
};
