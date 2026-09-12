/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));

type CreateMock = (args: unknown) => Promise<unknown>;
type FindFirstMock = (args: unknown) => Promise<unknown>;
type FindManyMock = (args: unknown) => Promise<unknown>;
type UpdateMock = (args: unknown) => Promise<unknown>;

const createMock = jest.fn() as jest.MockedFunction<CreateMock>;
const findFirstMock = jest.fn() as jest.MockedFunction<FindFirstMock>;
const findManyMock = jest.fn() as jest.MockedFunction<FindManyMock>;
const updateMock = jest.fn() as jest.MockedFunction<UpdateMock>;
const findBillingMock = jest.fn<() => Promise<unknown>>();
const findWithdrawalMock = jest.fn<() => Promise<unknown>>();
const lockProfileMock = jest.fn<() => Promise<void>>();
jest.mock('./withdrawal-repository', () => ({
  lockWithdrawalBillingProfile: (...args: []) => lockProfileMock(...args),
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: (fn: (tx: unknown) => unknown) =>
      fn({
        billingSubscription: { findUnique: findBillingMock },
        billingWithdrawal: { findUnique: findWithdrawalMock },
        adminBillingOperation: { create: createMock },
      }),
    adminBillingOperation: {
      create: createMock,
      findFirst: findFirstMock,
      findMany: findManyMock,
      update: updateMock,
    },
  },
}));

describe('admin billing operation repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    findBillingMock.mockResolvedValue({ stripeSubscriptionId: 'sub_123' });
    findWithdrawalMock.mockResolvedValue(null);
  });

  it('lets an administrative action proceed but reserves its refund to an existing withdrawal', async () => {
    findWithdrawalMock.mockResolvedValue({ id: 'withdrawal-1' });
    const { createAdminBillingOperation } =
      await import('./admin-billing-operation-repository');
    await createAdminBillingOperation({
      action: 'BAN',
      targetProfileId: 'profile-1',
      refundPolicy: 'PRORATED_REFUND',
    });
    expect(lockProfileMock).toHaveBeenCalled();
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ refundPolicy: 'NO_REFUND' }),
      }),
    );
  });

  it('creates a pending operation with a stable idempotency key', async () => {
    createMock.mockImplementation(async (args) => {
      const data = (args as { data: Record<string, unknown> }).data;

      return {
        ...data,
        completedAt: null,
        createdAt: new Date('2026-06-03T10:00:00.000Z'),
        errorCode: null,
        errorMessage: null,
        failedAt: null,
        refundAmountCents: null,
        refundCurrency: null,
        status: 'PENDING',
        stripeCustomerId: null,
        stripePaymentIntentId: null,
        stripeRefundId: null,
        stripeSubscriptionId: null,
        updatedAt: new Date('2026-06-03T10:00:00.000Z'),
      };
    });
    const { createAdminBillingOperation } =
      await import('./admin-billing-operation-repository');

    const operation = await createAdminBillingOperation({
      action: 'BAN',
      adminUserId: 'admin-1',
      internalNote: '  abus detecte  ',
      reason: 'ABUSE_OR_QUOTA_CIRCUMVENTION',
      refundPolicy: 'PRORATED_REFUND',
      targetProfileId: 'profile-1',
      targetUserId: 'user-1',
    });

    expect(operation.idempotencyKey).toBe(
      `admin-billing-operation:${operation.id}`,
    );
    expect(createMock).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'BAN',
        adminUserId: 'admin-1',
        internalNote: 'abus detecte',
        reason: 'ABUSE_OR_QUOTA_CIRCUMVENTION',
        refundPolicy: 'PRORATED_REFUND',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
      select: expect.any(Object),
    });
  });

  it('marks terminal statuses with their matching timestamp', async () => {
    updateMock.mockResolvedValue({
      id: 'operation-1',
      status: 'COMPLETED',
    });
    const { updateAdminBillingOperation } =
      await import('./admin-billing-operation-repository');

    await updateAdminBillingOperation('operation-1', {
      refundAmountCents: 450,
      refundCurrency: 'eur',
      status: 'COMPLETED',
      stripeRefundId: 're_123',
    });

    expect(updateMock).toHaveBeenCalledWith({
      data: expect.objectContaining({
        completedAt: expect.any(Date),
        refundAmountCents: 450,
        refundCurrency: 'eur',
        status: 'COMPLETED',
        stripeRefundId: 're_123',
      }),
      select: expect.any(Object),
      where: { id: 'operation-1' },
    });
  });

  it('reads the newest ban operation for a target user', async () => {
    findFirstMock.mockResolvedValue({ id: 'operation-1' });
    const { findLatestBanAdminBillingOperationByTargetUserId } =
      await import('./admin-billing-operation-repository');

    await expect(
      findLatestBanAdminBillingOperationByTargetUserId('user-1'),
    ).resolves.toEqual({ id: 'operation-1' });
    expect(findFirstMock).toHaveBeenCalledWith({
      orderBy: { createdAt: 'desc' },
      select: expect.any(Object),
      where: {
        action: 'BAN',
        targetUserId: 'user-1',
      },
    });
  });
});
