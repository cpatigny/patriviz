import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const recordDecision = jest.fn();
import { USER_ROLES, USER_STATUSES } from '@/lib/constants/auth';

const userCountMock = jest.fn<(input?: unknown) => Promise<number>>();
const userFindManyMock = jest.fn<(input: unknown) => Promise<unknown[]>>();
const userFindFirstMock = jest.fn<(input: unknown) => Promise<unknown>>();
const userUpdateMock = jest.fn<(input: unknown) => Promise<unknown>>();
const queryRawMock = jest.fn<(...input: unknown[]) => Promise<unknown[]>>();
const sessionCountMock = jest.fn<(input: unknown) => Promise<number>>();
const sessionAggregateMock = jest.fn<(input: unknown) => Promise<unknown>>();
const sessionDeleteManyMock = jest.fn<(input: unknown) => Promise<unknown>>();
const deleteUserAccountMock =
  jest.fn<
    (input: {
      cancelBillingSubscription?: boolean;
      email: string;
      profileId: string;
      userId: string;
    }) => Promise<
      | { ok: true }
      | { code: 'missing-user' | 'subscription-cancel-failed'; ok: false }
    >
  >();
const legacyBilling = jest.fn(() => false);
jest.mock('@/lib/config/private-app-mode', () => ({
  isLegacyBillingEnabled: legacyBilling,
}));
const invalidateCaches = jest.fn<() => Promise<void>>();
const deleteUserAccountInTransactionMock = jest.fn<
  (
    transaction: unknown,
    input: {
      cancelBillingSubscription?: boolean;
      deletedAt: Date;
      email: string;
      profileId: string;
      userId: string;
    },
  ) => Promise<
    | { ok: true; invalidateCaches: typeof invalidateCaches }
    | { code: 'missing-user'; ok: false }
  >
>();
const cancelAdminBillingSubscriptionForProfileMock = jest.fn<
  (input: unknown) => Promise<
    | {
        canceled: boolean;
        ok: true;
        operation: unknown;
        refundAmountCents: number;
        refunded: boolean;
      }
    | { code: string; ok: false; operation: unknown }
  >
>();
const findAdminBillingOperationsByTargetUserIdMock =
  jest.fn<(targetUserId: string, take?: number) => Promise<unknown[]>>();
const findAdminLegalAcceptancesBySubjectMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioAccountCountMock =
  jest.fn<(input: unknown) => Promise<number>>();
const portfolioAccountAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const portfolioAccountFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const portfolioPositionCountMock =
  jest.fn<(input: unknown) => Promise<number>>();
const portfolioPositionAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const portfolioTransactionCountMock =
  jest.fn<(input: unknown) => Promise<number>>();
const portfolioTransactionAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const portfolioValuationSnapshotCountMock =
  jest.fn<(input: unknown) => Promise<number>>();
const portfolioValuationSnapshotAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const portfolioImportBatchCountMock =
  jest.fn<(input: unknown) => Promise<number>>();
const portfolioImportBatchAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const portfolioTaxImportBatchCountMock =
  jest.fn<(input: unknown) => Promise<number>>();
const portfolioTaxImportBatchAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const portfolioTaxLotCountMock = jest.fn<(input: unknown) => Promise<number>>();
const portfolioTaxLotAggregateMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const transactionMock = jest.fn<
  (
    callback: (transaction: {
      $queryRaw: typeof queryRawMock;
      session: {
        deleteMany: typeof sessionDeleteManyMock;
      };
      user: {
        count: typeof userCountMock;
        findFirst: typeof userFindFirstMock;
        update: typeof userUpdateMock;
      };
    }) => Promise<unknown>,
  ) => Promise<unknown>
>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: transactionMock,
    user: {
      count: userCountMock,
      findFirst: userFindFirstMock,
      findMany: userFindManyMock,
      update: userUpdateMock,
    },
    session: {
      aggregate: sessionAggregateMock,
      count: sessionCountMock,
    },
    portfolioAccount: {
      aggregate: portfolioAccountAggregateMock,
      count: portfolioAccountCountMock,
      findMany: portfolioAccountFindManyMock,
    },
    portfolioPosition: {
      aggregate: portfolioPositionAggregateMock,
      count: portfolioPositionCountMock,
    },
    portfolioTransaction: {
      aggregate: portfolioTransactionAggregateMock,
      count: portfolioTransactionCountMock,
    },
    portfolioValuationSnapshot: {
      aggregate: portfolioValuationSnapshotAggregateMock,
      count: portfolioValuationSnapshotCountMock,
    },
    portfolioImportBatch: {
      aggregate: portfolioImportBatchAggregateMock,
      count: portfolioImportBatchCountMock,
    },
    portfolioTaxImportBatch: {
      aggregate: portfolioTaxImportBatchAggregateMock,
      count: portfolioTaxImportBatchCountMock,
    },
    portfolioTaxLot: {
      aggregate: portfolioTaxLotAggregateMock,
      count: portfolioTaxLotCountMock,
    },
  },
}));

