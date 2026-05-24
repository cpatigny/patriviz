/**
 * @fileoverview Privacy-preserving Redis key construction for step-up auth.
 */

import { createHash } from 'node:crypto';

const SENSITIVE_AUTH_KEY_NAMESPACE = 'patriviz';
const SENSITIVE_AUTH_KEY_VERSION = 'v1';
const UNKNOWN_ENVIRONMENT = 'unknown';

/**
 * Builds a privacy-preserving Redis key for one user's step-up marker.
 *
 * @param input User id and optional environment override for tests.
 * @returns Redis key scoped by app, environment, version, and hashed user id.
 */
export function createSensitiveAuthRedisKey(input: {
  environment?: string | undefined;
  purpose: string;
  userId: string;
}) {
  const environment = sanitizeSensitiveAuthKeySegment(
    input.environment ?? getSensitiveAuthEnvironment(),
  );
  const purpose = sanitizeSensitiveAuthKeySegment(input.purpose);
  const userHash = createHash('sha256').update(input.userId).digest('hex');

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
