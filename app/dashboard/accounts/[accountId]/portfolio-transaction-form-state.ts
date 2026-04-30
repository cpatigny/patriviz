/**
 * Shared client/server state contract for the portfolio-transaction form.
 */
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
};
