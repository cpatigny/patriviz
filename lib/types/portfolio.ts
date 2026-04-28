/**
 * @fileoverview Shared portfolio domain types.
 */

import type { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

export type PortfolioAccountKind =
  (typeof PORTFOLIO_ACCOUNT_KINDS)[keyof typeof PORTFOLIO_ACCOUNT_KINDS];

export type PortfolioAccountSummary = {
  createdAt: Date;
  currency: string;
  id: string;
  institution: string | null;
  isArchived: boolean;
  kind: PortfolioAccountKind;
  name: string;
  updatedAt: Date;
};
