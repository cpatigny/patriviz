/**
 * @fileoverview Account-kind behavior policy shared by portfolio domain
 * services and account-detail UI components.
 */

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

const SINGLE_BALANCE_ACCOUNT_KINDS = new Set<PortfolioAccountKind>([
  PORTFOLIO_ACCOUNT_KINDS.livretA,
  PORTFOLIO_ACCOUNT_KINDS.ldds,
  PORTFOLIO_ACCOUNT_KINDS.lep,
  PORTFOLIO_ACCOUNT_KINDS.pel,
  PORTFOLIO_ACCOUNT_KINDS.cel,
  PORTFOLIO_ACCOUNT_KINDS.termDeposit,
  PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther,
]);

const EMPLOYEE_SAVINGS_ACCOUNT_KINDS = new Set<PortfolioAccountKind>([
  PORTFOLIO_ACCOUNT_KINDS.pee,
  PORTFOLIO_ACCOUNT_KINDS.perco,
]);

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
  return SINGLE_BALANCE_ACCOUNT_KINDS.has(accountKind);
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
  return EMPLOYEE_SAVINGS_ACCOUNT_KINDS.has(accountKind);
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
  return !isSingleBalancePortfolioAccountKind(accountKind);
}
