/**
 * Shared client/server state contract for the portfolio-transaction form.
 */
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

export type PortfolioTransactionFormState = {
  amountError: string | null;
  focusField:
    | 'amount'
    | 'executedAt'
    | 'feeAmount'
    | 'positionId'
    | 'quantity'
    | 'unitPrice'
    | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
  transaction?: PortfolioTransactionSummary | undefined;
  transactions?: readonly PortfolioTransactionSummary[] | undefined;
};
