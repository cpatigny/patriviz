/** @jest-environment node */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { listAdminWithdrawals as listAdminWithdrawalsContract } from './admin-withdrawal-repository';

jest.mock('server-only', () => ({}));

const findManyMock = jest.fn<(args: unknown) => Promise<unknown[]>>();
const findBoundaryMock = jest.fn<(args: unknown) => Promise<unknown>>();
const findUsersMock = jest.fn<(args: unknown) => Promise<unknown[]>>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    billingWithdrawal: { findMany: findManyMock, findFirst: findBoundaryMock },
    user: { findMany: findUsersMock },
  },
}));

let listAdminWithdrawals: typeof listAdminWithdrawalsContract;

const submittedAt = new Date('2026-09-13T12:00:00.000Z');
const row = {
  id: 'withdrawal-2',
  userId: 'user-1',
  profileId: 'profile-1',
  name: 'Alice Exemple',
  email: 'alice@example.test',
  subscriptionId: 'sub_example',
  concludedAt: submittedAt,
  submittedAt,
  deadlineAt: submittedAt,
  canceledAt: null,
  paymentPlanAt: null,
  status: 'ACCEPTED',
  errorCode: null,
  emailStatus: 'pending',
  emailSentAt: null,
  emailLastAttemptAt: null,
  refunds: [],
};

