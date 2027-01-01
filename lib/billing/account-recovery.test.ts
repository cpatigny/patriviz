import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

const createAdminBillingOperationMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const updateAdminBillingOperationMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const getStripeClientMock = jest.fn<(...args: unknown[]) => unknown>();
const captureServerErrorMock = jest.fn<(...args: unknown[]) => void>();
const prismaUserFindFirstMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const prismaProfileFindUniqueMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const prismaTransactionMock =
  jest.fn<
    (
      callback: (transaction: typeof transactionMock) => Promise<unknown>,
    ) => Promise<unknown>
  >();

const transactionMock = {
  $queryRaw: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  adminBillingOperation: {
    update: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  },
  session: {
    deleteMany: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  },
  user: {
    update: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
  },
};

jest.mock('server-only', () => ({}));

jest.mock('./admin-billing-operation-repository', () => ({
  createAdminBillingOperation: createAdminBillingOperationMock,
  updateAdminBillingOperation: updateAdminBillingOperationMock,
}));

jest.mock('./stripe', () => ({
  getStripeClient: getStripeClientMock,
}));

jest.mock('@/lib/observability/server-error-tracking', () => ({
  captureServerError: captureServerErrorMock,
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: prismaTransactionMock,
    user: {
      findFirst: prismaUserFindFirstMock,
    },
    profile: {
      findUnique: prismaProfileFindUniqueMock,
    },
  },
}));

