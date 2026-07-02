/**
 * @fileoverview Shared rules describing how each portfolio position type is
 * tracked, valued, and displayed in a given account wrapper.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import { getPortfolioAccountTradeInputMode } from '@/lib/portfolio/portfolio-account-behavior';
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
  valuationBasisLabel: string;
  valuationDescription: string;
  valuationLabel: string;
  valuationPlaceholder: string;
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
  valuationBasisLabel: 'Valeur actuelle totale du support',
  valuationDescription:
    'Saisissez la valeur actuelle totale du support, pas le montant du dernier versement.',
  valuationLabel: 'Valeur actuelle du support',
  valuationPlaceholder: '500',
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
  valuationBasisLabel: 'Valeur de marché totale',
  valuationDescription:
    "Saisissez la valeur de marché totale de la ligne, pas le prix d'un titre.",
  valuationLabel: 'Valeur totale de la ligne',
  valuationPlaceholder: '1024.60',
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
  valuationBasisLabel: 'Valeur totale des parts',
  valuationDescription:
    'Saisissez la valeur totale des parts. Le prix de retrait est généralement la référence prudente pour une SCPI, sauf si votre relevé utilise une autre convention.',
  valuationLabel: 'Valeur totale des parts',
  valuationPlaceholder: '5675',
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
  valuationBasisLabel: 'Valeur de marché hors coupon couru',
  valuationDescription:
    'Saisissez la valeur de marché de la ligne, pas le nominal, le coupon annuel ni le coupon couru.',
  valuationLabel: 'Valeur de marché de la ligne',
  valuationPlaceholder: '2500',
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
  valuationBasisLabel: 'Contre-valeur totale en euros',
  valuationDescription:
    "Saisissez la contre-valeur totale en euros, pas le prix d'un token.",
  valuationLabel: 'Valeur totale du support',
  valuationPlaceholder: '6400',
};

const NON_INVESTABLE_CAPABILITIES: PortfolioPositionCapabilities = {
  ...AMOUNT_BASED_CAPABILITIES,
  costBasisMethod: 'NONE',
  valuationDescription:
    'Le solde espèces du compte est déjà déduit des opérations. Valorisez seulement une poche de liquidités que vous suivez volontairement comme support.',
  valuationLabel: 'Poche de liquidités manuelle',
  valuationPlaceholder: '800',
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

const RETIREMENT_AND_EMPLOYEE_SAVINGS_ASSET_TYPES = [
  PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
  PORTFOLIO_POSITION_ASSET_TYPES.fund,
  PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
  PORTFOLIO_POSITION_ASSET_TYPES.sicav,
  PORTFOLIO_POSITION_ASSET_TYPES.fcp,
  PORTFOLIO_POSITION_ASSET_TYPES.etf,
  PORTFOLIO_POSITION_ASSET_TYPES.scpi,
  PORTFOLIO_POSITION_ASSET_TYPES.other,
] as const;

const EMPLOYEE_SAVINGS_ASSET_TYPES = [
  PORTFOLIO_POSITION_ASSET_TYPES.fund,
  PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
  PORTFOLIO_POSITION_ASSET_TYPES.sicav,
  PORTFOLIO_POSITION_ASSET_TYPES.fcp,
  PORTFOLIO_POSITION_ASSET_TYPES.etf,
  PORTFOLIO_POSITION_ASSET_TYPES.scpi,
  PORTFOLIO_POSITION_ASSET_TYPES.other,
  PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
] as const;

const BANK_SAVINGS_ASSET_TYPES = [
  PORTFOLIO_POSITION_ASSET_TYPES.cash,
  PORTFOLIO_POSITION_ASSET_TYPES.other,
] as const;

const PORTFOLIO_ACCOUNT_KIND_POSITION_ASSET_TYPES = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: [
    PORTFOLIO_POSITION_ASSET_TYPES.etf,
    PORTFOLIO_POSITION_ASSET_TYPES.stock,
    PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
    PORTFOLIO_POSITION_ASSET_TYPES.sicav,
    PORTFOLIO_POSITION_ASSET_TYPES.fcp,
    PORTFOLIO_POSITION_ASSET_TYPES.fund,
    PORTFOLIO_POSITION_ASSET_TYPES.other,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]: [
    PORTFOLIO_POSITION_ASSET_TYPES.etf,
    PORTFOLIO_POSITION_ASSET_TYPES.stock,
    PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
    PORTFOLIO_POSITION_ASSET_TYPES.sicav,
    PORTFOLIO_POSITION_ASSET_TYPES.fcp,
    PORTFOLIO_POSITION_ASSET_TYPES.fund,
    PORTFOLIO_POSITION_ASSET_TYPES.other,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: [
    ...RETIREMENT_AND_EMPLOYEE_SAVINGS_ASSET_TYPES,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: [
    PORTFOLIO_POSITION_ASSET_TYPES.stock,
    PORTFOLIO_POSITION_ASSET_TYPES.etf,
    PORTFOLIO_POSITION_ASSET_TYPES.fund,
    PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
    PORTFOLIO_POSITION_ASSET_TYPES.sicav,
    PORTFOLIO_POSITION_ASSET_TYPES.fcp,
    PORTFOLIO_POSITION_ASSET_TYPES.scpi,
    PORTFOLIO_POSITION_ASSET_TYPES.bond,
    PORTFOLIO_POSITION_ASSET_TYPES.other,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: [PORTFOLIO_POSITION_ASSET_TYPES.crypto],
  [PORTFOLIO_ACCOUNT_KINDS.per]: [
    ...RETIREMENT_AND_EMPLOYEE_SAVINGS_ASSET_TYPES,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.pee]: [...EMPLOYEE_SAVINGS_ASSET_TYPES],
  [PORTFOLIO_ACCOUNT_KINDS.perco]: [...EMPLOYEE_SAVINGS_ASSET_TYPES],
  [PORTFOLIO_ACCOUNT_KINDS.livretA]: [...BANK_SAVINGS_ASSET_TYPES],
  [PORTFOLIO_ACCOUNT_KINDS.ldds]: [...BANK_SAVINGS_ASSET_TYPES],
  [PORTFOLIO_ACCOUNT_KINDS.lep]: [...BANK_SAVINGS_ASSET_TYPES],
  [PORTFOLIO_ACCOUNT_KINDS.pel]: [...BANK_SAVINGS_ASSET_TYPES],
  [PORTFOLIO_ACCOUNT_KINDS.cel]: [...BANK_SAVINGS_ASSET_TYPES],
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: [...BANK_SAVINGS_ASSET_TYPES],
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: [...BANK_SAVINGS_ASSET_TYPES],
} as const satisfies Record<
  PortfolioAccountKind,
  readonly PortfolioPositionAssetType[]
>;

/**
 * Returns the position asset types that are coherent for one French account
 * wrapper.
 *
 * @param accountKind Account wrapper selected by the user.
 * @returns Ordered asset types that can be created inside the account.
 */
