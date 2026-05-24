/**
 * @fileoverview Builders for portfolio transaction repository payloads.
 */

import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioPositionAssetType,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';

import {
  getDefaultPortfolioAccountTradeInputMode,
  getPortfolioPositionCapabilities,
} from './portfolio-position-capabilities';
import type { PersistPortfolioTransactionInput } from './portfolio-transactions';

export type PortfolioTransactionPersistencePosition = {
  assetType: PortfolioPositionAssetType;
  id: string;
  isin: string | null;
  label: string | null;
  symbol: string | null;
} | null;

export type NormalizedPortfolioTransactionPersistencePayload = {
  amount: string;
  executedAt: Date;
  feeAmount: string | null;
  positionId: string | null;
  quantity: string | null;
  unitPrice: string | null;
};

/**
 * Converts one normalized transaction payload into the persistence contract
 * expected by the repository layer.
 */
export function buildPersistPortfolioTransactionInput({
  accountKind,
  description,
  kind,
  linkedPosition,
  normalizedInput,
  portfolioAccountId,
  profileId,
}: {
  accountKind: PortfolioAccountKind;
  description: string | null;
  kind: PortfolioTransactionKind;
  linkedPosition: PortfolioTransactionPersistencePosition;
  normalizedInput: NormalizedPortfolioTransactionPersistencePayload;
  portfolioAccountId: string;
  profileId: string;
}): PersistPortfolioTransactionInput {
  const positionMetadata = getPersistPositionMetadata(linkedPosition);
  const tradeFields = getPersistTradeFields(
    accountKind,
    positionMetadata.assetType,
    normalizedInput,
  );

  return {
    portfolioAccountId,
    portfolioPositionId: positionMetadata.id,
    kind,
    amount: normalizedInput.amount,
    currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
    description,
    executedAt: normalizedInput.executedAt,
    assetType: positionMetadata.assetType,
    assetLabel: positionMetadata.label,
    assetSymbol: positionMetadata.symbol,
    assetIsin: positionMetadata.isin,
    profileId,
    quantity: tradeFields.quantity,
    unitPrice: tradeFields.unitPrice,
    feeAmount: normalizedInput.feeAmount,
  };
}

function getPersistPositionMetadata(
  linkedPosition: PortfolioTransactionPersistencePosition,
) {
  return {
    assetType: linkedPosition?.assetType ?? null,
    id: linkedPosition?.id ?? null,
    isin: linkedPosition?.isin ?? null,
    label: linkedPosition?.label ?? null,
    symbol: linkedPosition?.symbol ?? null,
  };
}

/**
 * Drops quantity and unit price for amount-only account kinds such as
 * assurance-vie.
 */
function getPersistTradeFields(
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionAssetType | null,
  normalizedInput: NormalizedPortfolioTransactionPersistencePayload,
) {
  return getPortfolioPositionTradeInputMode(accountKind, assetType) ===
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
    ? { quantity: null, unitPrice: null }
    : {
        quantity: normalizedInput.quantity,
        unitPrice: normalizedInput.unitPrice,
      };
}

/**
 * Resolves the trade input mode associated with one account kind.
 */
export function getPortfolioPositionTradeInputMode(
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionAssetType | null,
): PortfolioAccountTradeInputMode {
  return assetType
    ? getPortfolioPositionCapabilities(accountKind, assetType).tradeInputMode
    : getDefaultPortfolioAccountTradeInputMode(accountKind);
}
