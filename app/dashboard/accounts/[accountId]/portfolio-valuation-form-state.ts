/**
 * @fileoverview Shared form state for the portfolio valuation snapshot
 * dialog.
 */

export type PortfolioValuationFormState = {
  focusField: 'valuedAt' | 'value' | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
  valueError: string | null;
};
