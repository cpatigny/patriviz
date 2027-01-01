/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));
const legacyBilling = jest.fn(() => false);
jest.mock('@/lib/config/private-app-mode', () => ({
  isLegacyBillingEnabled: legacyBilling,
}));
const invalidateDashboard = jest.fn();
const invalidateAccount = jest.fn();
jest.mock('@/lib/cache/portfolio-cache-invalidation', () => ({
  invalidateDashboardCachesForProfile: invalidateDashboard,
  invalidateAccountCachesForProfile: invalidateAccount,
}));

type DeleteManyMock = (args: unknown) => Promise<unknown>;
type FindFirstMock = (args: unknown) => Promise<unknown>;
type UpdateMock = (args: unknown) => Promise<unknown>;

const userFindFirstMock = jest.fn() as jest.MockedFunction<FindFirstMock>;
const userUpdateMock = jest.fn() as jest.MockedFunction<UpdateMock>;
const cancelBillingSubscriptionForProfileMock =
  jest.fn() as jest.MockedFunction<
    (
      profileId: string,
    ) => Promise<{ canceled: boolean; ok: true } | { ok: false }>
  >;
const eraseStripeCustomerForProfileMock = jest.fn() as jest.MockedFunction<
  (profileId: string) => Promise<{ ok: boolean; status: string }>
>;
const queryRawMock = jest.fn<() => Promise<{ id: string }[]>>();
const transactionMock = {
  portfolioCorporateAction: { deleteMany: jest.fn<DeleteManyMock>() },
  portfolioProfileAnalyticsAggregate: { deleteMany: jest.fn<DeleteManyMock>() },
  portfolioProfileTimelineAggregate: { deleteMany: jest.fn<DeleteManyMock>() },
  analyticsJourney: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  account: { deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock> },
  billingSubscription: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  portfolioAccount: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  portfolioImportBatch: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  legalAcceptance: {
    updateMany: jest.fn() as jest.MockedFunction<UpdateMock>,
  },
  portfolioPosition: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  portfolioTaxImportBatch: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  portfolioTaxLot: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  portfolioTransaction: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  portfolioValuationSnapshot: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  profile: { update: jest.fn() as jest.MockedFunction<UpdateMock> },
  profileCapitalLossCarryforward: {
    deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock>,
  },
  session: { deleteMany: jest.fn() as jest.MockedFunction<DeleteManyMock> },
  user: {
    findFirst: userFindFirstMock,
    update: userUpdateMock,
  },
};
const prismaMock = {
  $transaction: jest.fn(
    async (
      callback: (
        client: typeof transactionMock & { $queryRaw: typeof queryRawMock },
      ) => Promise<unknown>,
    ) => callback({ ...transactionMock, $queryRaw: queryRawMock }),
  ),
  user: {
    findFirst: userFindFirstMock,
  },
};

jest.mock('@/lib/prisma', () => ({
  prisma: prismaMock,
}));

jest.mock('@/lib/billing/subscription-cancellation', () => ({
  cancelBillingSubscriptionForProfile: cancelBillingSubscriptionForProfileMock,
}));

jest.mock('@/lib/billing/stripe-customer-erasure', () => ({
  eraseStripeCustomerForProfile: eraseStripeCustomerForProfileMock,
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    LEGAL_AUDIT_SECRET: 'test-legal-audit-secret-with-enough-length',
  }),
}));

