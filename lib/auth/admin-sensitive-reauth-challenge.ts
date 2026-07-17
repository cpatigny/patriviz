/**
 * @fileoverview Signed step-up authentication challenge wrappers for sensitive
 * admin user-management actions.
 */

import { ACCOUNT_DELETION_REAUTH_WINDOW_MS } from './account-deletion-policy';
import {
  createSignedReauthChallenge,
  verifySignedReauthChallenge,
} from './signed-reauth-challenge';

export const ADMIN_SENSITIVE_REAUTH_CHALLENGE_COOKIE =
  'patriviz.admin-sensitive-reauth';
export const ADMIN_SENSITIVE_REAUTH_TOKEN_PARAM = 'token';

const ADMIN_SENSITIVE_REAUTH_CHALLENGE_ACTION = 'ADMIN_USER_MANAGEMENT';

/**
 * Creates a signed admin reauthentication challenge value safe to store in an
 * httpOnly cookie.
 *
 * @param input Challenge token, initiating admin, and server signing secret.
 * @returns Signed challenge string containing an expiring payload.
 */
export function createAdminSensitiveReauthChallenge(input: {
  secret: string;
  token: string;
  userId: string;
}) {
  return createSignedReauthChallenge({
    action: ADMIN_SENSITIVE_REAUTH_CHALLENGE_ACTION,
    maxAgeMs: ACCOUNT_DELETION_REAUTH_WINDOW_MS,
    secret: input.secret,
    token: input.token,
    userId: input.userId,
  });
}

/**
 * Verifies and parses a signed admin reauthentication challenge.
 *
 * @param input Signed challenge, expected token, current admin, and server
 * signing secret.
 * @returns True when the challenge is authentic, unexpired, and user-bound.
 */
export function verifyAdminSensitiveReauthChallenge(input: {
  challenge: string | null | undefined;
  expectedUserId: string;
  secret: string;
  token: string | null | undefined;
}) {
  return verifySignedReauthChallenge({
    action: ADMIN_SENSITIVE_REAUTH_CHALLENGE_ACTION,
    challenge: input.challenge,
    expectedUserId: input.expectedUserId,
    secret: input.secret,
    token: input.token,
  });
}
