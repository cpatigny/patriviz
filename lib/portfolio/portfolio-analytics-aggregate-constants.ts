/**
 * @fileoverview Shared constants for persisted portfolio analytics aggregates.
 */

export const PORTFOLIO_ANALYTICS_AGGREGATE_VERSION = 1;

export const PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES = {
  failed: 'FAILED',
  fresh: 'FRESH',
  stale: 'STALE',
} as const;

export type PortfolioAnalyticsAggregateStatus =
  (typeof PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES)[keyof typeof PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES];
