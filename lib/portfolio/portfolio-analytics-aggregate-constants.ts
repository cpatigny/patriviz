/**
 * @fileoverview Shared constants for persisted portfolio analytics aggregates.
 */

export const PORTFOLIO_ANALYTICS_AGGREGATE_VERSION = 7;

export const PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES = {
  failed: 'FAILED',
  fresh: 'FRESH',
  stale: 'STALE',
} as const;

export type PortfolioAnalyticsAggregateStatus =
  (typeof PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES)[keyof typeof PORTFOLIO_ANALYTICS_AGGREGATE_STATUSES];

export const PORTFOLIO_ANALYTICS_TIMELINE_KINDS = {
  investmentValue: 'INVESTMENT_VALUE',
  wealth: 'WEALTH',
} as const;

export type PortfolioAnalyticsTimelineKind =
  (typeof PORTFOLIO_ANALYTICS_TIMELINE_KINDS)[keyof typeof PORTFOLIO_ANALYTICS_TIMELINE_KINDS];

export const PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES = {
  allTime: 'ALL_TIME',
  daily: 'DAILY',
  monthly: 'MONTHLY',
  yearly: 'YEARLY',
} as const;

export type PortfolioAnalyticsTimelineGranularity =
  (typeof PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES)[keyof typeof PORTFOLIO_ANALYTICS_TIMELINE_GRANULARITIES];

export const PORTFOLIO_ANALYTICS_TIMELINE_ALL_TIME_PERIOD_KEY = 'ALL';
