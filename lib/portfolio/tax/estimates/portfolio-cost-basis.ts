/**
 * @fileoverview Shared portfolio position cost-basis helpers used by
 * performance analytics and tax estimates.
 */

import {
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  clampNonNegativeCents,
  moneyAmountToCents,
} from '../shared/portfolio-tax-money';
import { getPortfolioPositionCapabilities } from '../../portfolio-position-capabilities';

export const MAX_COST_BASIS_TO_CURRENT_VALUE_RATIO = 100;

/**
 * Current cost-basis state for one position.
 */
export type PortfolioPositionCostBasis = {
  costBasisCents: number;
  isMeasurable: boolean;
  quantity: bigint | null;
};

/**
 * Calculates current position cost basis from transaction history.
 *
 * Quantity-tracked positions use proportional cost-basis reduction on sells,
 * equivalent to maintaining a weighted-average cost basis for the remaining
 * holding. Amount-only positions reduce the basis by sold amount.
 *
 * @param accountKind Portfolio account kind owning the positions.
 * @param positions Position metadata needed to choose the cost-basis method.
 * @param transactions Account transactions sorted internally by execution date.
 * @returns Current cost-basis state by position id.
 */
export function calculatePortfolioAccountPositionCostBasis(
  accountKind: PortfolioAccountKind,
  positions: readonly Pick<PortfolioPositionSummary, 'assetType' | 'id'>[],
  transactions: readonly PortfolioTransactionSummary[],
): Map<string, PortfolioPositionCostBasis> {
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const positionIds = getInvestablePositionIds(positions);
  const costBasisByPositionId = new Map<string, PortfolioPositionCostBasis>();

  for (const transaction of [...transactions].sort(compareTransactions)) {
    const portfolioPositionId = transaction.portfolioPositionId;

    if (!portfolioPositionId || !positionIds.has(portfolioPositionId)) {
      continue;
    }

    const linkedTransaction = {
      ...transaction,
      portfolioPositionId,
    };
    const position = positionsById.get(portfolioPositionId);

    if (!position) {
      continue;
    }

    const capabilities = getPortfolioPositionCapabilities(
      accountKind,
      position.assetType,
    );

    if (
      capabilities.costBasisMethod === 'NONE' ||
      capabilities.tradeInputMode ===
        PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
    ) {
      applyAmountOnlyCostBasisTransaction(
        costBasisByPositionId,
        linkedTransaction,
      );
      continue;
    }

    applyQuantityCostBasisTransaction(costBasisByPositionId, linkedTransaction);
  }

  return costBasisByPositionId;
}

/**
 * Checks whether a cost basis describes a currently held measurable position.
 *
 * @param costBasis Position cost-basis state.
 * @returns True when the position is still held and measurable.
 */
export function isHeldCostBasis(
  costBasis: PortfolioPositionCostBasis,
): boolean {
  if (!costBasis.isMeasurable) {
    return false;
  }

  return costBasis.quantity === null
    ? costBasis.costBasisCents > 0
    : costBasis.quantity > BigInt(0);
}

/**
 * Guards against clearly incoherent cost-basis/current-value pairs.
 *
 * @param costBasis Current cost-basis state.
 * @param currentValueCents Latest current value in cents.
 * @returns True when the pair is coherent enough for analytics/taxes.
 */
export function isCoherentValuedCostBasis(
  costBasis: PortfolioPositionCostBasis,
  currentValueCents: number,
): boolean {
  if (currentValueCents < 0 || costBasis.costBasisCents < 0) {
    return false;
  }

  if (currentValueCents === 0) {
    return costBasis.costBasisCents === 0;
  }

  return (
    costBasis.costBasisCents / currentValueCents <=
    MAX_COST_BASIS_TO_CURRENT_VALUE_RATIO
  );
}

function applyAmountOnlyCostBasisTransaction(
  costBasisByPositionId: Map<string, PortfolioPositionCostBasis>,
  transaction: PortfolioTransactionSummary & { portfolioPositionId: string },
) {
  if (!isCostBasisTransactionKind(transaction.kind)) {
    return;
  }

  const previousCostBasis = costBasisByPositionId.get(
    transaction.portfolioPositionId,
  ) ?? {
    costBasisCents: 0,
    isMeasurable: true,
    quantity: null,
  };
  const amountCents = moneyAmountToCents(transaction.amount);
  const nextCostBasisCents = isPositionDecreasingTransactionKind(
    transaction.kind,
  )
    ? clampNonNegativeCents(previousCostBasis.costBasisCents - amountCents)
    : previousCostBasis.costBasisCents + amountCents;

  costBasisByPositionId.set(transaction.portfolioPositionId, {
    costBasisCents: nextCostBasisCents,
    isMeasurable: previousCostBasis.isMeasurable,
    quantity: null,
  });
}

