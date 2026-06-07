/**
 * @fileoverview Signed step-up authentication challenge helpers for personal
 * data exports.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

import { ACCOUNT_DELETION_REAUTH_WINDOW_MS } from './account-deletion-policy';

type DataExportReauthChallengePayload = {
  action: typeof DATA_EXPORT_REAUTH_CHALLENGE_ACTION;
  expiresAt: number;
  token: string;
  userId: string;
};

export const DATA_EXPORT_REAUTH_CHALLENGE_COOKIE =
  'patriviz.data-export-reauth';
export const DATA_EXPORT_REAUTH_TOKEN_PARAM = 'token';

const DATA_EXPORT_REAUTH_CHALLENGE_ACTION = 'EXPORT_DATA';
const CHALLENGE_VERSION = 'v1';
const SIGNATURE_ALGORITHM = 'sha256';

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
  const payload: DataExportReauthChallengePayload = {
    action: DATA_EXPORT_REAUTH_CHALLENGE_ACTION,
    expiresAt: Date.now() + ACCOUNT_DELETION_REAUTH_WINDOW_MS,
    token: input.token,
    userId: input.userId,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    'base64url',
  );
  const signature = signChallengePayload(encodedPayload, input.secret);

  return `${CHALLENGE_VERSION}.${encodedPayload}.${signature}`;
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
  if (!input.challenge || !input.token) {
    return false;
  }

  const [version, encodedPayload, signature] = input.challenge.split('.');

  if (version !== CHALLENGE_VERSION || !encodedPayload || !signature) {
    return false;
  }

  const expectedSignature = signChallengePayload(encodedPayload, input.secret);

  if (!safeEqual(signature, expectedSignature)) {
    return false;
  }

  const payload = parseChallengePayload(encodedPayload);

  if (!payload) {
    return false;
  }

  return (
    payload.action === DATA_EXPORT_REAUTH_CHALLENGE_ACTION &&
    payload.expiresAt >= Date.now() &&
    payload.token === input.token &&
    payload.userId === input.expectedUserId
  );
}

function signChallengePayload(encodedPayload: string, secret: string) {
  return createHmac(SIGNATURE_ALGORITHM, secret)
    .update(encodedPayload)
    .digest('base64url');
}

function parseChallengePayload(encodedPayload: string) {
  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<DataExportReauthChallengePayload>;

    if (
      parsed.action !== DATA_EXPORT_REAUTH_CHALLENGE_ACTION ||
      typeof parsed.expiresAt !== 'number' ||
      typeof parsed.token !== 'string' ||
      typeof parsed.userId !== 'string'
    ) {
      return null;
    }

    return parsed as DataExportReauthChallengePayload;
  } catch {
    return null;
  }
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}
