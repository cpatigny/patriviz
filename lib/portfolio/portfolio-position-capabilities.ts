/**
 * @fileoverview Shared rules describing how each portfolio position type is
 * tracked, valued, and displayed in a given account wrapper.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioPositionAssetType,
  PortfolioPositionHoldingMetric,
} from '@/lib/types/portfolio';

/**
 * Business capabilities used by validation, ledger calculations, and UI copy.
 */
export type PortfolioPositionCapabilities = {
  costBasisMethod: 'AVERAGE_UNIT_COST' | 'INVESTED_AMOUNT' | 'NONE';
  holdingLabel: string;
  holdingMetric: PortfolioPositionHoldingMetric;
  inputPlaceholder: string;
  inputStep: string;
  priceLabel: string | null;
  pricePlaceholder: string | null;
  priceStep: string | null;
  tradeInputMode: PortfolioAccountTradeInputMode;
};

const AMOUNT_BASED_CAPABILITIES: PortfolioPositionCapabilities = {
  costBasisMethod: 'INVESTED_AMOUNT',
  holdingLabel: 'Montant',
  holdingMetric: 'AMOUNT',
  inputPlaceholder: '500',
  inputStep: '0.01',
  priceLabel: null,
  pricePlaceholder: null,
  priceStep: null,
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
};

const SECURITY_CAPABILITIES: PortfolioPositionCapabilities = {
  costBasisMethod: 'AVERAGE_UNIT_COST',
  holdingLabel: 'Quantité de titres',
  holdingMetric: 'QUANTITY',
  inputPlaceholder: '2',
  inputStep: '1',
  priceLabel: 'Prix unitaire',
  pricePlaceholder: '512.30',
  priceStep: '0.01',
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
};

const SCPI_CAPABILITIES: PortfolioPositionCapabilities = {
  costBasisMethod: 'AVERAGE_UNIT_COST',
  holdingLabel: 'Nombre de parts',
  holdingMetric: 'QUANTITY',
  inputPlaceholder: '5',
  inputStep: '1',
  priceLabel: 'Prix par part',
  pricePlaceholder: '1135.00',
  priceStep: '0.01',
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
};

const BOND_CAPABILITIES: PortfolioPositionCapabilities = {
  costBasisMethod: 'AVERAGE_UNIT_COST',
  holdingLabel: "Nombre d'obligations",
  holdingMetric: 'QUANTITY',
  inputPlaceholder: '3',
  inputStep: '1',
  priceLabel: 'Prix par obligation',
  pricePlaceholder: '1000.00',
  priceStep: '0.01',
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
};

const CRYPTO_CAPABILITIES: PortfolioPositionCapabilities = {
  costBasisMethod: 'AVERAGE_UNIT_COST',
  holdingLabel: 'Quantité crypto',
  holdingMetric: 'QUANTITY',
  inputPlaceholder: '0.025',
  inputStep: 'any',
  priceLabel: 'Prix unitaire',
  pricePlaceholder: '84250.125',
  priceStep: 'any',
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity,
};

const NON_INVESTABLE_CAPABILITIES: PortfolioPositionCapabilities = {
  ...AMOUNT_BASED_CAPABILITIES,
  costBasisMethod: 'NONE',
};

const SECURITY_LIKE_ASSET_TYPES = new Set<PortfolioPositionAssetType>([
  PORTFOLIO_POSITION_ASSET_TYPES.stock,
  PORTFOLIO_POSITION_ASSET_TYPES.etf,
]);

const AMOUNT_LIKE_ASSET_TYPES = new Set<PortfolioPositionAssetType>([
  PORTFOLIO_POSITION_ASSET_TYPES.fund,
  PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
  PORTFOLIO_POSITION_ASSET_TYPES.sicav,
  PORTFOLIO_POSITION_ASSET_TYPES.fcp,
  PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
  PORTFOLIO_POSITION_ASSET_TYPES.other,
]);

/**
 * Returns the tracking capabilities for one position in a specific account.
 *
 * @param accountKind Account wrapper containing the position.
 * @param assetType Position asset type selected by the user.
 * @returns Capability object used as the source of truth for the position.
 */
export function getPortfolioPositionCapabilities(
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionAssetType,
): PortfolioPositionCapabilities {
  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
    return NON_INVESTABLE_CAPABILITIES;
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return AMOUNT_BASED_CAPABILITIES;
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return CRYPTO_CAPABILITIES;
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return SCPI_CAPABILITIES;
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return BOND_CAPABILITIES;
  }

  if (SECURITY_LIKE_ASSET_TYPES.has(assetType)) {
    return SECURITY_CAPABILITIES;
  }

  if (AMOUNT_LIKE_ASSET_TYPES.has(assetType)) {
    return AMOUNT_BASED_CAPABILITIES;
  }

  return AMOUNT_BASED_CAPABILITIES;
}

/**
 * Returns the default trade input mode used before a position has been chosen.
 *
 * @param accountKind Account wrapper selected in the form.
 * @returns Conservative default input mode for the account.
 */
export function getDefaultPortfolioAccountTradeInputMode(
  accountKind: PortfolioAccountKind,
): PortfolioAccountTradeInputMode {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly;
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity;
  }

  return PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity;
}
