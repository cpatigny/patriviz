/**
 * @fileoverview Shared HMAC-signed reauthentication challenge primitives for
 * sensitive account and admin flows.
 */

import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

type SignedReauthChallengePayload<TAction extends string> = {
  action: TAction;
  expiresAt: number;
  token: string;
  userId: string;
};

const CHALLENGE_VERSION = 'v1';
const SIGNATURE_ALGORITHM = 'sha256';

/**
 * Creates a signed reauthentication challenge value safe to store in an
 * httpOnly cookie.
 *
 * @param input Challenge action, lifetime, token, user, and signing secret.
 * @returns Signed challenge string containing an expiring user-bound payload.
 */
export function createSignedReauthChallenge<TAction extends string>(input: {
  action: TAction;
  maxAgeMs: number;
  secret: string;
  token: string;
  userId: string;
}) {
  const payload: SignedReauthChallengePayload<TAction> = {
    action: input.action,
    expiresAt: Date.now() + input.maxAgeMs,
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
 * Verifies a signed reauthentication challenge against the expected action,
 * token, user, and server secret.
 *
 * @param input Signed challenge and expected challenge attributes.
 * @returns True when the challenge is authentic, unexpired, and user-bound.
 */
export function verifySignedReauthChallenge<TAction extends string>(input: {
  action: TAction;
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
    payload.action === input.action &&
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
    ) as Partial<SignedReauthChallengePayload<string>>;

    if (
      typeof parsed.action !== 'string' ||
      typeof parsed.expiresAt !== 'number' ||
      typeof parsed.token !== 'string' ||
      typeof parsed.userId !== 'string'
    ) {
      return null;
    }

    return parsed as SignedReauthChallengePayload<string>;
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
