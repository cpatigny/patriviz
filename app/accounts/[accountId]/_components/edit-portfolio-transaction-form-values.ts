/**
 * @fileoverview Pure helpers for preparing persisted transactions for the
 * edit transaction form.
 */

import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import { addMoneyAmounts, subtractMoneyAmounts } from '@/lib/portfolio/money';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

/**
 * Returns the order amount expected by the edit form for transaction kinds
 * whose persisted cash impact already includes or subtracts fees.
 *
 * @param transaction Transaction being edited.
 * @returns Form amount value to display before fee recomputation.
 */
export function getEditableTransactionAmount(
  transaction: PortfolioTransactionSummary,
) {
  if (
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
