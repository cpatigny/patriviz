/**
 * @fileoverview Privacy-preserving Redis key construction for application
 * caches.
 */

import { createHash } from 'node:crypto';

const CACHE_KEY_NAMESPACE = 'patriviz';
const CACHE_KEY_VERSION = 'v1';
const UNKNOWN_ENVIRONMENT = 'unknown';

/**
 * Supported cache scopes. Scopes keep unrelated payload families easy to
 * inspect and invalidate in Redis.
 */
export const CACHE_SCOPES = {
  account: 'account',
  dashboard: 'dashboard',
} as const;

export type CacheScope = (typeof CACHE_SCOPES)[keyof typeof CACHE_SCOPES];

/**
 * Returns the Redis environment segment used for cache key isolation.
 *
 * @param env Environment-like values used to derive the deployment segment.
 * @returns Normalized environment label.
 */
export function getCacheEnvironment(
  env: {
    NODE_ENV?: string | undefined;
    VERCEL_ENV?: string | undefined;
  } = process.env,
) {
  return sanitizeCacheKeySegment(
    env.VERCEL_ENV ?? env.NODE_ENV ?? UNKNOWN_ENVIRONMENT,
  );
}

/**
 * Hashes an identifier before it is included in cache keys or logs.
 *
 * @param value Raw profile/account/cache identifier.
 * @returns SHA-256 hex digest.
 */
export function hashCacheIdentifier(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * Builds a Redis key for one cache entry without exposing raw profile or
 * account identifiers.
 *
 * @param input Cache scope, logical name, raw parts, and optional environment.
 * @returns Redis key scoped by app, environment, cache version, and hash.
 */
export function createCacheRedisKey(input: {
  environment?: string | undefined;
  name: string;
  parts: readonly string[];
  scope: CacheScope;
}) {
  const environment = input.environment
    ? sanitizeCacheKeySegment(input.environment)
    : getCacheEnvironment();
  const name = sanitizeCacheKeySegment(input.name);
  const material = [input.scope, name, ...input.parts].join(':');
  const materialHash = hashCacheIdentifier(material);

  return `${CACHE_KEY_NAMESPACE}:${environment}:cache:${CACHE_KEY_VERSION}:${input.scope}:${name}:${materialHash}`;
}

/**
 * Builds the Redis key prefix for one cache scope and logical cache name.
 *
 * @param input Cache scope, logical name, and optional environment.
 * @returns Prefix suitable for scan-style invalidation.
 */
export function createCacheRedisKeyPrefix(input: {
  environment?: string | undefined;
  name: string;
  scope: CacheScope;
}) {
  const environment = input.environment
    ? sanitizeCacheKeySegment(input.environment)
    : getCacheEnvironment();
  const name = sanitizeCacheKeySegment(input.name);

  return `${CACHE_KEY_NAMESPACE}:${environment}:cache:${CACHE_KEY_VERSION}:${input.scope}:${name}:`;
}

function sanitizeCacheKeySegment(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');

  return normalized || UNKNOWN_ENVIRONMENT;
}
