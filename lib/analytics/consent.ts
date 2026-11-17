/**
 * @fileoverview Shared versioned analytics-consent contract for server and browser runtimes.
 */

export const ANALYTICS_CONSENT_COOKIE = 'patriviz_analytics_consent';
export const ANALYTICS_CONSENT_VERSION = 'analytics-consent-v6';

export const ANALYTICS_CONSENT_STATUSES = {
  denied: 'denied',
  granted: 'granted',
  pending: 'pending',
} as const;

export type AnalyticsConsentStatus =
  (typeof ANALYTICS_CONSENT_STATUSES)[keyof typeof ANALYTICS_CONSENT_STATUSES];

type AnalyticsConsentRecord = {
  status: Exclude<AnalyticsConsentStatus, 'pending'>;
  version: typeof ANALYTICS_CONSENT_VERSION;
};

/**
 * Parses the versioned analytics consent cookie without browser-only APIs.
 *
 * @param rawValue URI-encoded cookie value, or an absent value.
 * @returns The stored current-version decision, otherwise `pending`.
 */
export function parseAnalyticsConsentStatus(
  rawValue: string | null | undefined,
): AnalyticsConsentStatus {
  if (!rawValue) {
    return ANALYTICS_CONSENT_STATUSES.pending;
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(rawValue)) as Partial<
      Record<keyof AnalyticsConsentRecord, unknown>
    >;

    if (
      parsed.version !== ANALYTICS_CONSENT_VERSION ||
      (parsed.status !== ANALYTICS_CONSENT_STATUSES.granted &&
        parsed.status !== ANALYTICS_CONSENT_STATUSES.denied)
    ) {
      return ANALYTICS_CONSENT_STATUSES.pending;
    }

    return parsed.status;
  } catch {
    return ANALYTICS_CONSENT_STATUSES.pending;
  }
}

/**
 * Identifies the current granted observation cycle for durable baselines.
 * @param rawValue URI-encoded consent cookie, including its optional UUID.
 * @returns Current version and valid observation UUID, a legacy version, or null without consent.
 */
export function getAnalyticsObservationVersion(
  rawValue: string | null | undefined,
): string | null {
  if (parseAnalyticsConsentStatus(rawValue) !== 'granted') return null;
  const record = JSON.parse(decodeURIComponent(rawValue!)) as {
    observationId?: unknown;
  };
  if (
    typeof record.observationId === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(
      record.observationId,
    )
  ) {
    return `${ANALYTICS_CONSENT_VERSION}:${record.observationId.toLowerCase()}`;
  }
  return ANALYTICS_CONSENT_VERSION;
}
