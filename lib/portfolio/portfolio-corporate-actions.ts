/**
 * @fileoverview Domain validation contracts for portfolio splits and reverse
 * splits.
 */

import {
  PORTFOLIO_CORPORATE_ACTION_KINDS,
  PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES,
  PORTFOLIO_CORPORATE_ACTION_SOURCES,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioCorporateActionKind,
  PortfolioCorporateActionQuantitySource,
  PortfolioCorporateActionSource,
  PortfolioPositionAssetType,
} from '@/lib/types/portfolio';
import { calculatePortfolioCorporateActionQuantity } from './portfolio-corporate-action-math';

export const PORTFOLIO_CORPORATE_ACTION_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  invalidDate: 'INVALID_DATE',
  invalidHistory: 'INVALID_HISTORY',
  invalidCashInLieu: 'INVALID_CASH_IN_LIEU',
  invalidRatio: 'INVALID_RATIO',
  notFound: 'NOT_FOUND',
  positionNotEligible: 'POSITION_NOT_ELIGIBLE',
  positionNotFound: 'POSITION_NOT_FOUND',
} as const;

export type PortfolioCorporateActionErrorCode =
  (typeof PORTFOLIO_CORPORATE_ACTION_ERRORS)[keyof typeof PORTFOLIO_CORPORATE_ACTION_ERRORS];

export type PersistPortfolioCorporateActionInput = {
  /** Net cash compensation received for a fractional unit not delivered. */
  cashInLieuAmount: string | null;
  description: string | null;
  effectiveAt: Date;
  externalId: string | null;
  intradayOrder: number;
  kind: PortfolioCorporateActionKind;
  portfolioAccountId: string;
  portfolioPositionId: string;
  profileId: string;
  ratioDenominator: number;
  ratioNumerator: number;
  resultingQuantity: string | null;
  source: PortfolioCorporateActionSource;
};

export type NormalizedPortfolioCorporateActionInput = Omit<
  PersistPortfolioCorporateActionInput,
  'resultingQuantity'
> & {
  resultingQuantity: string;
  resultingQuantitySource: PortfolioCorporateActionQuantitySource;
};

/** Checks whether splits are enabled for a position type in V1. */
export function isPortfolioCorporateActionAssetTypeEligible(
  assetType: PortfolioPositionAssetType,
) {
  return (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf
  );
}

/** Validates the semantic direction of one split ratio. */
export function isPortfolioCorporateActionRatioValid(
  kind: PortfolioCorporateActionKind,
  numerator: number,
  denominator: number,
) {
  if (
    !Number.isSafeInteger(numerator) ||
    !Number.isSafeInteger(denominator) ||
    numerator <= 0 ||
    denominator <= 0 ||
    numerator === denominator
  ) {
    return false;
  }

  return kind === PORTFOLIO_CORPORATE_ACTION_KINDS.split
    ? numerator > denominator
    : numerator < denominator;
}

/** Resolves a reported or calculated result at the action's ledger point. */
export function resolvePortfolioCorporateActionResultingQuantity(
  quantityBefore: string,
  input: Pick<
    PersistPortfolioCorporateActionInput,
    'ratioDenominator' | 'ratioNumerator' | 'resultingQuantity'
  >,
) {
  if (input.resultingQuantity !== null) {
    return {
      quantity: input.resultingQuantity,
      source: PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.reported,
    } as const;
  }

  return {
    quantity: calculatePortfolioCorporateActionQuantity(
      quantityBefore,
      input.ratioNumerator,
      input.ratioDenominator,
    ),
    source: PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES.calculated,
  } as const;
}

/** Returns the default source for manually submitted actions. */
export function getManualPortfolioCorporateActionSource() {
  return PORTFOLIO_CORPORATE_ACTION_SOURCES.manual;
}
