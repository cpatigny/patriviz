/** @fileoverview Common position movements for holdings, performance and tax calculations. */
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioTransactionKind } from '@/lib/types/portfolio';

/** Identifies movements that increase the holding. */
export function isPositionIncreasingTransactionKind(
  kind: PortfolioTransactionKind,
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn
  );
}

/** Identifies disposals whose proceeds cannot be carried as position value. */
export function isPositionDecreasingTransactionKind(
  kind: PortfolioTransactionKind,
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

/** Excludes income, fees and cash transfers from held amounts. */
export function isPositionHoldingTransactionKind(
  kind: PortfolioTransactionKind,
) {
  return (
    isPositionIncreasingTransactionKind(kind) ||
    isPositionDecreasingTransactionKind(kind)
  );
}

/** Dividends reduce invested cash for return calculations but never reduce units held. */
export function isPositionDecreasingFlow(kind: PortfolioTransactionKind) {
  return (
    isPositionDecreasingTransactionKind(kind) ||
    kind === PORTFOLIO_TRANSACTION_KINDS.dividend
  );
}
