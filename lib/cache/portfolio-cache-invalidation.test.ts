/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { ProfileSummary } from '@/lib/auth/profile';

const invalidateCacheMock = jest.fn<(input: unknown) => Promise<number>>();

jest.mock('./cache-runtime', () => ({
  invalidateCache: invalidateCacheMock,
}));

describe('portfolio cache invalidation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    invalidateCacheMock.mockResolvedValue(1);
  });

  it('invalidates dashboard entries with exact profile-scoped key parts', async () => {
    const { invalidateDashboardCachesForProfile } =
      await import('./portfolio-cache-invalidation');

    await expect(
      invalidateDashboardCachesForProfile(createProfile()),
    ).resolves.toBe(5);
    expect(invalidateCacheMock).toHaveBeenCalledWith({
      name: 'kpi',
      parts: [
        'profile-1',
        'COUPLE',
        'RATE_30',
        '150.00',
        '2025',
        JSON.stringify([{ amount: '150.00', notes: null, taxYear: 2025 }]),
      ],
      scope: 'dashboard',
    });
    expect(invalidateCacheMock).toHaveBeenCalledWith({
      name: 'activity',
      parts: ['profile-1'],
      scope: 'dashboard',
    });
    expect(invalidateCacheMock).toHaveBeenCalledWith({
      name: 'allocation',
      parts: ['profile-1'],
      scope: 'dashboard',
    });
    expect(invalidateCacheMock).toHaveBeenCalledWith({
      name: 'compact-allocation',
      parts: ['profile-1'],
      scope: 'dashboard',
    });
    expect(invalidateCacheMock).toHaveBeenCalledWith({
      name: 'secondary',
      parts: ['profile-1'],
      scope: 'dashboard',
    });
  });

  it('invalidates account chart entries for one account', async () => {
    const { invalidateAccountCachesForProfile } =
      await import('./portfolio-cache-invalidation');

    await expect(
      invalidateAccountCachesForProfile({
        accountId: 'account-1',
        profileId: 'profile-1',
      }),
    ).resolves.toBe(2);
    expect(invalidateCacheMock).toHaveBeenCalledWith({
      name: 'valuation-timeline',
      parts: ['profile-1', 'account-1'],
      scope: 'account',
    });
    expect(invalidateCacheMock).toHaveBeenCalledWith({
      name: 'investment-value-timeline',
      parts: ['profile-1', 'account-1'],
      scope: 'account',
    });
  });
});

function createProfile(): ProfileSummary {
  return {
    displayName: null,
    id: 'profile-1',
    taxCapitalLossCarryforwardAmount: '150.00',
    taxCapitalLossCarryforwards: [
      { amount: '150.00', notes: null, taxYear: 2025 },
    ],
    taxCapitalLossCarryforwardTaxYear: 2025,
    taxHouseholdStatus: 'COUPLE',
    taxMarginalIncomeRate: 'RATE_30',
  };
}
