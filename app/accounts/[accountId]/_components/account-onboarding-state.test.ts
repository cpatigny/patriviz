import { describe, expect, it } from '@jest/globals';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioPositionHoldingSummary } from '@/lib/types/portfolio';

import { isAccountOnboardingPending } from './account-onboarding-state';

describe('isAccountOnboardingPending', () => {
  it('does not reopen onboarding when a completed account gets a new empty position', () => {
    expect(
      isAccountOnboardingPending({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        hasAnyValuationSnapshots: true,
        positions: [
          createPosition({
            hasHoldingHistory: true,
            id: 'position-funded',
          }),
          createPosition({
            hasHoldingHistory: false,
            id: 'position-new',
          }),
        ],
        readOnly: false,
      }),
    ).toBe(false);
  });

  it('keeps onboarding open when a valued position account has no holding history', () => {
    expect(
      isAccountOnboardingPending({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
        hasAnyValuationSnapshots: true,
        positions: [
          createPosition({
            hasHoldingHistory: false,
            id: 'position-valued-only',
          }),
        ],
        readOnly: false,
      }),
    ).toBe(true);
  });

  it('hides onboarding for support-family accounts once a valuation exists', () => {
    expect(
      isAccountOnboardingPending({
        accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        hasAnyValuationSnapshots: true,
        positions: [
          createPosition({
            hasHoldingHistory: false,
            id: 'support-valued-only',
          }),
        ],
        readOnly: false,
      }),
    ).toBe(false);
  });
});

function createPosition({
  hasHoldingHistory,
  id,
}: {
  hasHoldingHistory: boolean;
  id: string;
}): PortfolioPositionHoldingSummary {
  return {
    assetType: 'ETF',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    hasHoldingHistory,
    hasLinkedHistory: hasHoldingHistory,
    holdingMetric: 'QUANTITY',
    holdingValue: hasHoldingHistory ? '1.00000000' : '0.00000000',
    id,
    isin: null,
    isArchived: false,
    label: id,
    symbol: null,
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}
