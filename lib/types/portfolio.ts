/**
 * @fileoverview Shared portfolio domain types.
 */

import type {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';

export type PortfolioAccountKind =
  (typeof PORTFOLIO_ACCOUNT_KINDS)[keyof typeof PORTFOLIO_ACCOUNT_KINDS];

export type PortfolioPositionAssetType =
  (typeof PORTFOLIO_POSITION_ASSET_TYPES)[keyof typeof PORTFOLIO_POSITION_ASSET_TYPES];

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

export type PortfolioAccountDetail = PortfolioAccountSummary;

export type PortfolioPositionSummary = {
  assetType: PortfolioPositionAssetType;
  createdAt: Date;
  id: string;
  isin: string | null;
  label: string;
  quantity: string;
  symbol: string | null;
  updatedAt: Date;
};