describe('admin withdrawal repository', () => {
  beforeEach(async () => {
    ({ listAdminWithdrawals } = await import('./admin-withdrawal-repository'));
    jest.clearAllMocks();
    findManyMock.mockResolvedValue([row]);
    findBoundaryMock.mockResolvedValue({ id: row.id, submittedAt });
    findUsersMock.mockResolvedValue([
      { id: row.userId, profileId: row.profileId },
    ]);
  });

  it('returns minimal summaries and looks up account identities once per page', async () => {
    findManyMock.mockResolvedValue([
      row,
      { ...row, id: 'withdrawal-1', profileId: 'old-profile' },
    ]);
    const result = await listAdminWithdrawals({});

    expect(result.items.map((item) => item.accountExists)).toEqual([
      true,
      false,
    ]);
    expect(result.nextCursor).toBeNull();
    expect(findUsersMock).toHaveBeenCalledTimes(1);
    expect(findUsersMock).toHaveBeenCalledWith({
      select: { id: true, profileId: true },
      where: {
        deletedAt: null,
        OR: [
          { id: row.userId, profileId: row.profileId },
          { id: row.userId, profileId: 'old-profile' },
        ],
      },
    });
    const args = findManyMock.mock.calls[0]?.[0];
    expect(args).toEqual(
      expect.objectContaining({
        take: 21,
        orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      }),
    );
    for (const forbidden of [
      'receiptText',
      'receiptHtml',
      'consentId',
      'claimToken',
      'emailClaimToken',
      'customerId',
      'emailMessageId',
      'idempotencyKey',
      'paymentIntentId',
    ]) {
      expect(JSON.stringify(args)).not.toContain(`"${forbidden}"`);
      expect(result.items[0]).not.toHaveProperty(forbidden);
    }
  });

  it('bounds retrieval to fifty items plus one and performs no account query for an empty page', async () => {
    findManyMock.mockResolvedValue([]);
    expect(await listAdminWithdrawals({ limit: 500 })).toEqual({
      items: [],
      nextCursor: null,
    });
    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({ take: 51 }),
    );
    expect(findUsersMock).not.toHaveBeenCalled();
  });

  it.each([
    { query: 'x'.repeat(161) },
    { userId: '' },
    { profileId: ' '.repeat(3) },
    { after: 'x'.repeat(2049) },
    { after: 'malformed' },
    { limit: -1 },
    { limit: 1.5 },
    { limit: Number.NaN },
  ])(
    'rejects malformed or unbounded filters without reading the database: %j',
    async (input) => {
      expect(await listAdminWithdrawals(input)).toEqual({
        items: [],
        nextCursor: null,
      });
      expect(findManyMock).not.toHaveBeenCalled();
      expect(findBoundaryMock).not.toHaveBeenCalled();
    },
  );

  it('continues using a date and id keyset, with both identity scopes on the boundary', async () => {
    const filters = {
      userId: row.userId,
      profileId: row.profileId,
      status: 'ACCEPTED' as const,
      query: ' Alice ',
      attention: true,
      limit: 1,
    };
    findManyMock.mockResolvedValue([row, { ...row, id: 'withdrawal-1' }]);
    const first = await listAdminWithdrawals(filters);
    expect(first.items).toHaveLength(1);
    expect(first.nextCursor).toEqual(expect.any(String));

    await listAdminWithdrawals({ ...filters, after: first.nextCursor! });
    expect(findBoundaryMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            expect.objectContaining({
              userId: row.userId,
              profileId: row.profileId,
            }),
            { id: row.id, submittedAt },
          ]),
        }),
      }),
    );
    expect(findManyMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            {
              OR: [
                { submittedAt: { lt: submittedAt } },
                { submittedAt, id: { lt: row.id } },
              ],
            },
          ]),
        }),
        take: 2,
      }),
    );
  });

  it('preserves the continuation when the boundary completes while older matching requests remain', async () => {
    const filters = {
      userId: row.userId,
      profileId: row.profileId,
      status: 'MANUAL_REVIEW' as const,
      attention: true,
      limit: 1,
    };
    const pending = { ...row, status: 'MANUAL_REVIEW' };
    const older = { ...pending, id: 'withdrawal-1' };
    findManyMock.mockResolvedValue([pending, older]);
    const first = await listAdminWithdrawals(filters);

    // The boundary is now completed: mutable predicates cannot match it anymore.
    findBoundaryMock.mockImplementation(async (args) =>
      JSON.stringify(args).includes('"status"') ||
      JSON.stringify(args).includes('"emailStatus"') ||
      JSON.stringify(args).includes('"refunds"')
        ? null
        : { id: row.id },
    );
    findManyMock.mockResolvedValue([older]);
    const next = await listAdminWithdrawals({
      ...filters,
      after: first.nextCursor!,
    });
    expect(next.items.map(({ id }) => id)).toEqual([older.id]);
    expect(findBoundaryMock).toHaveBeenCalledWith({
      select: { id: true },
      where: {
        AND: [
          { userId: row.userId, profileId: row.profileId },
          { id: row.id, submittedAt },
        ],
      },
    });
    expect(findManyMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            expect.objectContaining({
              status: 'MANUAL_REVIEW',
              AND: expect.any(Array),
            }),
          ]),
        }),
      }),
    );
  });

  it('includes refunds requiring action in attention results and excludes ordinary pending states', async () => {
    await listAdminWithdrawals({ attention: true });
    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [
                { status: 'MANUAL_REVIEW' },
                { emailStatus: { in: ['failed', 'not_configured'] } },
                {
                  refunds: {
                    some: {
                      status: { in: ['failed', 'canceled', 'requires_action'] },
                    },
                  },
                },
              ],
            },
          ],
        },
      }),
    );
  });

  it.each([
    { userId: 'other-user' },
    { profileId: 'other-profile' },
    { query: 'other-query' },
    { status: 'COMPLETED' as const },
    { attention: true },
  ])('rejects a cursor reused with changed filters: %j', async (changed) => {
    const filters = { userId: row.userId, profileId: row.profileId, limit: 1 };
    findManyMock.mockResolvedValue([row, { ...row, id: 'withdrawal-1' }]);
    const first = await listAdminWithdrawals(filters);
    findManyMock.mockClear();
    expect(
      await listAdminWithdrawals({
        ...filters,
        ...changed,
        after: first.nextCursor!,
      }),
    ).toEqual({ items: [], nextCursor: null });
    expect(findManyMock).not.toHaveBeenCalled();
    expect(findBoundaryMock).not.toHaveBeenCalled();
  });

  it('returns empty if the cursor boundary no longer exists in the requested scope', async () => {
    findManyMock.mockResolvedValue([row, { ...row, id: 'withdrawal-1' }]);
    const first = await listAdminWithdrawals({ limit: 1 });
    findManyMock.mockClear();
    findBoundaryMock.mockResolvedValue(null);
    expect(
      await listAdminWithdrawals({ limit: 1, after: first.nextCursor! }),
    ).toEqual({ items: [], nextCursor: null });
    expect(findManyMock).not.toHaveBeenCalled();
  });
});
