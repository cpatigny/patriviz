/**
 * @fileoverview Shared transaction rules that depend on the linked portfolio
 * position asset type.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_LABELS,
} from '@/lib/constants/portfolio';
import {
  isEmployeeSavingsPortfolioAccountKind,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';

const POSITION_INCOME_ASSET_TYPES = new Set<PortfolioPositionAssetType>([
  PORTFOLIO_POSITION_ASSET_TYPES.stock,
  PORTFOLIO_POSITION_ASSET_TYPES.etf,
  PORTFOLIO_POSITION_ASSET_TYPES.fund,
  PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
  PORTFOLIO_POSITION_ASSET_TYPES.sicav,
  PORTFOLIO_POSITION_ASSET_TYPES.fcp,
  PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
  PORTFOLIO_POSITION_ASSET_TYPES.cash,
  PORTFOLIO_POSITION_ASSET_TYPES.scpi,
  PORTFOLIO_POSITION_ASSET_TYPES.bond,
]);

/**
 * Returns whether one transaction kind is allowed for a concrete position
 * asset type.
 *
 * @param assetType Position asset type selected or loaded from persistence.
 * @param kind Transaction kind requested by the user.
 * @returns `true` when the operation is coherent for that asset family.
 */
export function isPortfolioPositionTransactionKindAllowedForAssetType(
  assetType: PortfolioPositionAssetType,
  kind: PortfolioTransactionKind,
) {
  if (kind !== PORTFOLIO_TRANSACTION_KINDS.dividend) {
    return true;
  }

  return POSITION_INCOME_ASSET_TYPES.has(assetType);
}

/**
 * Returns the user-facing label for a transaction kind, with income wording
 * adapted to the linked asset family.
 *
 * @param kind Transaction kind to display.
 * @param assetType Optional linked position asset type.
 * @returns French operation label.
 */
export function getPortfolioTransactionKindDisplayLabel(
  kind: PortfolioTransactionKind,
  assetType: PortfolioPositionAssetType | null = null,
  accountKind: PortfolioAccountKind | null = null,
): string {
  if (accountKind && isSingleBalancePortfolioAccountKind(accountKind)) {
    return getSingleBalanceTransactionKindDisplayLabel(kind, accountKind);
  }

  if (accountKind && isEmployeeSavingsPortfolioAccountKind(accountKind)) {
    return getEmployeeSavingsTransactionKindDisplayLabel(kind, assetType);
  }

  if (kind !== PORTFOLIO_TRANSACTION_KINDS.dividend) {
    return PORTFOLIO_TRANSACTION_KIND_LABELS[kind];
  }

  return getIncomeTransactionKindDisplayLabel(assetType);
}

function getIncomeTransactionKindDisplayLabel(
  assetType: PortfolioPositionAssetType | null,
) {
  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return 'Coupon';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Revenu SCPI';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
    return 'Intérêt';
  }

  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.fund ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.opcvm ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.sicav ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.fcp ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.euroFund
  ) {
    return 'Distribution';
  }

  return assetType ? 'Dividende' : 'Revenu';
}

function getSingleBalanceTransactionKindDisplayLabel(
  kind: PortfolioTransactionKind,
  accountKind: PortfolioAccountKind,
) {
  switch (kind) {
    case PORTFOLIO_TRANSACTION_KINDS.positionOpening:
      return accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit
        ? 'Versement initial'
        : 'Solde initial';
    case PORTFOLIO_TRANSACTION_KINDS.buy:
    case PORTFOLIO_TRANSACTION_KINDS.cashDeposit:
    case PORTFOLIO_TRANSACTION_KINDS.arbitrageIn:
      return 'Versement';
    case PORTFOLIO_TRANSACTION_KINDS.sell:
    case PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal:
    case PORTFOLIO_TRANSACTION_KINDS.arbitrageOut:
      return 'Retrait';
    case PORTFOLIO_TRANSACTION_KINDS.dividend:
      return 'Intérêt';
    case PORTFOLIO_TRANSACTION_KINDS.fee:
      return 'Frais';
  }
}

function getEmployeeSavingsTransactionKindDisplayLabel(
  kind: PortfolioTransactionKind,
  assetType: PortfolioPositionAssetType | null,
): string {
  switch (kind) {
    case PORTFOLIO_TRANSACTION_KINDS.positionOpening:
      return 'Position initiale';
    case PORTFOLIO_TRANSACTION_KINDS.buy:
      return 'Versement';
    case PORTFOLIO_TRANSACTION_KINDS.sell:
      return 'Déblocage';
    case PORTFOLIO_TRANSACTION_KINDS.arbitrageIn:
      return 'Arbitrage entrant';
    case PORTFOLIO_TRANSACTION_KINDS.arbitrageOut:
      return 'Arbitrage sortant';
    case PORTFOLIO_TRANSACTION_KINDS.cashDeposit:
      return 'Versement sur le plan';
    case PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal:
      return 'Retrait / déblocage';
    case PORTFOLIO_TRANSACTION_KINDS.dividend:
      return getPortfolioTransactionKindDisplayLabel(kind, assetType);
    case PORTFOLIO_TRANSACTION_KINDS.fee:
      return 'Frais du plan';
  }
}