function applyQuantityCostBasisTransaction(
  costBasisByPositionId: Map<string, PortfolioPositionCostBasis>,
  transaction: PortfolioTransactionSummary & { portfolioPositionId: string },
) {
  if (!isCostBasisTransactionKind(transaction.kind) || !transaction.quantity) {
    if (isCostBasisTransactionKind(transaction.kind)) {
      markPositionCostBasisUnmeasurable(
        costBasisByPositionId,
        transaction.portfolioPositionId,
      );
    }

    return;
  }

  const previousCostBasis = costBasisByPositionId.get(
    transaction.portfolioPositionId,
  ) ?? {
    costBasisCents: 0,
    isMeasurable: true,
    quantity: BigInt(0),
  };
  const quantity = scaledDecimalToBigInt(transaction.quantity, 8);

  if (isPositionIncreasingTransactionKind(transaction.kind)) {
    const amountCents = moneyAmountToCents(transaction.amount);

    if (amountCents <= 0) {
      markPositionCostBasisUnmeasurable(
        costBasisByPositionId,
        transaction.portfolioPositionId,
      );
      return;
    }

    costBasisByPositionId.set(transaction.portfolioPositionId, {
      costBasisCents: previousCostBasis.costBasisCents + amountCents,
      isMeasurable: previousCostBasis.isMeasurable,
      quantity: (previousCostBasis.quantity ?? BigInt(0)) + quantity,
    });
    return;
  }

  const previousQuantity = previousCostBasis.quantity ?? BigInt(0);

  if (previousQuantity <= BigInt(0)) {
    return;
  }

  if (quantity >= previousQuantity) {
    costBasisByPositionId.set(transaction.portfolioPositionId, {
      costBasisCents: 0,
      isMeasurable: previousCostBasis.isMeasurable,
      quantity: BigInt(0),
    });
    return;
  }

  const removedCostBasisCents = Number(
    (BigInt(previousCostBasis.costBasisCents) * quantity) / previousQuantity,
  );

  costBasisByPositionId.set(transaction.portfolioPositionId, {
    costBasisCents: previousCostBasis.costBasisCents - removedCostBasisCents,
    isMeasurable: previousCostBasis.isMeasurable,
    quantity: previousQuantity - quantity,
  });
}

function markPositionCostBasisUnmeasurable(
  costBasisByPositionId: Map<string, PortfolioPositionCostBasis>,
  positionId: string,
) {
  const previousCostBasis = costBasisByPositionId.get(positionId) ?? {
    costBasisCents: 0,
    isMeasurable: true,
    quantity: BigInt(0),
  };

  costBasisByPositionId.set(positionId, {
    ...previousCostBasis,
    isMeasurable: false,
  });
}

function getInvestablePositionIds(
  positions: readonly Pick<PortfolioPositionSummary, 'assetType' | 'id'>[],
) {
  return new Set(
    positions
      .filter(
        (position) =>
          position.assetType !== PORTFOLIO_POSITION_ASSET_TYPES.cash,
      )
      .map((position) => position.id),
  );
}

function isCostBasisTransactionKind(kind: PortfolioTransactionSummary['kind']) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function isPositionIncreasingTransactionKind(
  kind: PortfolioTransactionSummary['kind'],
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageIn
  );
}

function isPositionDecreasingTransactionKind(
  kind: PortfolioTransactionSummary['kind'],
) {
  return (
    kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
    kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
  );
}

function scaledDecimalToBigInt(value: string, scale: number) {
  const [integerPart = '0', decimalPart = ''] = value.split('.');
  const normalizedDecimalPart = decimalPart.padEnd(scale, '0').slice(0, scale);

  return (
    BigInt(integerPart) * BigInt(10) ** BigInt(scale) +
    BigInt(normalizedDecimalPart || '0')
  );
}

function compareTransactions(
  left: PortfolioTransactionSummary,
  right: PortfolioTransactionSummary,
) {
  return (
    left.executedAt.getTime() - right.executedAt.getTime() ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}
