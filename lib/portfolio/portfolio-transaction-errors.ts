/**
 * @fileoverview Stable portfolio transaction error codes and persistence
 * error type.
 */

export const CREATE_PORTFOLIO_TRANSACTION_ERRORS = {
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  duplicatePositionOpening: 'DUPLICATE_POSITION_OPENING',
  invalidAmount: 'INVALID_AMOUNT',
  invalidExecutedAt: 'INVALID_EXECUTED_AT',
  invalidFeeAmount: 'INVALID_FEE_AMOUNT',
  invalidKind: 'INVALID_KIND',
  invalidPositionId: 'INVALID_POSITION_ID',
  invalidQuantity: 'INVALID_QUANTITY',
  invalidUnitPrice: 'INVALID_UNIT_PRICE',
  positionNotFound: 'POSITION_NOT_FOUND',
  positionOpeningAfterHistory: 'POSITION_OPENING_AFTER_HISTORY',
  sellExceedsHolding: 'SELL_EXCEEDS_HOLDING',
  transactionNotFound: 'TRANSACTION_NOT_FOUND',
} as const;

export type CreatePortfolioTransactionErrorCode =
  (typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS];

/**
 * Expected persistence-level failures that can still happen after the first
 * service validation pass, typically because another ledger write committed
 * before this write acquired the database lock.
 */
export class PortfolioTransactionPersistenceError extends Error {
  code: CreatePortfolioTransactionErrorCode;

  constructor(code: CreatePortfolioTransactionErrorCode) {
    super(code);
    this.name = 'PortfolioTransactionPersistenceError';
    this.code = code;
  }
}
