/**
 * @fileoverview Pure helpers for preparing persisted transactions for the
 * edit transaction form.
 */

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import { addMoneyAmounts, subtractMoneyAmounts } from '@/lib/portfolio/money';
import type {
  PortfolioAccountKind,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

/**
 * Returns the gross amount expected by the edit form for transaction kinds
 * whose persisted cash impact already includes or subtracts fees.
 *
 * @param accountKind Account wrapper owning the transaction.
 * @param transaction Transaction being edited.
 * @returns Form amount value to display before fee recomputation.
 */
export function getEditableTransactionAmount(
  accountKind: PortfolioAccountKind,
  transaction: PortfolioTransactionSummary,
) {
  if (
    accountKind !== 'CRYPTO' ||
    !transaction.feeAmount ||
    (transaction.kind !== PORTFOLIO_TRANSACTION_KINDS.buy &&
      transaction.kind !== PORTFOLIO_TRANSACTION_KINDS.sell)
  ) {
    return transaction.amount;
  }

  return transaction.kind === PORTFOLIO_TRANSACTION_KINDS.buy
    ? subtractMoneyAmounts(transaction.amount, transaction.feeAmount)
    : addMoneyAmounts(transaction.amount, transaction.feeAmount);
}
