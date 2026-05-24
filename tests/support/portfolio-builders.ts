/**
 * @fileoverview Shared portfolio domain builders for unit tests.
 */

import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

const DEFAULT_DATE = new Date('2026-01-01T00:00:00.000Z');

/**
 * Creates a minimal portfolio position summary.
 *
 * @param overrides - Field overrides for the generated position.
 * @returns Portfolio position summary fixture.
 */
export function createPortfolioPositionSummary(
  overrides: Partial<PortfolioPositionSummary> = {},
): PortfolioPositionSummary {
  const id = overrides.id ?? 'position-1';

  return {
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    bondCouponRate: null,
    bondIssuer: null,
    bondMaturityDate: null,
    bondNominalValue: null,
    createdAt: DEFAULT_DATE,
    cryptoCustody: null,
    cryptoNetwork: null,
    fundProvider: null,
    fundShareClass: null,
    isin: null,
    isArchived: false,
    scpiSharePrice: null,
    scpiWithdrawalPrice: null,
    symbol: null,
    updatedAt: DEFAULT_DATE,
    ...overrides,
    id,
    label: overrides.label ?? id,
  };
}

/**
 * Creates a minimal portfolio transaction summary.
 *
 * @param overrides - Field overrides for the generated transaction.
 * @returns Portfolio transaction summary fixture.
 */
export function createPortfolioTransactionSummary(
  overrides: Partial<PortfolioTransactionSummary> = {},
): PortfolioTransactionSummary {
  const executedAt = overrides.executedAt ?? DEFAULT_DATE;

  return {
    amount: '0.00',
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: null,
    createdAt: executedAt,
    currency: 'EUR',
    description: null,
    executedAt,
    feeAmount: null,
    id: 'transaction-1',
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    portfolioPositionId: null,
    quantity: null,
    transactionGroupId: null,
    unitPrice: null,
    updatedAt: executedAt,
    ...overrides,
  };
}

/**
 * Creates a minimal portfolio valuation snapshot summary.
 *
 * @param overrides - Field overrides for the generated valuation snapshot.
 * @returns Portfolio valuation snapshot summary fixture.
 */
export function createPortfolioValuationSnapshotSummary(
  overrides: Partial<PortfolioValuationSnapshotSummary> = {},
): PortfolioValuationSnapshotSummary {
  const valuedAt = overrides.valuedAt ?? new Date('2026-05-10T00:00:00.000Z');
  const portfolioPositionId = overrides.portfolioPositionId ?? 'position-1';

  return {
    createdAt: valuedAt,
    id: 'snapshot-1',
    portfolioPositionId,
    positionAssetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    positionLabel: portfolioPositionId,
    positionSymbol: null,
    source: PORTFOLIO_VALUATION_SOURCES.manual,
    updatedAt: valuedAt,
    valuedAt,
    value: '0.00',
    ...overrides,
  };
}

/**
 * Creates a minimal portfolio tax lot summary.
 *
 * @param overrides - Field overrides for the generated tax lot.
 * @returns Portfolio tax lot summary fixture.
 */
export function createPortfolioTaxLotSummary(
  overrides: Partial<PortfolioTaxLotSummary> = {},
): PortfolioTaxLotSummary {
  return {
    acquiredAt: DEFAULT_DATE,
    amount: null,
    availableAt: null,
    costBasisAmount: null,
    createdAt: DEFAULT_DATE,
    currency: 'EUR',
    disposedAt: null,
    feeAmount: null,
    id: 'tax-lot-1',
    kind: 'SECURITY_ACQUISITION',
    notes: null,
    portfolioAccountId: 'account-1',
    portfolioPositionId: 'position-1',
    productType: 'SECURITY',
    quantity: null,
    socialContributionsPaidAmount: null,
    sourceImportRowId: null,
    sourceTransactionId: null,
    taxableProductAmount: null,
    taxRegime: 'CAPITAL_GAINS',
    unitPrice: null,
    updatedAt: DEFAULT_DATE,
    ...overrides,
  };
}
