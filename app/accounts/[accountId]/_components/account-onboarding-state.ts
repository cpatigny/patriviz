/**
 * @fileoverview Shared account onboarding state helpers for account detail UI.
 */

import {
  getPortfolioAccountBehavior,
  isSingleBalancePortfolioAccountKind,
} from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';

/**
 * Determines whether the account detail page should still guide the user
 * through its initial data setup.
 *
 * @param input Current account setup state.
 * @returns True while the account needs initial useful portfolio data.
 */
export function isAccountOnboardingPending(input: {
  accountKind?: PortfolioAccountKind | undefined;
  hasAnyValuationSnapshots: boolean;
  positions: readonly PortfolioPositionHoldingSummary[];
  readOnly: boolean;
}) {
  if (input.readOnly) {
    return false;
  }

  if (
    input.accountKind &&
    isSingleBalancePortfolioAccountKind(input.accountKind)
  ) {
    return !input.hasAnyValuationSnapshots;
  }

  if (
    input.accountKind &&
    getPortfolioAccountBehavior(input.accountKind).presentationFamily ===
      'support' &&
    input.hasAnyValuationSnapshots
  ) {
    return false;
  }

  const activePositions = input.positions.filter(
    (position) => !position.isArchived,
  );
  const hasPositionWithHolding = activePositions.some(
    (position) => position.hasHoldingHistory === true,
  );
  const hasPositionWithoutHolding = activePositions.some(
    (position) => position.hasHoldingHistory !== true,
  );

  if (!input.hasAnyValuationSnapshots) {
    return true;
  }

  return hasPositionWithoutHolding && !hasPositionWithHolding;
}
