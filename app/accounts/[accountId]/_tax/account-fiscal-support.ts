/**
 * @fileoverview Server-safe account fiscal section support checks.
 */

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { supportsPortfolioAccountTaxAssumptions } from '@/lib/portfolio/tax/shared/portfolio-tax-assumptions';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';

/**
 * Checks whether an account kind has manual fiscal history or import surfaces.
 *
 * @param accountKind Account wrapper kind.
 * @returns True when fiscal history controls can render content.
 */
export function supportsAccountFiscalHistory(
  accountKind: PortfolioAccountSummary['kind'],
) {
  return (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pea ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.per ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  );
}

/**
 * Checks whether an account kind exposes account-level fiscal controls.
 *
 * @param accountKind Portfolio account kind to evaluate.
 * @returns True when the fiscal section should be displayed.
 */
export function supportsAccountFiscalCard(
  accountKind: PortfolioAccountSummary['kind'],
) {
  return (
    supportsPortfolioAccountTaxAssumptions(accountKind) ||
    supportsAccountFiscalHistory(accountKind)
  );
}