export function getPortfolioAccountAllowedPositionAssetTypes(
  accountKind: PortfolioAccountKind,
): readonly PortfolioPositionAssetType[] {
  return PORTFOLIO_ACCOUNT_KIND_POSITION_ASSET_TYPES[accountKind];
}

/**
 * Returns the first allowed position asset type for one account kind.
 *
 * @param accountKind Account wrapper selected by the user.
 * @returns Default asset type used by creation forms.
 */
export function getDefaultPortfolioPositionAssetTypeForAccountKind(
  accountKind: PortfolioAccountKind,
): PortfolioPositionAssetType {
  return getPortfolioAccountAllowedPositionAssetTypes(
    accountKind,
  )[0] as PortfolioPositionAssetType;
}

/**
 * Checks whether one position type can be tracked inside an account wrapper.
 *
 * @param accountKind Account wrapper containing the position.
 * @param assetType Position asset type to validate.
 * @returns True when the type is allowed for the account kind.
 */
export function isPortfolioPositionAssetTypeAllowedForAccountKind(
  accountKind: PortfolioAccountKind,
  assetType: PortfolioPositionAssetType,
) {
  return getPortfolioAccountAllowedPositionAssetTypes(accountKind).includes(
    assetType,
  );
}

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

  if (isAmountOnlyAccountKind(accountKind)) {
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
  if (isAmountOnlyAccountKind(accountKind)) {
    return PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly;
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity;
  }

  return PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity;
}

function isAmountOnlyAccountKind(accountKind: PortfolioAccountKind) {
  return (
    getPortfolioAccountTradeInputMode(accountKind) ===
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
  );
}
