/**
 * @fileoverview Technical anti-abuse ceilings for portfolio data volume.
 */

export const PORTFOLIO_SAFETY_CAPS = {
  portfolioAccounts: 100,
  positions: 5_000,
  taxHistoryEntries: 5_000,
  transactions: 50_000,
  valuations: 100_000,
} as const;
