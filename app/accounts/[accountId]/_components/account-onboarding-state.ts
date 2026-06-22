/**
 * @fileoverview Shared account onboarding state helpers for account detail UI.
 */

import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';

/**
 * Determines whether the account detail page should still guide the user
 * through its initial data setup.
 *
 * @param input Current account setup state.
 * @returns True while the account needs initial useful portfolio data.
 */
export function isAccountOnboardingPending(input: {
  hasAnyValuationSnapshots: boolean;
  positions: readonly PortfolioPositionHoldingSummary[];
  readOnly: boolean;
}) {
  if (input.readOnly) {
    return false;
  }

  const activePositions = input.positions.filter(
    (position) => !position.isArchived,
  );
  const hasPositionWithoutHolding = activePositions.some(
    (position) => position.hasHoldingHistory !== true,
  );

  return !input.hasAnyValuationSnapshots || hasPositionWithoutHolding;
}