jest.mock('@/lib/auth/account-deletion-repository', () => ({
  deleteUserAccount: deleteUserAccountMock,
  deleteUserAccountInTransaction: deleteUserAccountInTransactionMock,
}));

jest.mock('@/lib/billing/admin-billing-workflow', () => ({
  cancelAdminBillingSubscriptionForProfile:
    cancelAdminBillingSubscriptionForProfileMock,
}));

jest.mock('@/lib/billing/admin-billing-operation-repository', () => ({
  recordPrivateAdminDecision: recordDecision,
  findAdminBillingOperationsByTargetUserId:
    findAdminBillingOperationsByTargetUserIdMock,
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  findAdminLegalAcceptancesBySubject: findAdminLegalAcceptancesBySubjectMock,
}));

describe('listAdminAccountPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userCountMock.mockImplementation(async (input?: unknown) =>
      JSON.stringify(input).includes('"ADMIN"') ? 1 : 21,
    );
    userFindManyMock.mockResolvedValue([
      createUserRecord('user-1', 'owner@example.com'),
      createUserRecord('user-2', 'viewer@example.com'),
    ]);
    transactionMock.mockImplementation(async (callback) =>
      callback({
        $queryRaw: queryRawMock,
        user: {
          count: userCountMock,
          findFirst: userFindFirstMock,
          update: userUpdateMock,
        },
        session: {
          deleteMany: sessionDeleteManyMock,
        },
      }),
    );
  });

  it('loads only the requested user page', async () => {
    const { listAdminAccountPage } =
      await import('./accounts-admin-repository');

    const result = await listAdminAccountPage({
      currentPage: 2,
      pageSize: 20,
    });

    expect(userFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        where: { deletedAt: null },
      }),
    );
    expect(result).toMatchObject({
      adminCount: 1,
      currentPage: 2,
      pageCount: 2,
      totalCount: 21,
    });
    expect(result.items).toEqual([
      expect.objectContaining({
        email: 'owner@example.com',
      }),
      expect.objectContaining({
        email: 'viewer@example.com',
      }),
    ]);
  });

  it('applies role and search filters to paginated user lists', async () => {
    const { listAdminAccountPage } =
      await import('./accounts-admin-repository');

    await listAdminAccountPage({
      currentPage: 1,
      pageSize: 20,
      query: 'owner',
      role: USER_ROLES.admin,
    });

    expect(userFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.any(Array),
          deletedAt: null,
          role: { in: [USER_ROLES.admin, USER_ROLES.owner] },
        }),
      }),
    );
  });

  it('clamps requested pages past the end before querying', async () => {
    const { listAdminAccountPage } =
      await import('./accounts-admin-repository');

    await listAdminAccountPage({
      currentPage: 99,
      pageSize: 20,
    });

    expect(userFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
      }),
    );
  });
});

