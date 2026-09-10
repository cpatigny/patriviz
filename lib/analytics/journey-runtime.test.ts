/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ANALYTICS_CONSENT_VERSION } from './consent';
const readCookie = jest.fn();
const record = jest.fn();
jest.mock('next/headers', () => ({
  cookies: async () => ({ get: readCookie }),
}));
jest.mock('./journey-repository', () => ({ recordNewUserJourney: record }));
describe('signup consent boundary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([undefined, 'denied', 'pending', 'old-version'])(
    'does not persist signup for %s consent',
    async (decision) => {
      readCookie.mockReturnValue(
        decision
          ? {
              value: encodeURIComponent(
                JSON.stringify({
                  status: decision === 'old-version' ? 'granted' : decision,
                  version:
                    decision === 'old-version'
                      ? 'old'
                      : ANALYTICS_CONSENT_VERSION,
                }),
              ),
            }
          : undefined,
      );
      const { recordConsentedNewUserSignup } =
        await import('./journey-runtime');
      await recordConsentedNewUserSignup('new-user');
      expect(record).not.toHaveBeenCalled();
    },
  );
  it.each([undefined, 'a39fc6d8-0045-4810-9bcd-082a1ee50d27'])(
    'persists only the authenticated new user in its consent observation %s',
    async (observationId) => {
      readCookie.mockReturnValue({
        value: encodeURIComponent(
          JSON.stringify({
            status: 'granted',
            version: ANALYTICS_CONSENT_VERSION,
            observationId,
          }),
        ),
      });
      const { recordConsentedNewUserSignup } =
        await import('./journey-runtime');
      await recordConsentedNewUserSignup('new-user');
      expect(record).toHaveBeenCalledWith(
        'new-user',
        observationId
          ? `${ANALYTICS_CONSENT_VERSION}:${observationId}`
          : ANALYTICS_CONSENT_VERSION,
      );
    },
  );
});
