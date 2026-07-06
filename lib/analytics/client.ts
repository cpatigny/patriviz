'use client';

/**
 * @fileoverview Privacy-gated PostHog browser analytics for Patriviz.
 */

import posthog, {
  type BeforeSendFn,
  type CaptureResult,
  type JsonType,
} from 'posthog-js/dist/module.no-external';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_IMPORT_KINDS,
} from '@/lib/constants/portfolio';

export const ANALYTICS_CONSENT_COOKIE = 'patriviz_analytics_consent';
export const ANALYTICS_CONSENT_VERSION = 'analytics-consent-v2';
export const ANALYTICS_CONSENT_CHANGED_EVENT =
  'patriviz:analytics-consent-changed';
export const POSTHOG_EU_HOST = 'https://eu.i.posthog.com';

export const ANALYTICS_CONSENT_STATUSES = {
  denied: 'denied',
  granted: 'granted',
  pending: 'pending',
} as const;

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
  seoPageViewed: 'seo_page_viewed',
  signupCompleted: 'signup_completed',
  signupStarted: 'signup_started',
} as const;

export const ANALYTICS_SOURCES = {
  accounts: 'accounts',
  footer: 'footer',
  landing: 'landing',
  login: 'login',
  onboarding: 'onboarding',
  seo: 'seo',
  settings: 'settings',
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

export type AnalyticsConsentStatus =
  (typeof ANALYTICS_CONSENT_STATUSES)[keyof typeof ANALYTICS_CONSENT_STATUSES];
export type AnalyticsEvent =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];
export type AnalyticsSource =
  (typeof ANALYTICS_SOURCES)[keyof typeof ANALYTICS_SOURCES];
export type AnalyticsErrorCategory =
  (typeof ANALYTICS_ERROR_CATEGORIES)[keyof typeof ANALYTICS_ERROR_CATEGORIES];
export type AnalyticsImportKind =
  (typeof ANALYTICS_IMPORT_KINDS)[keyof typeof ANALYTICS_IMPORT_KINDS];
export type AnalyticsOnboardingStep =
  (typeof ANALYTICS_ONBOARDING_STEPS)[keyof typeof ANALYTICS_ONBOARDING_STEPS];
export type AnalyticsAccountKind =
  (typeof PORTFOLIO_ACCOUNT_KINDS)[keyof typeof PORTFOLIO_ACCOUNT_KINDS];

type AnalyticsConsentRecord = {
  status: Exclude<AnalyticsConsentStatus, 'pending'>;
  version: typeof ANALYTICS_CONSENT_VERSION;
};

type AnalyticsEventProps = Partial<{
  account_kind: AnalyticsAccountKind;
  error_category: AnalyticsErrorCategory;
  import_kind: AnalyticsImportKind;
  onboarding_step: AnalyticsOnboardingStep;
  pathname: string;
  source: AnalyticsSource;
}>;
type AnalyticsPropKey = keyof AnalyticsEventProps;

const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 183;
const ALLOWED_EVENTS = new Set<AnalyticsEvent>(Object.values(ANALYTICS_EVENTS));
const ALLOWED_PROP_KEYS = new Set<AnalyticsPropKey>([
  'account_kind',
  'error_category',
  'import_kind',
  'onboarding_step',
  'pathname',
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
  account_kind: sanitizeEnumProp(ACCOUNT_KIND_VALUES),
  error_category: sanitizeEnumProp(ERROR_CATEGORY_VALUES),
  import_kind: sanitizeEnumProp(IMPORT_KIND_VALUES),
  onboarding_step: sanitizeEnumProp(ONBOARDING_STEP_VALUES),
  pathname: (value: unknown) =>
    typeof value === 'string' ? normalizeAnalyticsPathname(value) : undefined,
  source: sanitizeEnumProp(SOURCE_VALUES),
} as const satisfies Record<
  AnalyticsPropKey,
  (value: unknown) => string | undefined
>;

let initialized = false;

/**
 * Initializes PostHog when the current browser has granted analytics consent.
 *
 * @returns True when PostHog is available for capture calls.
 */
export function initAnalyticsIfConsented() {
  if (!isBrowser() || getAnalyticsConsentStatus() !== 'granted') {
    return false;
  }

  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    return false;
  }

  const postHogApiHost = getPostHogApiHost();

  if (!postHogApiHost) {
    return false;
  }

  if (!initialized) {
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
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
    });
    initialized = true;
  }

  posthog.opt_in_capturing({ captureEventName: false });

  return true;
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
  if (!ALLOWED_EVENTS.has(event) || !initAnalyticsIfConsented()) {
    return;
  }

  const safeProps = sanitizeAnalyticsProps(props);

  posthog.capture(event, safeProps, {
    send_instantly: true,
    transport: 'fetch',
  });
}

/**
 * Persists granted analytics consent for the current legal version.
 */
export function grantAnalyticsConsent() {
  setAnalyticsConsentCookie('granted');
  initAnalyticsIfConsented();
  notifyAnalyticsConsentChanged();
}

/**
 * Persists denied analytics consent for the current legal version.
 */
export function denyAnalyticsConsent() {
  setAnalyticsConsentCookie('denied');
  if (initialized) {
    posthog.opt_out_capturing();
    posthog.reset();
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
  const rawValue = getCookieValue(ANALYTICS_CONSENT_COOKIE);

  if (!rawValue) {
    return 'pending';
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(rawValue)) as Partial<
      Record<keyof AnalyticsConsentRecord, unknown>
    >;

    if (
      parsed.version !== ANALYTICS_CONSENT_VERSION ||
      (parsed.status !== 'granted' && parsed.status !== 'denied')
    ) {
      return 'pending';
    }

    return parsed.status;
  } catch {
    return 'pending';
  }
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

  document.cookie = [
    `${ANALYTICS_CONSENT_COOKIE}=${getAnalyticsConsentCookieValue(status)}`,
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
) {
  return encodeURIComponent(
    JSON.stringify({
      version: ANALYTICS_CONSENT_VERSION,
      status,
    }),
  );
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

function resetAnalyticsModuleState() {
  initialized = false;
}

export const __analyticsTestUtils = {
  filterAnalyticsCapture,
  getAnalyticsConsentCookieValue,
  resetAnalyticsModuleState,
  sanitizeAnalyticsProps,
  sanitizePostHogInternalProps,
};