describe('findAdminAccountDetailById', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userFindFirstMock.mockResolvedValue({
      ...createUserRecord('user-1', 'owner@example.com'),
      accounts: [{ provider: 'google', type: 'oauth' }],
      profile: {
        ...createUserRecord('user-1', 'owner@example.com').profile,
        createdAt: new Date('2026-01-02T03:04:05.000Z'),
      },
    });
    userCountMock.mockResolvedValue(1);
    sessionCountMock.mockResolvedValue(2);
    portfolioAccountCountMock.mockResolvedValue(3);
    portfolioPositionCountMock.mockResolvedValue(4);
    portfolioTransactionCountMock.mockResolvedValue(5);
    portfolioValuationSnapshotCountMock.mockResolvedValue(6);
    portfolioImportBatchCountMock.mockResolvedValue(7);
    portfolioTaxImportBatchCountMock.mockResolvedValue(8);
    portfolioTaxLotCountMock.mockResolvedValue(9);
    sessionAggregateMock.mockResolvedValue({
      _max: { expires: new Date('2026-01-05T00:00:00.000Z') },
    });
    portfolioAccountAggregateMock.mockResolvedValue({
      _max: { updatedAt: new Date('2026-01-03T00:00:00.000Z') },
    });
    portfolioAccountFindManyMock.mockResolvedValue([
      {
        id: 'portfolio-account-1',
        isArchived: false,
        kind: 'CTO',
        name: 'Compte titres',
      },
    ]);
    portfolioPositionAggregateMock.mockResolvedValue({
      _max: { updatedAt: null },
    });
    portfolioTransactionAggregateMock.mockResolvedValue({
      _max: { updatedAt: new Date('2026-01-04T00:00:00.000Z') },
    });
    portfolioValuationSnapshotAggregateMock.mockResolvedValue({
      _max: { updatedAt: null },
    });
    portfolioImportBatchAggregateMock.mockResolvedValue({
      _max: { updatedAt: null },
    });
    portfolioTaxImportBatchAggregateMock.mockResolvedValue({
      _max: { updatedAt: null },
    });
    portfolioTaxLotAggregateMock.mockResolvedValue({
      _max: { updatedAt: null },
    });
    findAdminBillingOperationsByTargetUserIdMock.mockResolvedValue([
      {
        action: 'BAN',
        id: 'operation-1',
        status: 'COMPLETED',
      },
    ]);
    findAdminLegalAcceptancesBySubjectMock.mockResolvedValue([
      {
        id: 'acceptance-1',
        source: 'APP_GATE',
      },
    ]);
  });

  it('loads one active user with non-financial admin detail counts', async () => {
    const { findAdminAccountDetailById } =
      await import('./accounts-admin-repository');

    const result = await findAdminAccountDetailById('user-1');

    expect(userFindFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deletedAt: null,
          id: 'user-1',
        },
      }),
    );
    expect(portfolioTransactionCountMock).toHaveBeenCalledWith({
      where: {
        portfolioAccount: {
          profileId: 'user-1-profile',
        },
      },
    });
    expect(portfolioAccountFindManyMock).toHaveBeenCalledWith({
      orderBy: [{ isArchived: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        isArchived: true,
        kind: true,
        name: true,
      },
      where: { profileId: 'user-1-profile' },
    });
    expect(findAdminBillingOperationsByTargetUserIdMock).toHaveBeenCalledWith(
      'user-1',
      10,
    );
    expect(findAdminLegalAcceptancesBySubjectMock).toHaveBeenCalledWith({
      profileId: 'user-1-profile',
      userId: 'user-1',
    });
    expect(result).toMatchObject({
      adminCount: 1,
      adminBillingOperations: [
        {
          action: 'BAN',
          id: 'operation-1',
          status: 'COMPLETED',
        },
      ],
      authProviders: [{ provider: 'google', type: 'oauth' }],
      counts: {
        portfolioAccounts: 3,
        portfolioImportBatches: 7,
        portfolioPositions: 4,
        portfolioTaxImportBatches: 8,
        portfolioTaxLots: 9,
        portfolioTransactions: 5,
        portfolioValuations: 6,
        sessions: 2,
      },
      email: 'owner@example.com',
      latestPortfolioActivityAt: new Date('2026-01-04T00:00:00.000Z'),
      latestSessionExpiresAt: new Date('2026-01-05T00:00:00.000Z'),
      legalAcceptances: [
        {
          id: 'acceptance-1',
          source: 'APP_GATE',
        },
      ],
      portfolioAccounts: [
        {
          id: 'portfolio-account-1',
          isArchived: false,
          kind: 'CTO',
          name: 'Compte titres',
        },
      ],
      profileCreatedAt: new Date('2026-01-02T03:04:05.000Z'),
    });
  });

  it('returns null when the user is deleted or missing', async () => {
    userFindFirstMock.mockResolvedValue(null);
    const { findAdminAccountDetailById } =
      await import('./accounts-admin-repository');

    await expect(
      findAdminAccountDetailById('missing-user'),
    ).resolves.toBeNull();
    expect(sessionCountMock).not.toHaveBeenCalled();
  });
});

