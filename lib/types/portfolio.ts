/**
 * @fileoverview Shared portfolio domain types.
 */

import type {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';

export type PortfolioAccountKind =
  (typeof PORTFOLIO_ACCOUNT_KINDS)[keyof typeof PORTFOLIO_ACCOUNT_KINDS];

export type PortfolioPositionAssetType =
  (typeof PORTFOLIO_POSITION_ASSET_TYPES)[keyof typeof PORTFOLIO_POSITION_ASSET_TYPES];

export type PortfolioTransactionKind =
  (typeof PORTFOLIO_TRANSACTION_KINDS)[keyof typeof PORTFOLIO_TRANSACTION_KINDS];

export type PortfolioAccountTradeInputMode =
  (typeof PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES)[keyof typeof PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES];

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
  symbol: string | null;
  updatedAt: Date;
};

export type PortfolioPositionHoldingMetric = 'AMOUNT' | 'QUANTITY';

export type PortfolioPositionHoldingSummary = PortfolioPositionSummary & {
  holdingMetric: PortfolioPositionHoldingMetric;
  holdingValue: string;
};

export type PortfolioTransactionSummary = {
  amount: string;
  assetIsin: string | null;
  assetLabel: string | null;
  assetSymbol: string | null;
  assetType: PortfolioPositionAssetType | null;
  createdAt: Date;
  currency: string;
  description: string | null;
  executedAt: Date;
  feeAmount: string | null;
  id: string;
  kind: PortfolioTransactionKind;
  portfolioPositionId: string | null;
  quantity: string | null;
  unitPrice: string | null;
  updatedAt: Date;
};
