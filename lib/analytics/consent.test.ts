import {
  ANALYTICS_CONSENT_VERSION,
  getAnalyticsObservationVersion,
} from './consent';

describe('analytics observation consent scope', () => {
  const observationId = 'a39fc6d8-0045-4810-9bcd-082a1ee50d27';
  it('scopes a current grant to its valid observation UUID', () => {
    expect(getAnalyticsObservationVersion(cookie({ observationId }))).toBe(
      `${ANALYTICS_CONSENT_VERSION}:${observationId}`,
    );
  });
  it.each([undefined, 'invalid', '------------------------------------'])(
    'keeps the legacy scope for an absent or invalid observation ID %s',
    (observationId) => {
      expect(getAnalyticsObservationVersion(cookie({ observationId }))).toBe(
        ANALYTICS_CONSENT_VERSION,
      );
    },
  );
  it.each([
    undefined,
    'invalid-json',
    cookie({ status: 'denied' }),
    cookie({ version: 'old' }),
    cookie({ version: 'analytics-consent-v5' }),
  ])('does not grant an observation scope without current consent', (raw) =>
    expect(getAnalyticsObservationVersion(raw)).toBeNull(),
  );
});

function cookie(overrides: Record<string, unknown>) {
  return encodeURIComponent(
    JSON.stringify({
      status: 'granted',
      version: ANALYTICS_CONSENT_VERSION,
      ...overrides,
    }),
  );
}
