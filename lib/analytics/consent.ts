/**
 * @fileoverview Shared versioned analytics-consent contract for server and browser runtimes.
 */

export const ANALYTICS_CONSENT_COOKIE = 'patriviz_analytics_consent';
export const ANALYTICS_CONSENT_VERSION = 'analytics-consent-v3';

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
