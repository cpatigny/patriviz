/**
 * @fileoverview Reconcile end-of-day position values with dated disposals.
 * Derived values never go back to the manual valuation table.
 */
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
  const held = new Map<string, bigint>();
  const last = new Map<string, DerivedSnapshot>();
  const projected: DerivedSnapshot[] = [];
  let cursor = 0;
  let mark = 0;
  while (cursor < events.length || mark < snapshots.length) {
    const day = Math.min(
      events[cursor]?.date.getTime() ?? Infinity,
      snapshots[mark]?.valuedAt.getTime() ?? Infinity,
    );
    const adjustments = new Map<string, DerivedSnapshot>();
    while (events[cursor]?.date.getTime() === day) {
      const event = events[cursor++]!;
      if (event.type === 'CORPORATE_ACTION') {
        held.set(
          event.corporateAction.portfolioPositionId,
          decimalStringToScaledBigInt(
            event.corporateAction.resultingQuantity,
            8,
          ),
        );
        continue;
      }
      const trade = event.transaction;
      const id = trade.portfolioPositionId;
      if (
        !id ||
        trade.corporateActionId ||
        !isPositionHoldingTransactionKind(trade.kind)
      )
        continue;
      const { change, before, after, disposal } = applyTrade(held, id, trade);
      const previous = last.get(id);
      if (!disposal || !previous) continue;
      const previousCents = moneyAmountToMinorUnits(previous.value);
      // Amount-only movements have no unit price. Deduct the stated amount
      // when a residual balance exists and never carry a negative mark.
      const residual =
        after <= 0
          ? BigInt(0)
          : trade.quantity
            ? (previousCents * after + before / BigInt(2)) / before
            : previousCents - change;
      const adjustment: DerivedSnapshot = {
        ...previous,
        derivedFromDisposal: true,
        valuedAt: trade.executedAt,
        value: minorUnitsToMoneyAmount(residual > 0 ? residual : BigInt(0)),
      };
      last.set(id, adjustment);
      adjustments.set(id, adjustment);
    }
    while (snapshots[mark]?.valuedAt.getTime() === day) {
      const snapshot = snapshots[mark++]!;
      const id = snapshot.portfolioPositionId;
      const balance = held.get(id);
      // A same-day statement is authoritative only for a remaining holding.
      const value: DerivedSnapshot =
        balance !== undefined && balance <= 0
          ? { ...snapshot, value: '0.00', derivedFromDisposal: true }
          : snapshot;
      adjustments.delete(id);
      last.set(id, value);
      projected.push(value);
    }
    projected.push(...adjustments.values());
  }
  return projected;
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
  return (day: string, marks: readonly PortfolioValuationSnapshotSummary[]) => {
    for (const mark of marks) known.add(mark.portfolioPositionId);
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
          applyTrade(held, trade.portfolioPositionId, trade);
        }
      }
    }
    return new Set(
      positionIds.filter((id) =>
        held.has(id) ? held.get(id)! > 0 : known.has(id),
      ),
    );
  };
}
