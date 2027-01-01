/** @fileoverview Consistent snapshot ordering for timelines, gains and performance. */
import type { PortfolioValuationSnapshotSummary } from '@/lib/types/portfolio';

/** Orders by valuation day, then write time and stable row identifier. */
export function compareSnapshotsAscending(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return (
    left.valuedAt.getTime() - right.valuedAt.getTime() ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id)
  );
}

/** Picks the most recent mark first, with the same tie-breakers. */
export function compareSnapshotsDescending(
  left: PortfolioValuationSnapshotSummary,
  right: PortfolioValuationSnapshotSummary,
) {
  return compareSnapshotsAscending(right, left);
}
