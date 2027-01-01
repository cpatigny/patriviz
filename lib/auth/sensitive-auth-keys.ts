/**
 * @fileoverview Privacy-preserving Redis key construction for step-up auth.
 */

import { createHash } from 'node:crypto';

const SENSITIVE_AUTH_KEY_NAMESPACE = 'patriviz';
const SENSITIVE_AUTH_KEY_VERSION = 'v2';
const UNKNOWN_ENVIRONMENT = 'unknown';

/**
 * Builds a privacy-preserving Redis key for one user's step-up marker.
 *
 * @param input User id, purpose, current session token and optional test environment.
 * @returns Redis key scoped by app, environment, version, and hashed session and user identity.
 */
export function createSensitiveAuthRedisKey(input: {
  environment?: string | undefined;
  purpose: string;
  userId: string;
  sessionToken: string;
}) {
  const environment = sanitizeSensitiveAuthKeySegment(
    input.environment ?? getSensitiveAuthEnvironment(),
  );
  const purpose = sanitizeSensitiveAuthKeySegment(input.purpose);
  const userHash = createHash('sha256')
    .update(JSON.stringify([input.userId, input.sessionToken]))
    .digest('hex');

  return `${SENSITIVE_AUTH_KEY_NAMESPACE}:${environment}:sensitive-auth:${SENSITIVE_AUTH_KEY_VERSION}:${purpose}:${userHash}`;
}

function getSensitiveAuthEnvironment() {
  return process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? UNKNOWN_ENVIRONMENT;
}

function sanitizeSensitiveAuthKeySegment(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');

  return normalized || UNKNOWN_ENVIRONMENT;
}
