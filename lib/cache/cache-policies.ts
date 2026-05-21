/**
 * @fileoverview Cache TTL policy constants for Redis-backed application
 * caches.
 */

export const CACHE_TTL_SECONDS = {
  accountAggregate: 60,
  dashboardAggregate: 60,
} as const;

export type CacheTtlName = keyof typeof CACHE_TTL_SECONDS;
