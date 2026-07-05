/**
 * @fileoverview Account-kind behavior policy shared by portfolio domain
 * services and account-detail UI components.
 */

import {
  PORTFOLIO_ACCOUNT_CATEGORIES,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountCategory,
  PortfolioAccountKind,
  PortfolioAccountTradeInputMode,
  PortfolioAccountValuationFamily,
} from '@/lib/types/portfolio';

/**
 * Stable presentation family used by account-detail screens to choose
 * product-specific wording without duplicating account-kind checks.
 */
export type PortfolioAccountPresentationFamily =
  | 'balance'
  | 'position'
  | 'support';

/**
 * Account-kind behavior that must stay aligned across domain validation,
 * calculations, and UI copy.
 */
export type PortfolioAccountBehavior = {
  canCreateManualPosition: boolean;
  category: PortfolioAccountCategory;
  presentationFamily: PortfolioAccountPresentationFamily;
  singleBalance: boolean;
  tradeInputMode: PortfolioAccountTradeInputMode;
  valuationFamily: PortfolioAccountValuationFamily;
};

const INVESTMENT_SECURITY_BEHAVIOR: PortfolioAccountBehavior = {
  canCreateManualPosition: true,
  category: PORTFOLIO_ACCOUNT_CATEGORIES.investment,
  presentationFamily: 'position',
  singleBalance: false,
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
  valuationFamily: 'POSITION',
};

const INVESTMENT_AMOUNT_BEHAVIOR: PortfolioAccountBehavior = {
  canCreateManualPosition: true,
  category: PORTFOLIO_ACCOUNT_CATEGORIES.investment,
  presentationFamily: 'support',
  singleBalance: false,
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
  valuationFamily: 'SUPPORT',
};

const EMPLOYEE_SAVINGS_BEHAVIOR: PortfolioAccountBehavior = {
  canCreateManualPosition: true,
  category: PORTFOLIO_ACCOUNT_CATEGORIES.employeeSavings,
  presentationFamily: 'support',
  singleBalance: false,
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
  valuationFamily: 'SUPPORT',
};

const BANK_SAVINGS_BEHAVIOR: PortfolioAccountBehavior = {
  canCreateManualPosition: false,
  category: PORTFOLIO_ACCOUNT_CATEGORIES.bankSavings,
  presentationFamily: 'balance',
  singleBalance: true,
  tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
  valuationFamily: 'BALANCE',
};

const PORTFOLIO_ACCOUNT_BEHAVIORS = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: INVESTMENT_SECURITY_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]: INVESTMENT_SECURITY_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: INVESTMENT_AMOUNT_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: INVESTMENT_SECURITY_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: {
    canCreateManualPosition: true,
    category: PORTFOLIO_ACCOUNT_CATEGORIES.crypto,
    presentationFamily: 'position',
    singleBalance: false,
    tradeInputMode: PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity,
    valuationFamily: 'POSITION',
  },
  [PORTFOLIO_ACCOUNT_KINDS.per]: INVESTMENT_AMOUNT_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.pee]: EMPLOYEE_SAVINGS_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.perco]: EMPLOYEE_SAVINGS_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.livretA]: BANK_SAVINGS_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.ldds]: BANK_SAVINGS_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.lep]: BANK_SAVINGS_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.pel]: BANK_SAVINGS_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.cel]: BANK_SAVINGS_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: BANK_SAVINGS_BEHAVIOR,
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: BANK_SAVINGS_BEHAVIOR,
} as const satisfies Record<PortfolioAccountKind, PortfolioAccountBehavior>;

/**
 * Returns the shared behavior policy for one account kind.
 *
 * @param accountKind Account wrapper selected by the user.
 * @returns Domain and presentation behavior for the account kind.
 */
export function getPortfolioAccountBehavior(accountKind: PortfolioAccountKind) {
  return PORTFOLIO_ACCOUNT_BEHAVIORS[accountKind];
}

/**
 * Returns the high-level display category for one account kind.
 *
 * @param accountKind Account wrapper selected by the user.
 * @returns Account category used by account lists and navigation.
 */
export function getPortfolioAccountCategory(accountKind: PortfolioAccountKind) {
  return getPortfolioAccountBehavior(accountKind).category;
}

/**
 * Returns the default trade input mode for one account kind.
 *
 * @param accountKind Account wrapper selected by the user.
 * @returns Quantity or amount mode used before a position is selected.
 */
export function getPortfolioAccountTradeInputMode(
  accountKind: PortfolioAccountKind,
) {
  return getPortfolioAccountBehavior(accountKind).tradeInputMode;
}

/**
 * Returns whether an account is tracked as one bank-savings balance instead of
 * a free multi-position portfolio.
 *
 * @param accountKind Account wrapper selected by the user.
 * @returns True for Livret/PEL/CEL/term-deposit style accounts.
 */
export function isSingleBalancePortfolioAccountKind(
  accountKind: PortfolioAccountKind,
) {
  return getPortfolioAccountBehavior(accountKind).singleBalance;
}

/**
 * Returns whether an account belongs to French employee-savings wrappers.
 *
 * @param accountKind Account wrapper selected by the user.
 * @returns True for PEE and PERCO/PERECO accounts.
 */
export function isEmployeeSavingsPortfolioAccountKind(
  accountKind: PortfolioAccountKind,
) {
  return (
    getPortfolioAccountBehavior(accountKind).category ===
    PORTFOLIO_ACCOUNT_CATEGORIES.employeeSavings
  );
}

/**
 * Checks whether a manual position can be added under the account policy.
 *
 * @param accountKind Account wrapper receiving the position.
 * @returns True when creation is allowed for that account state.
 */
export function canCreateManualPortfolioPosition(
  accountKind: PortfolioAccountKind,
) {
  return getPortfolioAccountBehavior(accountKind).canCreateManualPosition;
}

/**
 * Returns whether an opening position must include its current valuation amount.
 *
 * @param accountKind Account wrapper receiving the opening position.
 * @param tradeInputMode Input mode selected for the position.
 * @returns True for position accounts where quantity alone cannot seed the
 *   first valuation.
 */
export function requiresOpeningPositionValuationAmount(
  accountKind: PortfolioAccountKind,
  tradeInputMode: PortfolioAccountTradeInputMode,
) {
  return (
    (tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity ||
      tradeInputMode === PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity) &&
    getPortfolioAccountBehavior(accountKind).presentationFamily === 'position'
  );
}
