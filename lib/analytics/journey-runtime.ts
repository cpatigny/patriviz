/** @fileoverview Consent-gated signup registration in the Auth.js request. */
import 'server-only';
import { cookies } from 'next/headers';
import {
  ANALYTICS_CONSENT_COOKIE,
  getAnalyticsObservationVersion,
} from './consent';
import { recordNewUserJourney } from './journey-repository';

/**
 * Persists a new-user observation only with current opt-in consent.
 * @param userId Newly persisted Auth.js user identifier.
 * @returns Resolves without reading or writing analytics when consent is absent.
 */
export async function recordConsentedNewUserSignup(
  userId: string,
): Promise<void> {
  const cookieStore = await cookies();
  const observationVersion = getAnalyticsObservationVersion(
    cookieStore.get(ANALYTICS_CONSENT_COOKIE)?.value,
  );
  if (!observationVersion) return;
  await recordNewUserJourney(userId, observationVersion);
}
