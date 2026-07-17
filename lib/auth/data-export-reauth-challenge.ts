/**
 * @fileoverview Signed step-up authentication challenge wrappers for personal
 * data exports.
 */

import { ACCOUNT_DELETION_REAUTH_WINDOW_MS } from './account-deletion-policy';
import {
  createSignedReauthChallenge,
  verifySignedReauthChallenge,
} from './signed-reauth-challenge';

export const DATA_EXPORT_REAUTH_CHALLENGE_COOKIE =
  'patriviz.data-export-reauth';
export const DATA_EXPORT_REAUTH_TOKEN_PARAM = 'token';

const DATA_EXPORT_REAUTH_CHALLENGE_ACTION = 'EXPORT_DATA';

/**
 * Creates a signed data-export reauthentication challenge value safe to store
 * in an httpOnly cookie.
 *
 * @param input Challenge token, initiating user, and server signing secret.
 * @returns Signed challenge string containing an expiring payload.
 */
export function createDataExportReauthChallenge(input: {
  secret: string;
  token: string;
  userId: string;
}) {
  return createSignedReauthChallenge({
    action: DATA_EXPORT_REAUTH_CHALLENGE_ACTION,
    maxAgeMs: ACCOUNT_DELETION_REAUTH_WINDOW_MS,
    secret: input.secret,
    token: input.token,
    userId: input.userId,
  });
}

/**
 * Verifies and parses a signed data-export reauthentication challenge.
 *
 * @param input Signed challenge, expected token, current user, and server
 * signing secret.
 * @returns True when the challenge is authentic, unexpired, and user-bound.
 */
export function verifyDataExportReauthChallenge(input: {
  challenge: string | null | undefined;
  expectedUserId: string;
  secret: string;
  token: string | null | undefined;
}) {
  return verifySignedReauthChallenge({
    action: DATA_EXPORT_REAUTH_CHALLENGE_ACTION,
    challenge: input.challenge,
    expectedUserId: input.expectedUserId,
    secret: input.secret,
    token: input.token,
  });
}
