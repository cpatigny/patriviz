/**
 * @fileoverview Reconcile end-of-day position values with dated disposals.
 * Derived values never go back to the manual valuation table.
 */
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';
import type {
  PortfolioCorporateActionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';
import {
  decimalStringToScaledBigInt,
  minorUnitsToMoneyAmount,
  moneyAmountToMinorUnits,
} from './money';
import {
  isPositionHoldingTransactionKind,
  isPositionDecreasingTransactionKind,
  orderPortfolioHoldingEvents,
} from './portfolio-ledger';

type DerivedSnapshot = PortfolioValuationSnapshotSummary & {
  derivedFromDisposal?: true;
};
type History = {
  transactions: readonly PortfolioTransactionSummary[];
  corporateActions?: readonly PortfolioCorporateActionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

/**
 * Carries only the units still held. A sale clears a closed lot even if the
 * same instrument is bought again before its next valuation. A partial sale
 * retains the previous implied unit price until the next explicit mark.
 * @param history One account's dated ledger and manual marks.
 * @returns Manual snapshots plus in-memory adjustments, including zero on exit.
 */
export function reconcilePortfolioDisposals({
  transactions,
  corporateActions = [],
  valuationSnapshots,
}: History): readonly DerivedSnapshot[] {
  if (
    !valuationSnapshots.length ||
    !transactions.some(
      (t) =>
        !t.corporateActionId && isPositionDecreasingTransactionKind(t.kind),
    )
  )
    return valuationSnapshots;
  const events = orderPortfolioHoldingEvents(transactions, corporateActions);
  const snapshots = [...valuationSnapshots].sort(
    (a, b) =>
      a.valuedAt.getTime() - b.valuedAt.getTime() ||
      a.createdAt.getTime() - b.createdAt.getTime() ||
      a.id.localeCompare(b.id),
  );
  const ledger = createDisposalLedger();
  const projected: DerivedSnapshot[] = [];
  let cursor = 0;
  let mark = 0;
  while (cursor < events.length || mark < snapshots.length) {
    const day = nextDay(events[cursor]?.date, snapshots[mark]?.valuedAt);
    const adjustments = new Map<string, DerivedSnapshot>();
    while (events[cursor]?.date.getTime() === day) {
      const event = events[cursor++]!;
      ledger.apply(event, adjustments);
    }
    while (snapshots[mark]?.valuedAt.getTime() === day) {
      const snapshot = snapshots[mark++]!;
      projected.push(ledger.mark(snapshot, adjustments));
    }
    projected.push(...adjustments.values());
  }
  return projected;
}

function nextDay(eventDate?: Date, valuationDate?: Date) {
  return Math.min(
    eventDate?.getTime() ?? Infinity,
    valuationDate?.getTime() ?? Infinity,
  );
}

/** Keep archived marks only to replay the sale that released their cash.
 * @param positions Profile or account positions.
 * @param transactions Corresponding profile or account ledger.
 * @returns Positions used for historical valuation.
 */
export function positionsForValuationHistory<
  T extends { id: string; isArchived?: boolean },
>(
  positions: readonly T[],
  transactions: readonly PortfolioTransactionSummary[],
) {
  const sold = new Set(
    transactions
      .filter(
        (t) =>
          !t.corporateActionId && isPositionDecreasingTransactionKind(t.kind),
      )
      .map((t) => t.portfolioPositionId),
  );
  return positions.filter(
    (position) => !position.isArchived || sold.has(position.id),
  );
}

/** Maintain exact per-position marks and quantities in chronological order. */
function createDisposalLedger() {
  const held = new Map<string, bigint>();
  // Keep the original implied price as an exact ratio across sales and splits.
  const prices = new Map<string, { cents: bigint; units: bigint }>();
  const last = new Map<string, DerivedSnapshot>();
  const amountOnly = new Set<string>();

  function apply(
    event: ReturnType<typeof orderPortfolioHoldingEvents>[number],
    adjustments: Map<string, DerivedSnapshot>,
  ) {
    if (event.type === 'CORPORATE_ACTION') {
      const action = event.corporateAction;
      const price = prices.get(action.portfolioPositionId);
      if (price) {
        price.cents *= BigInt(action.ratioDenominator);
        price.units *= BigInt(action.ratioNumerator);
      }
      held.set(
        event.corporateAction.portfolioPositionId,
        decimalStringToScaledBigInt(event.corporateAction.resultingQuantity, 8),
      );
      return;
    }
    const trade = event.transaction;
    const id = trade.portfolioPositionId;
    if (
      !id ||
      trade.corporateActionId ||
      !isPositionHoldingTransactionKind(trade.kind)
    )
      return;
    adjustTrade(id, trade, adjustments);
  }
  /** Carry invested capital forward without changing the last manual statement. */
  function carryAmountInflow(
    id: string,
    trade: PortfolioTransactionSummary,
    previous: DerivedSnapshot,
    change: bigint,
    adjustments: Map<string, DerivedSnapshot>,
  ) {
    if (trade.quantity) return;
    // BUY includes fees, whereas an incoming switch stores the invested amount.
    const fees =
      trade.kind === PORTFOLIO_TRANSACTION_KINDS.buy && trade.feeAmount
        ? moneyAmountToMinorUnits(trade.feeAmount)
        : BigInt(0);
    const updated = {
      ...previous,
      value: minorUnitsToMoneyAmount(
        moneyAmountToMinorUnits(previous.value) + change - fees,
      ),
    };
    last.set(id, updated);
    if (adjustments.has(id)) adjustments.set(id, updated);
  }
  function adjustTrade(
    id: string,
    trade: PortfolioTransactionSummary,
    adjustments: Map<string, DerivedSnapshot>,
  ) {
    if (!trade.quantity) amountOnly.add(id);
    const { change, before, after, disposal } = applyTrade(held, id, trade);
    const previous = last.get(id);
    if (!previous) return;
    if (!disposal) {
      carryAmountInflow(id, trade, previous, change, adjustments);
      return;
    }
    if (after <= 0) prices.delete(id);
    const price = prices.get(id) ?? {
      cents: moneyAmountToMinorUnits(previous.value),
      units: before,
    };
    const previousCents = moneyAmountToMinorUnits(previous.value);
    // Sales store net cash proceeds. Arbitrage outflows already include the fee.
    const residual = !trade.quantity
      ? previousCents -
        change -
        (trade.kind === PORTFOLIO_TRANSACTION_KINDS.sell && trade.feeAmount
          ? moneyAmountToMinorUnits(trade.feeAmount)
          : BigInt(0))
      : after > 0 && price.units > 0
        ? (price.cents * after + price.units / BigInt(2)) / price.units
        : BigInt(0);
    const adjustment: DerivedSnapshot = {
      ...previous,
      derivedFromDisposal: true,
      valuedAt: trade.executedAt,
      value: minorUnitsToMoneyAmount(residual > 0 ? residual : BigInt(0)),
    };
    last.set(id, adjustment);
    adjustments.set(id, adjustment);
  }
  function mark(
    snapshot: PortfolioValuationSnapshotSummary,
    adjustments: Map<string, DerivedSnapshot>,
  ) {
    const id = snapshot.portfolioPositionId;
    // Net contributions do not prove an amount-only support was closed.
    const balance = amountOnly.has(id) ? undefined : held.get(id);
    // A same-day statement is authoritative only for a remaining holding.
    const value: DerivedSnapshot =
      balance !== undefined && balance <= 0
        ? { ...snapshot, value: '0.00', derivedFromDisposal: true }
        : snapshot;
    if (balance && balance > 0)
      prices.set(id, {
        cents: moneyAmountToMinorUnits(value.value),
        units: balance,
      });
    adjustments.delete(id);
    last.set(id, value);
    return value;
  }
  return { apply, mark };
}

/** Track quantity-based supports at 8 places and amount-only supports in cents. */
function applyTrade(
  held: Map<string, bigint>,
  id: string,
  trade: PortfolioTransactionSummary,
) {
  const change = trade.quantity
    ? decimalStringToScaledBigInt(trade.quantity, 8)
    : moneyAmountToMinorUnits(trade.amount);
  const before = held.get(id) ?? BigInt(0);
  const disposal = isPositionDecreasingTransactionKind(trade.kind);
  const after = disposal ? before - change : before + change;
  held.set(id, after);
  return { change, before, after, disposal };
}

/**
 * Advance coverage once through sorted business days instead of replaying the
 * entire ledger and every preceding snapshot for each point.
 * @param history Single-account history.
 * @param positionIds Tracked position ids in display order.
 * @param dated Whether to infer economic presence from the dated ledger.
 * @returns Forward-only selector used during timeline construction.
 */
export function createValuationCoverageCursor(
  history: History,
  positionIds: readonly string[],
  dated: boolean,
) {
  if (!dated || !positionIds.length) {
    const fixed = new Set(
      positionIds.length
        ? positionIds
        : history.valuationSnapshots.map((s) => s.portfolioPositionId),
    );
    return () => fixed;
  }
  const events = orderPortfolioHoldingEvents(
    history.transactions,
    history.corporateActions ?? [],
  );
  let cursor = 0;
  const held = new Map<string, bigint>();
  const known = new Set<string>();
  const amountOnly = new Set<string>();
  return (day: string, marks: readonly PortfolioValuationSnapshotSummary[]) => {
    while (
      cursor < events.length &&
      events[cursor]!.date.toISOString().slice(0, 10) <= day
    ) {
      const event = events[cursor++]!;
      if (event.type === 'CORPORATE_ACTION') {
        held.set(
          event.corporateAction.portfolioPositionId,
          decimalStringToScaledBigInt(
            event.corporateAction.resultingQuantity,
            8,
          ),
        );
      } else {
        const trade = event.transaction;
        if (
          trade.portfolioPositionId &&
          !trade.corporateActionId &&
          isPositionHoldingTransactionKind(trade.kind)
        ) {
          if (!trade.quantity) amountOnly.add(trade.portfolioPositionId);
          applyTrade(held, trade.portfolioPositionId, trade);
        }
      }
    }
    for (const mark of marks) {
      known.add(mark.portfolioPositionId);
      if (amountOnly.has(mark.portfolioPositionId))
        held.set(mark.portfolioPositionId, moneyAmountToMinorUnits(mark.value));
    }
    return new Set(
      positionIds.filter((id) =>
        held.has(id) ? held.get(id)! > 0 : known.has(id),
      ),
    );
  };
}