describe('account deletion repository', () => {
  beforeEach(() => {
    prismaMock.$transaction.mockClear();
    queryRawMock.mockResolvedValue([{ id: 'profile-1' }]);
    legacyBilling.mockReturnValue(false);
    invalidateDashboard.mockClear();
    invalidateAccount.mockClear();
    cancelBillingSubscriptionForProfileMock.mockReset();
    cancelBillingSubscriptionForProfileMock.mockResolvedValue({
      canceled: false,
      ok: true,
    });
    eraseStripeCustomerForProfileMock.mockReset();
    eraseStripeCustomerForProfileMock.mockResolvedValue({
      ok: true,
      status: 'deleted',
    });
    userFindFirstMock.mockReset();
    userUpdateMock.mockReset();

    for (const model of Object.values(transactionMock)) {
      for (const method of Object.values(model)) {
        method.mockReset();
      }
    }
    transactionMock.billingSubscription.deleteMany.mockResolvedValue({
      count: 1,
    });
    transactionMock.legalAcceptance.updateMany.mockResolvedValue({
      count: 1,
    });
  });

  it('removes owned data before anonymizing the user and profile', async () => {
    userFindFirstMock.mockResolvedValue({
      profile: {
        id: 'profile-1',
        portfolioAccounts: [{ id: 'account-1' }],
        taxCapitalLossCarryforwards: [],
      },
      email: 'owner@example.com',
      id: 'user-1',
      profileId: 'profile-1',
    });
    const { deleteUserAccount } = await import('./account-deletion-repository');

    await expect(
      deleteUserAccount({
        email: 'Owner@Example.com',
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toEqual({ ok: true });

    expect(transactionMock.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
    expect(eraseStripeCustomerForProfileMock).not.toHaveBeenCalled();
    expect(cancelBillingSubscriptionForProfileMock).not.toHaveBeenCalled();
    expect(
      transactionMock.portfolioProfileAnalyticsAggregate.deleteMany,
    ).toHaveBeenCalledWith({ where: { profileId: 'profile-1' } });
    expect(
      transactionMock.portfolioProfileTimelineAggregate.deleteMany,
    ).toHaveBeenCalledWith({ where: { profileId: 'profile-1' } });
    expect(
      transactionMock.portfolioCorporateAction.deleteMany,
    ).toHaveBeenCalledWith({
      where: { portfolioAccount: { profileId: 'profile-1' } },
    });
    expect(invalidateDashboard).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'profile-1' }),
    );
    expect(invalidateAccount).toHaveBeenCalledWith({
      profileId: 'profile-1',
      accountId: 'account-1',
    });
    expect(
      transactionMock.portfolioValuationSnapshot.deleteMany,
    ).toHaveBeenCalledWith({
      where: {
        portfolioPosition: {
          portfolioAccount: {
            profileId: 'profile-1',
          },
        },
      },
    });
    expect(
      transactionMock.portfolioImportBatch.deleteMany,
    ).toHaveBeenCalledWith({
      where: { profileId: 'profile-1' },
    });
    expect(transactionMock.billingSubscription.deleteMany).toHaveBeenCalledWith(
      {
        where: { profileId: 'profile-1' },
      },
    );
    expect(transactionMock.legalAcceptance.updateMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { profileId: 'profile-1' },
          { userId: 'user-1' },
          { subjectHash: expect.any(String) },
        ],
      },
      data: {
        deletedAccountAt: expect.any(Date),
        ipHash: null,
        profileId: null,
        retentionUntil: expect.any(Date),
        userAgent: null,
        userId: null,
      },
    });
    expect(
      transactionMock.portfolioTransaction.deleteMany,
    ).toHaveBeenCalledWith({
      where: {
        portfolioAccount: {
          profileId: 'profile-1',
        },
      },
    });
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: expect.objectContaining({
        deletedAt: expect.any(Date),
        email: null,
        name: null,
      }),
    });
    expect(transactionMock.profile.update).toHaveBeenCalledWith({
      where: { id: 'profile-1' },
      data: expect.objectContaining({
        deletedAt: expect.any(Date),
        displayName: null,
        taxHouseholdStatus: null,
      }),
    });
    expect(transactionMock.analyticsJourney.deleteMany).toHaveBeenCalledWith({
      where: { profileId: 'profile-1' },
    });
    expect(
      transactionMock.profile.update.mock.invocationCallOrder[0],
    ).toBeLessThan(
      transactionMock.analyticsJourney.deleteMany.mock.invocationCallOrder[0]!,
    );
  });

  it('does not delete data when the active user is missing', async () => {
    userFindFirstMock.mockResolvedValue(null);
    const { deleteUserAccount } = await import('./account-deletion-repository');

    await expect(
      deleteUserAccount({
        email: 'owner@example.com',
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toEqual({ code: 'missing-user', ok: false });
    expect(transactionMock.session.deleteMany).not.toHaveBeenCalled();
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it('stops deletion when Stripe subscription cancellation fails', async () => {
    legacyBilling.mockReturnValue(true);
    userFindFirstMock.mockResolvedValue({ id: 'user-1' });
    cancelBillingSubscriptionForProfileMock.mockResolvedValue({ ok: false });
    const { deleteUserAccount } = await import('./account-deletion-repository');

    await expect(
      deleteUserAccount({
        email: 'owner@example.com',
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      code: 'subscription-cancel-failed',
      ok: false,
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(transactionMock.session.deleteMany).not.toHaveBeenCalled();
    expect(eraseStripeCustomerForProfileMock).not.toHaveBeenCalled();
  });

  it('continues local account deletion when best-effort Stripe customer erasure fails', async () => {
    userFindFirstMock.mockResolvedValue({
      profile: {
        id: 'profile-1',
        portfolioAccounts: [{ id: 'account-1' }],
        taxCapitalLossCarryforwards: [],
      },
      email: 'owner@example.com',
      id: 'user-1',
      profileId: 'profile-1',
    });
    legacyBilling.mockReturnValue(true);
    eraseStripeCustomerForProfileMock.mockResolvedValue({
      ok: false,
      status: 'failed',
    });
    const { deleteUserAccount } = await import('./account-deletion-repository');

    await expect(
      deleteUserAccount({
        email: 'owner@example.com',
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toEqual({ ok: true });

    expect(eraseStripeCustomerForProfileMock).toHaveBeenCalledWith('profile-1');
    expect(prismaMock.$transaction).toHaveBeenCalled();
  });
});
