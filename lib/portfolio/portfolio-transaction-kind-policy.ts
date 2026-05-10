/**
 * @fileoverview Shared transaction-kind policy used by forms, parsers, and
 * domain services.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS_WITH_ARBITRAGE,
  PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioTransactionKind,
} from '@/lib/types/portfolio';

export const ACCOUNT_LEVEL_PORTFOLIO_TRANSACTION_KINDS = [
  PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal,
  PORTFOLIO_TRANSACTION_KINDS.fee,
] as const satisfies readonly PortfolioTransactionKind[];

/**
 * Returns account-level transaction kinds allowed outside a position.
 *
 * @param accountKind Account wrapper receiving the transaction.
 * @returns Empty list for single-balance accounts, otherwise cash/fee kinds.
 */
export function getPortfolioAccountLevelTransactionKinds(
  accountKind: PortfolioAccountKind,
) {
  return isSingleBalancePortfolioAccountKind(accountKind)
    ? []
    : ACCOUNT_LEVEL_PORTFOLIO_TRANSACTION_KINDS;
}

/**
 * Returns position-linked transaction kinds allowed for one account wrapper.
 *
 * @param accountKind Account wrapper receiving the transaction.
 * @returns Ordered position-linked transaction kinds.
 */
export function getPortfolioPositionLinkedTransactionKinds(
  accountKind: PortfolioAccountKind,
) {
  return PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS[accountKind];
}

/**
 * Checks whether a transaction kind is allowed at account level.
 *
 * @param accountKind Account wrapper receiving the transaction.
 * @param kind Submitted transaction kind.
 * @returns True when the kind is allowed without a linked position.
 */
export function isPortfolioAccountLevelTransactionKind(
  accountKind: PortfolioAccountKind,
  kind: string | null | undefined,
): kind is PortfolioTransactionKind {
  return getPortfolioAccountLevelTransactionKinds(accountKind).some(
    (allowedKind) => allowedKind === kind,
  );
}

/**
 * Checks whether a transaction kind is allowed with a linked position.
 *
 * @param accountKind Account wrapper receiving the transaction.
 * @param kind Submitted transaction kind.
 * @returns True when the kind is allowed for a linked position/support/balance.
 */
export function isPortfolioPositionLinkedTransactionKind(
  accountKind: PortfolioAccountKind,
  kind: string | null | undefined,
): kind is PortfolioTransactionKind {
  return getPortfolioPositionLinkedTransactionKinds(accountKind).some(
    (allowedKind) => allowedKind === kind,
  );
}

/**
 * Checks whether a transaction kind is allowed anywhere in an account.
 *
 * @param accountKind Account wrapper receiving the transaction.
 * @param kind Submitted transaction kind.
 * @returns True when the kind is compatible with the account policy.
 */
export function isPortfolioTransactionKindAllowedForAccountKind(
  accountKind: PortfolioAccountKind,
  kind: PortfolioTransactionKind,
) {
  return (
    isPortfolioAccountLevelTransactionKind(accountKind, kind) ||
    isPortfolioPositionLinkedTransactionKind(accountKind, kind)
  );
}

/**
 * Checks whether one account wrapper supports support-to-support arbitrage.
 *
 * @param accountKind Account wrapper receiving the arbitrage.
 * @returns True for French wrappers where moving value between supports is a
 * first-class operation.
 */
export function isPortfolioArbitrageAllowedForAccountKind(
  accountKind: PortfolioAccountKind,
) {
  return PORTFOLIO_ACCOUNT_KINDS_WITH_ARBITRAGE.some(
    (allowedKind) => allowedKind === accountKind,
  );
}
