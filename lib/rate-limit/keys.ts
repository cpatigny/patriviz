/**
 * @fileoverview Privacy-preserving Redis key construction for rate limits.
 */

import { createHash } from 'node:crypto';

import type { RateLimitPolicyName } from './policies';

const RATE_LIMIT_KEY_VERSION = 'v1';
const RATE_LIMIT_KEY_NAMESPACE = 'patriviz';
const UNKNOWN_ENVIRONMENT = 'unknown';

/**
 * Returns a stable non-secret environment segment for Redis key isolation.
 *
 * @param env Environment-like values used to derive the deployment segment.
 * @returns Normalized environment label.
 */
export function getRateLimitEnvironment(
  env: {
    NODE_ENV?: string | undefined;
    VERCEL_ENV?: string | undefined;
  } = process.env,
) {
  return sanitizeKeySegment(
    env.VERCEL_ENV ?? env.NODE_ENV ?? UNKNOWN_ENVIRONMENT,
  );
}

/**
 * Hashes an actor identifier before it is used in keys or logs.
 *
 * @param actor Raw identifier such as an IP, user id, or profile id.
 * @returns SHA-256 hex digest.
 */
export function hashRateLimitActor(actor: string) {
  return createHash('sha256').update(actor).digest('hex');
}

/**
 * Builds a Redis key for one policy and actor without exposing raw identifiers.
 *
 * @param input Policy, actor, and optional environment override.
 * @returns Redis key scoped by app, environment, version, policy, and actor.
 */
export function createRateLimitRedisKey(input: {
  actor: string;
  environment?: string | undefined;
  policyName: RateLimitPolicyName;
}) {
  const environment = input.environment
    ? sanitizeKeySegment(input.environment)
    : getRateLimitEnvironment();
  const actorHash = hashRateLimitActor(input.actor);

  return `${RATE_LIMIT_KEY_NAMESPACE}:${environment}:rate-limit:${RATE_LIMIT_KEY_VERSION}:${input.policyName}:${actorHash}`;
}

function sanitizeKeySegment(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');

  return normalized || UNKNOWN_ENVIRONMENT;
}
