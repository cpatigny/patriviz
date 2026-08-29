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
  PortfolioCorporateActionSummary,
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
  corporateActions: readonly PortfolioCorporateActionSummary[] = [],
): Map<string, PortfolioPositionCostBasis> {
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const positionIds = getInvestablePositionIds(positions);
  const costBasisByPositionId = new Map<string, PortfolioPositionCostBasis>();

  const events = [
    ...transactions.map((transaction) => ({
      date: transaction.executedAt,
      id: transaction.id,
      order: transaction.intradayOrder ?? 0,
      transaction,
      type: 'TRANSACTION' as const,
    })),
    ...corporateActions.map((action) => ({
      action,
      date: action.effectiveAt,
      id: action.id,
      order: action.intradayOrder,
      type: 'ACTION' as const,
    })),
  ].sort(compareCostBasisEvents);

  for (const event of events) {
    if (event.type === 'ACTION') {
      applyCorporateActionToCostBasis(costBasisByPositionId, event.action);
      continue;
    }
    const { transaction } = event;
    applyCostBasisTransaction({
      accountKind,
      costBasisByPositionId,
      positionIds,
      positionsById,
      transaction,
    });
  }

  return costBasisByPositionId;
}

function applyCorporateActionToCostBasis(
  costBasisByPositionId: Map<string, PortfolioPositionCostBasis>,
  action: PortfolioCorporateActionSummary,
) {
  const previous = costBasisByPositionId.get(action.portfolioPositionId);
  if (
    !previous ||
    previous.quantity === null ||
    previous.quantity <= BigInt(0)
  ) {
    return;
  }
  const theoretical =
    (previous.quantity * BigInt(action.ratioNumerator) +
      BigInt(Math.floor(action.ratioDenominator / 2))) /
    BigInt(action.ratioDenominator);
  const resulting = scaledDecimalToBigInt(action.resultingQuantity, 8);
  const retainedCostBasis =
    resulting < theoretical && theoretical > BigInt(0)
      ? Number((BigInt(previous.costBasisCents) * resulting) / theoretical)
      : previous.costBasisCents;

  costBasisByPositionId.set(action.portfolioPositionId, {
    costBasisCents: retainedCostBasis,
    isMeasurable: previous.isMeasurable && resulting <= theoretical,
    quantity: resulting,
  });
}

function compareCostBasisEvents(
  left: { date: Date; id: string; order: number },
  right: { date: Date; id: string; order: number },
) {
  return (
    left.date.getTime() - right.date.getTime() ||
    left.order - right.order ||
    left.id.localeCompare(right.id)
  );
}

/**
 * Calculates position cost basis snapshots for selected historical dates in
 * one chronological pass over the transaction ledger.
 *
 * @param accountKind Portfolio account kind owning the positions.
 * @param positions Position metadata needed to choose the cost-basis method.
 * @param transactions Account transactions sorted internally by execution date.
 * @param dayKeys ISO date keys (`YYYY-MM-DD`) to snapshot.
 * @returns Cost-basis maps keyed by each requested day key.
 */
export function calculatePortfolioAccountPositionCostBasisByDay(
  accountKind: PortfolioAccountKind,
  positions: readonly Pick<PortfolioPositionSummary, 'assetType' | 'id'>[],
  transactions: readonly PortfolioTransactionSummary[],
  dayKeys: readonly string[],
  corporateActions: readonly PortfolioCorporateActionSummary[] = [],
): Map<string, Map<string, PortfolioPositionCostBasis>> {
  const positionsById = new Map(
    positions.map((position) => [position.id, position]),
  );
  const positionIds = getInvestablePositionIds(positions);
  const costBasisByPositionId = new Map<string, PortfolioPositionCostBasis>();
  const sortedEvents = [
    ...transactions.map((transaction) => ({
      date: transaction.executedAt,
      id: transaction.id,
      order: transaction.intradayOrder ?? 0,
      transaction,
      type: 'TRANSACTION' as const,
    })),
    ...corporateActions.map((action) => ({
      action,
      date: action.effectiveAt,
      id: action.id,
      order: action.intradayOrder,
      type: 'ACTION' as const,
    })),
  ].sort(compareCostBasisEvents);
  const costBasisByDay = new Map<
    string,
    Map<string, PortfolioPositionCostBasis>
  >();
  const sortedDayKeys = [...new Set(dayKeys)].sort();
  let eventCursor = 0;

  for (const dayKey of sortedDayKeys) {
    while (
      eventCursor < sortedEvents.length &&
      getDayKey(sortedEvents[eventCursor]!.date) <= dayKey
    ) {
      const event = sortedEvents[eventCursor]!;
      if (event.type === 'ACTION') {
        applyCorporateActionToCostBasis(costBasisByPositionId, event.action);
      } else {
        applyCostBasisTransaction({
          accountKind,
          costBasisByPositionId,
          positionIds,
          positionsById,
          transaction: event.transaction,
        });
      }
      eventCursor += 1;
    }

    costBasisByDay.set(
      dayKey,
      cloneCostBasisByPositionId(costBasisByPositionId),
    );
  }

  return costBasisByDay;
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

function applyCostBasisTransaction(input: {
  accountKind: PortfolioAccountKind;
  costBasisByPositionId: Map<string, PortfolioPositionCostBasis>;
  positionIds: ReadonlySet<string>;
  positionsById: ReadonlyMap<
    string,
    Pick<PortfolioPositionSummary, 'assetType' | 'id'>
  >;
  transaction: PortfolioTransactionSummary;
}) {
  // The corporate action already removed the fractional quantity and its
  // proportional cost basis. Its linked cash row carries proceeds only.
  if (input.transaction.corporateActionId) {
    return;
  }
  const portfolioPositionId = input.transaction.portfolioPositionId;

  if (!portfolioPositionId || !input.positionIds.has(portfolioPositionId)) {
    return;
  }

  const linkedTransaction = {
    ...input.transaction,
    portfolioPositionId,
  };
  const position = input.positionsById.get(portfolioPositionId);

  if (!position) {
    return;
  }

  const capabilities = getPortfolioPositionCapabilities(
    input.accountKind,
    position.assetType,
  );

  if (
    capabilities.costBasisMethod === 'NONE' ||
    capabilities.tradeInputMode ===
      PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly
  ) {
    applyAmountOnlyCostBasisTransaction(
      input.costBasisByPositionId,
      linkedTransaction,
    );
    return;
  }

  applyQuantityCostBasisTransaction(
    input.costBasisByPositionId,
    linkedTransaction,
  );
}

function cloneCostBasisByPositionId(
  costBasisByPositionId: ReadonlyMap<string, PortfolioPositionCostBasis>,
) {
  return new Map(
    [...costBasisByPositionId.entries()].map(([positionId, costBasis]) => [
      positionId,
      { ...costBasis },
    ]),
  );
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

function getDayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}