describe('updateAdminAccountRole', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    cancelAdminBillingSubscriptionForProfileMock.mockResolvedValue({
      canceled: false,
      ok: true,
      operation: {},
      refundAmountCents: 0,
      refunded: false,
    });
    transactionMock.mockImplementation(async (callback) =>
      callback({
        $queryRaw: queryRawMock,
        user: {
          count: userCountMock,
          findFirst: userFindFirstMock,
          update: userUpdateMock,
        },
        session: {
          deleteMany: sessionDeleteManyMock,
        },
      }),
    );
    userCountMock.mockResolvedValue(1);
  });

  it('promotes an active user to admin', async () => {
    userFindFirstMock.mockResolvedValue({
      email: 'viewer@example.com',
      id: 'user-2',
      role: USER_ROLES.user,
    });
    const { updateAdminAccountRole } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountRole({
        confirmation: 'CONFIRMER',
        currentUserRole: USER_ROLES.owner,
        currentUserId: 'user-1',
        role: USER_ROLES.admin,
        userId: 'user-2',
      }),
    ).resolves.toEqual({ ok: true });

    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: { role: USER_ROLES.admin },
    });
  });

  it('rejects role changes from non-owner admins', async () => {
    const { updateAdminAccountRole, UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountRole({
        confirmation: 'CONFIRMER',
        currentUserRole: USER_ROLES.admin,
        currentUserId: 'admin-user',
        role: USER_ROLES.admin,
        userId: 'user-2',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.forbidden,
      ok: false,
    });
    expect(userFindFirstMock).not.toHaveBeenCalled();
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects demoting yourself from admin', async () => {
    userFindFirstMock.mockResolvedValue({
      email: 'owner@example.com',
      id: 'user-1',
      role: USER_ROLES.admin,
    });
    const { updateAdminAccountRole, UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountRole({
        confirmation: 'CONFIRMER',
        currentUserRole: USER_ROLES.owner,
        currentUserId: 'user-1',
        role: USER_ROLES.user,
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.selfDemotion,
      ok: false,
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects demoting the last admin', async () => {
    userFindFirstMock.mockResolvedValue({
      email: 'owner@example.com',
      id: 'user-2',
      role: USER_ROLES.admin,
    });
    userCountMock.mockResolvedValue(0);
    const { updateAdminAccountRole, UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountRole({
        confirmation: 'CONFIRMER',
        currentUserRole: USER_ROLES.owner,
        currentUserId: 'user-1',
        role: USER_ROLES.user,
        userId: 'user-2',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.lastAdmin,
      ok: false,
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects demoting the configured owner account', async () => {
    userFindFirstMock.mockResolvedValue({
      email: 'owner@example.com',
      id: 'owner-user',
      role: USER_ROLES.admin,
    });
    const { updateAdminAccountRole, UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountRole({
        confirmation: 'CONFIRMER',
        currentUserRole: USER_ROLES.owner,
        currentUserId: 'other-admin',
        ownerEmail: 'OWNER@example.com',
        role: USER_ROLES.user,
        userId: 'owner-user',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.ownerDemotion,
      ok: false,
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects demoting a persisted owner role even if ADMIN_EMAIL changed', async () => {
    userFindFirstMock.mockResolvedValue({
      email: 'original-owner@example.com',
      id: 'owner-user',
      role: USER_ROLES.owner,
    });
    const { updateAdminAccountRole, UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountRole({
        confirmation: 'CONFIRMER',
        currentUserRole: USER_ROLES.owner,
        currentUserId: 'other-admin',
        ownerEmail: 'new-admin@example.com',
        role: USER_ROLES.user,
        userId: 'owner-user',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.ownerDemotion,
      ok: false,
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects missing users', async () => {
    userFindFirstMock.mockResolvedValue(null);
    const { updateAdminAccountRole, UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountRole({
        confirmation: 'CONFIRMER',
        currentUserRole: USER_ROLES.owner,
        currentUserId: 'user-1',
        role: USER_ROLES.admin,
        userId: 'missing-user',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.notFound,
      ok: false,
    });
  });

  it('rejects role changes when confirmation does not match the target', async () => {
    userFindFirstMock.mockResolvedValue({
      email: 'viewer@example.com',
      id: 'user-2',
      role: USER_ROLES.user,
    });
    const { updateAdminAccountRole, UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountRole({
        confirmation: 'wrong@example.com',
        currentUserRole: USER_ROLES.owner,
        currentUserId: 'user-1',
        role: USER_ROLES.admin,
        userId: 'user-2',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.confirmationMismatch,
      ok: false,
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });
});

describe('updateAdminAccountStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    transactionMock.mockImplementation(async (callback) =>
      callback({
        $queryRaw: queryRawMock,
        session: {
          deleteMany: sessionDeleteManyMock,
        },
        user: {
          count: userCountMock,
          findFirst: userFindFirstMock,
          update: userUpdateMock,
        },
      }),
    );
  });

  it('bans a regular user and clears existing sessions', async () => {
    queryRawMock.mockResolvedValue([
      {
        email: 'viewer@example.com',
        id: 'user-2',
        profileId: 'profile-2',
        role: USER_ROLES.user,
        status: USER_STATUSES.active,
      },
    ]);
    const { updateAdminAccountStatus } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountStatus({
        confirmation: 'CONFIRMER',
        currentUserId: 'admin-user',
        status: USER_STATUSES.banned,
        userId: 'user-2',
      }),
    ).resolves.toEqual({ ok: true });

    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: 'user-2' },
      data: { status: USER_STATUSES.banned },
    });
    expect(recordDecision).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: 'BAN', targetUserId: 'user-2' }),
    );
    expect(cancelAdminBillingSubscriptionForProfileMock).not.toHaveBeenCalled();
    expect(sessionDeleteManyMock).toHaveBeenCalledWith({
      where: { userId: 'user-2' },
    });
    const [sqlParts, lockedUserId] = queryRawMock.mock.calls[0] ?? [];
    expect(String(sqlParts)).toContain('FOR UPDATE');
    expect(lockedUserId).toBe('user-2');
  });

  it('rejects banning when Stripe subscription cancellation fails', async () => {
    legacyBilling.mockReturnValueOnce(true);
    cancelAdminBillingSubscriptionForProfileMock.mockResolvedValue({
      code: 'STRIPE_CANCEL_FAILED',
      ok: false,
      operation: {},
    });
    queryRawMock.mockResolvedValue([
      {
        email: 'viewer@example.com',
        id: 'user-2',
        profileId: 'profile-2',
        role: USER_ROLES.user,
        status: USER_STATUSES.active,
      },
    ]);
    const { updateAdminAccountStatus, UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountStatus({
        confirmation: 'CONFIRMER',
        currentUserId: 'admin-user',
        status: USER_STATUSES.banned,
        userId: 'user-2',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.subscriptionCancelFailed,
      ok: false,
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
    expect(sessionDeleteManyMock).not.toHaveBeenCalled();
  });

  it('rejects banning yourself', async () => {
    queryRawMock.mockResolvedValue([
      {
        email: 'admin@example.com',
        id: 'admin-user',
        profileId: 'profile-admin',
        role: USER_ROLES.admin,
        status: USER_STATUSES.active,
      },
    ]);
    const { updateAdminAccountStatus, UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountStatus({
        confirmation: 'CONFIRMER',
        currentUserId: 'admin-user',
        status: USER_STATUSES.banned,
        userId: 'admin-user',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.selfBan,
      ok: false,
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects banning privileged accounts before demotion', async () => {
    queryRawMock.mockResolvedValue([
      {
        email: 'other-admin@example.com',
        id: 'other-admin',
        profileId: 'profile-admin',
        role: USER_ROLES.admin,
        status: USER_STATUSES.active,
      },
    ]);
    const { updateAdminAccountStatus, UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      updateAdminAccountStatus({
        confirmation: 'CONFIRMER',
        currentUserId: 'admin-user',
        status: USER_STATUSES.banned,
        userId: 'other-admin',
      }),
    ).resolves.toEqual({
      code: UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.protectedUser,
      ok: false,
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });
});

describe('forceSignOutAdminAccount', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    transactionMock.mockImplementation(async (callback) =>
      callback({
        $queryRaw: queryRawMock,
        session: {
          deleteMany: sessionDeleteManyMock,
        },
        user: {
          count: userCountMock,
          findFirst: userFindFirstMock,
          update: userUpdateMock,
        },
      }),
    );
  });

  it('deletes persisted sessions for a regular user', async () => {
    userFindFirstMock.mockResolvedValue({
      id: 'user-2',
      role: USER_ROLES.user,
    });
    const { forceSignOutAdminAccount } =
      await import('./accounts-admin-repository');

    await expect(
      forceSignOutAdminAccount({
        confirmation: 'CONFIRMER',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.admin,
        userId: 'user-2',
      }),
    ).resolves.toEqual({ ok: true });

    expect(sessionDeleteManyMock).toHaveBeenCalledWith({
      where: { userId: 'user-2' },
    });
  });

  it('rejects force sign-out for the current admin session owner', async () => {
    userFindFirstMock.mockResolvedValue({
      id: 'admin-user',
      role: USER_ROLES.admin,
    });
    const { forceSignOutAdminAccount, FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      forceSignOutAdminAccount({
        confirmation: 'CONFIRMER',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.admin,
        userId: 'admin-user',
      }),
    ).resolves.toEqual({
      code: FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.selfSignOut,
      ok: false,
    });
    expect(sessionDeleteManyMock).not.toHaveBeenCalled();
  });

  it('allows only the owner to force sign-out another admin', async () => {
    userFindFirstMock.mockResolvedValue({
      id: 'other-admin',
      role: USER_ROLES.admin,
    });
    const { forceSignOutAdminAccount, FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      forceSignOutAdminAccount({
        confirmation: 'CONFIRMER',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.admin,
        userId: 'other-admin',
      }),
    ).resolves.toEqual({
      code: FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.forbidden,
      ok: false,
    });
    expect(sessionDeleteManyMock).not.toHaveBeenCalled();

    await expect(
      forceSignOutAdminAccount({
        confirmation: 'CONFIRMER',
        currentUserId: 'owner-user',
        currentUserRole: USER_ROLES.owner,
        userId: 'other-admin',
      }),
    ).resolves.toEqual({ ok: true });
    expect(sessionDeleteManyMock).toHaveBeenCalledWith({
      where: { userId: 'other-admin' },
    });
  });

  it('rejects force sign-out for an owner account', async () => {
    userFindFirstMock.mockResolvedValue({
      id: 'owner-user',
      role: USER_ROLES.owner,
    });
    const { forceSignOutAdminAccount, FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS } =
      await import('./accounts-admin-repository');

    await expect(
      forceSignOutAdminAccount({
        confirmation: 'CONFIRMER',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.owner,
        userId: 'owner-user',
      }),
    ).resolves.toEqual({
      code: FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.forbidden,
      ok: false,
    });
    expect(sessionDeleteManyMock).not.toHaveBeenCalled();
  });
});

describe('deleteAdminAccount', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    cancelAdminBillingSubscriptionForProfileMock.mockResolvedValue({
      canceled: false,
      ok: true,
      operation: {},
      refundAmountCents: 0,
      refunded: false,
    });
    deleteUserAccountMock.mockResolvedValue({ ok: true });
    deleteUserAccountInTransactionMock.mockResolvedValue({
      ok: true,
      invalidateCaches,
    });
    transactionMock.mockImplementation(async (callback) =>
      callback({
        $queryRaw: queryRawMock,
        session: {
          deleteMany: sessionDeleteManyMock,
        },
        user: {
          count: userCountMock,
          findFirst: userFindFirstMock,
          update: userUpdateMock,
        },
      }),
    );
  });

  it('deletes a regular user through the shared account deletion repository', async () => {
    queryRawMock.mockResolvedValue([
      {
        email: 'viewer@example.com',
        id: 'user-2',
        profileId: 'profile-2',
        role: USER_ROLES.user,
        status: USER_STATUSES.active,
      },
    ]);
    const { deleteAdminAccount } = await import('./accounts-admin-repository');

    await expect(
      deleteAdminAccount({
        confirmation: 'SUPPRIMER',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.owner,
        ownerEmail: 'owner@example.com',
        userId: 'user-2',
      }),
    ).resolves.toEqual({ ok: true });

    expect(cancelAdminBillingSubscriptionForProfileMock).not.toHaveBeenCalled();
    expect(recordDecision).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'ADMIN_DELETE',
        targetUserId: 'user-2',
      }),
    );
    expect(invalidateCaches).toHaveBeenCalledTimes(1);
    expect(deleteUserAccountInTransactionMock).toHaveBeenCalledWith(
      expect.objectContaining({ $queryRaw: queryRawMock }),
      {
        cancelBillingSubscription: false,
        deletedAt: expect.any(Date),
        email: 'viewer@example.com',
        profileId: 'profile-2',
        userId: 'user-2',
      },
    );
    const [sqlParts, lockedUserId] = queryRawMock.mock.calls[0] ?? [];
    expect(String(sqlParts)).toContain('FOR UPDATE');
    expect(lockedUserId).toBe('user-2');
  });

  it('rejects deletion from non-owner admins before loading the target user', async () => {
    const { DELETE_ADMIN_ACCOUNT_ERRORS, deleteAdminAccount } =
      await import('./accounts-admin-repository');

    await expect(
      deleteAdminAccount({
        confirmation: 'SUPPRIMER',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.admin,
        userId: 'user-2',
      }),
    ).resolves.toEqual({
      code: DELETE_ADMIN_ACCOUNT_ERRORS.forbidden,
      ok: false,
    });
    expect(queryRawMock).not.toHaveBeenCalled();
    expect(deleteUserAccountInTransactionMock).not.toHaveBeenCalled();
  });

  it('rejects deleting the current admin account', async () => {
    queryRawMock.mockResolvedValue([
      {
        email: 'admin@example.com',
        id: 'admin-user',
        profileId: 'profile-admin',
        role: USER_ROLES.admin,
        status: USER_STATUSES.active,
      },
    ]);
    const { DELETE_ADMIN_ACCOUNT_ERRORS, deleteAdminAccount } =
      await import('./accounts-admin-repository');

    await expect(
      deleteAdminAccount({
        confirmation: 'SUPPRIMER',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.owner,
        userId: 'admin-user',
      }),
    ).resolves.toEqual({
      code: DELETE_ADMIN_ACCOUNT_ERRORS.selfDeletion,
      ok: false,
    });
    expect(deleteUserAccountInTransactionMock).not.toHaveBeenCalled();
  });

  it('rejects deleting privileged accounts before demotion', async () => {
    queryRawMock.mockResolvedValue([
      {
        email: 'other-admin@example.com',
        id: 'other-admin',
        profileId: 'profile-admin',
        role: USER_ROLES.admin,
        status: USER_STATUSES.active,
      },
    ]);
    const { DELETE_ADMIN_ACCOUNT_ERRORS, deleteAdminAccount } =
      await import('./accounts-admin-repository');

    await expect(
      deleteAdminAccount({
        confirmation: 'SUPPRIMER',
        currentUserId: 'owner-user',
        currentUserRole: USER_ROLES.owner,
        userId: 'other-admin',
      }),
    ).resolves.toEqual({
      code: DELETE_ADMIN_ACCOUNT_ERRORS.protectedUser,
      ok: false,
    });
    expect(deleteUserAccountInTransactionMock).not.toHaveBeenCalled();
  });

  it('rejects deleting the configured owner account even if its role is stale', async () => {
    queryRawMock.mockResolvedValue([
      {
        email: 'owner@example.com',
        id: 'owner-user',
        profileId: 'profile-owner',
        role: USER_ROLES.user,
        status: USER_STATUSES.active,
      },
    ]);
    const { DELETE_ADMIN_ACCOUNT_ERRORS, deleteAdminAccount } =
      await import('./accounts-admin-repository');

    await expect(
      deleteAdminAccount({
        confirmation: 'SUPPRIMER',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.owner,
        ownerEmail: 'OWNER@example.com',
        userId: 'owner-user',
      }),
    ).resolves.toEqual({
      code: DELETE_ADMIN_ACCOUNT_ERRORS.protectedUser,
      ok: false,
    });
    expect(deleteUserAccountInTransactionMock).not.toHaveBeenCalled();
  });

  it('rejects deletion when confirmation is not exact', async () => {
    const { DELETE_ADMIN_ACCOUNT_ERRORS, deleteAdminAccount } =
      await import('./accounts-admin-repository');

    await expect(
      deleteAdminAccount({
        confirmation: 'supprimer',
        currentUserId: 'admin-user',
        currentUserRole: USER_ROLES.owner,
        userId: 'user-2',
      }),
    ).resolves.toEqual({
      code: DELETE_ADMIN_ACCOUNT_ERRORS.confirmationMismatch,
      ok: false,
    });
    expect(queryRawMock).not.toHaveBeenCalled();
    expect(deleteUserAccountInTransactionMock).not.toHaveBeenCalled();
  });
});

function createUserRecord(id: string, email: string) {
  return {
    email,
    id,
    name: 'Owner',
    profile: {
      displayName: 'Owner Profile',
      id: `${id}-profile`,
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwardTaxYear: null,
      taxCapitalLossCarryforwards: [],
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    },
    role: USER_ROLES.user,
    status: USER_STATUSES.active,
  };
}