describe('recoverPaidAccountAccess', () => {
  const stripeMock = {
    customers: {
      update: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    subscriptions: {
      update: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
  };

  afterEach(() => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
  });
  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    jest.clearAllMocks();
    createAdminBillingOperationMock.mockResolvedValue({
      id: 'operation-1',
      idempotencyKey: 'admin-billing-operation:operation-1',
    });
    updateAdminBillingOperationMock.mockResolvedValue({});
    getStripeClientMock.mockReturnValue(stripeMock);
    stripeMock.customers.update.mockResolvedValue({});
    stripeMock.subscriptions.update.mockResolvedValue({});
    prismaUserFindFirstMock
      .mockResolvedValueOnce(createRecoveryUser('source-user', 'profile-paid'))
      .mockResolvedValueOnce(
        createRecoveryUser('target-user', 'profile-empty', {
          billingSubscription: null,
        }),
      );
    prismaProfileFindUniqueMock.mockResolvedValue(null);
    transactionMock.$queryRaw
      .mockResolvedValueOnce([{ id: 'source-user', profileId: 'profile-paid' }])
      .mockResolvedValueOnce([
        { id: 'target-user', profileId: 'profile-empty' },
      ]);
    transactionMock.user.update.mockResolvedValue({});
    transactionMock.session.deleteMany.mockResolvedValue({});
    transactionMock.adminBillingOperation.update.mockResolvedValue({});
    prismaTransactionMock.mockImplementation(async (callback) =>
      callback(transactionMock),
    );
  });

  it('rejects private recovery before touching billing data or Stripe', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { recoverPaidAccountAccess } = await import('./account-recovery');
    await expect(
      recoverPaidAccountAccess({
        adminUserId: 'admin-1',
        confirmation: 'CONFIRMER',
        sourceUserId: 'source-user',
        targetUserId: 'target-user',
        evidenceNote: 'Verified account evidence',
      }),
    ).resolves.toEqual({ ok: false, code: 'NO_RECOVERABLE_SUBSCRIPTION' });
    expect(createAdminBillingOperationMock).not.toHaveBeenCalled();
    expect(prismaTransactionMock).not.toHaveBeenCalled();
    expect(getStripeClientMock).not.toHaveBeenCalled();
  });

  it('updates Stripe metadata and swaps profile access locally', async () => {
    const { recoverPaidAccountAccess } = await import('./account-recovery');

    await expect(
      recoverPaidAccountAccess({
        adminUserId: 'admin-1',
        confirmation: 'CONFIRMER',
        evidenceNote: 'Facture Stripe in_123 vérifiée.',
        sourceUserId: 'source-user',
        targetUserId: 'target-user',
      }),
    ).resolves.toEqual({ ok: true });

    expect(createAdminBillingOperationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ACCOUNT_RECOVERY',
        adminUserId: 'admin-1',
        refundPolicy: 'NOT_APPLICABLE',
        targetUserId: 'source-user',
      }),
    );
    expect(stripeMock.customers.update).toHaveBeenCalledWith(
      'cus_123',
      {
        email: 'target-user@example.com',
        metadata: {
          adminBillingOperationId: 'operation-1',
          profileId: 'profile-paid',
          recoveredBy: 'ADMIN_ACCOUNT_RECOVERY',
          userId: 'target-user',
        },
      },
      {
        idempotencyKey: 'admin-billing-operation:operation-1:customer-metadata',
      },
    );
    expect(stripeMock.subscriptions.update).toHaveBeenCalledWith(
      'sub_123',
      expect.objectContaining({
        metadata: expect.objectContaining({
          profileId: 'profile-paid',
          userId: 'target-user',
        }),
      }),
      {
        idempotencyKey:
          'admin-billing-operation:operation-1:subscription-metadata',
      },
    );
    expect(transactionMock.user.update).toHaveBeenCalledWith({
      data: {
        profileId: 'profile-paid',
        status: 'ACTIVE',
      },
      where: { id: 'target-user' },
    });
    expect(transactionMock.user.update).toHaveBeenCalledWith({
      data: {
        profileId: 'profile-empty',
        status: 'BANNED',
      },
      where: { id: 'source-user' },
    });
    expect(transactionMock.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'source-user' },
    });
    expect(updateAdminBillingOperationMock).toHaveBeenLastCalledWith(
      'operation-1',
      expect.objectContaining({
        status: 'COMPLETED',
        stripeCustomerId: 'cus_123',
        stripeSubscriptionId: 'sub_123',
      }),
    );
  });

  it('rejects a target profile that already has local data', async () => {
    prismaUserFindFirstMock.mockReset();
    prismaUserFindFirstMock
      .mockResolvedValueOnce(createRecoveryUser('source-user', 'profile-paid'))
      .mockResolvedValueOnce(
        createRecoveryUser('target-user', 'profile-target', {
          billingSubscription: null,
          portfolioAccounts: 1,
        }),
      );
    const { recoverPaidAccountAccess } = await import('./account-recovery');

    await expect(
      recoverPaidAccountAccess({
        adminUserId: 'admin-1',
        confirmation: 'CONFIRMER',
        evidenceNote: 'Facture Stripe in_123 vérifiée.',
        sourceUserId: 'source-user',
        targetUserId: 'target-user',
      }),
    ).resolves.toEqual({ code: 'TARGET_NOT_EMPTY', ok: false });
    expect(stripeMock.customers.update).not.toHaveBeenCalled();
    expect(prismaTransactionMock).not.toHaveBeenCalled();
  });

  it('returns a dedicated error when the target user does not exist', async () => {
    prismaUserFindFirstMock.mockReset();
    prismaUserFindFirstMock
      .mockResolvedValueOnce(createRecoveryUser('source-user', 'profile-paid'))
      .mockResolvedValueOnce(null);
    const { recoverPaidAccountAccess } = await import('./account-recovery');

    await expect(
      recoverPaidAccountAccess({
        adminUserId: 'admin-1',
        confirmation: 'CONFIRMER',
        evidenceNote: 'Facture Stripe in_123 vérifiée.',
        sourceUserId: 'source-user',
        targetUserId: 'missing-user',
      }),
    ).resolves.toEqual({ code: 'TARGET_NOT_FOUND', ok: false });
    expect(stripeMock.customers.update).not.toHaveBeenCalled();
    expect(prismaTransactionMock).not.toHaveBeenCalled();
  });

  it('returns a dedicated error when the submitted target id is a profile id', async () => {
    prismaUserFindFirstMock.mockReset();
    prismaUserFindFirstMock
      .mockResolvedValueOnce(createRecoveryUser('source-user', 'profile-paid'))
      .mockResolvedValueOnce(null);
    prismaProfileFindUniqueMock.mockResolvedValueOnce({ id: 'profile-target' });
    const { recoverPaidAccountAccess } = await import('./account-recovery');

    await expect(
      recoverPaidAccountAccess({
        adminUserId: 'admin-1',
        confirmation: 'CONFIRMER',
        evidenceNote: 'Facture Stripe in_123 vérifiée.',
        sourceUserId: 'source-user',
        targetUserId: 'profile-target',
      }),
    ).resolves.toEqual({ code: 'TARGET_PROFILE_ID_PROVIDED', ok: false });
    expect(stripeMock.customers.update).not.toHaveBeenCalled();
    expect(prismaTransactionMock).not.toHaveBeenCalled();
  });

  it('rejects a source profile without a paid subscription', async () => {
    prismaUserFindFirstMock.mockReset();
    prismaUserFindFirstMock
      .mockResolvedValueOnce(
        createRecoveryUser('source-user', 'profile-free', {
          billingSubscription: {
            plan: 'FREE',
            stripeCustomerId: null,
            stripeSubscriptionId: null,
            subscriptionStatus: 'NONE',
          },
        }),
      )
      .mockResolvedValueOnce(
        createRecoveryUser('target-user', 'profile-empty'),
      );
    const { recoverPaidAccountAccess } = await import('./account-recovery');

    await expect(
      recoverPaidAccountAccess({
        adminUserId: 'admin-1',
        confirmation: 'CONFIRMER',
        evidenceNote: 'Facture Stripe in_123 vérifiée.',
        sourceUserId: 'source-user',
        targetUserId: 'target-user',
      }),
    ).resolves.toEqual({ code: 'NO_RECOVERABLE_SUBSCRIPTION', ok: false });
    expect(stripeMock.subscriptions.update).not.toHaveBeenCalled();
  });
});

function createRecoveryUser(
  id: string,
  profileId: string,
  overrides: {
    billingSubscription?: unknown;
    portfolioAccounts?: number;
  } = {},
) {
  return {
    email: `${id}@example.com`,
    id,
    profile: {
      _count: {
        portfolioAccounts: overrides.portfolioAccounts ?? 0,
        portfolioImports: 0,
        portfolioTaxImports: 0,
        taxCapitalLossCarryforwards: 0,
      },
      billingSubscription:
        overrides.billingSubscription === undefined
          ? {
              plan: 'PRO',
              stripeCustomerId: 'cus_123',
              stripeSubscriptionId: 'sub_123',
              subscriptionStatus: 'ACTIVE',
            }
          : overrides.billingSubscription,
      displayName: null,
      id: profileId,
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    },
    profileId,
    role: 'USER',
    status: 'ACTIVE',
  };
}
