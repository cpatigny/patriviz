/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));

type DeleteManyMock = (args: unknown) => Promise<{ count: number }>;
type FindManyMock = (args: unknown) => Promise<Array<{ id: string }>>;

const sessionFindManyMock = jest.fn() as jest.MockedFunction<FindManyMock>;
const sessionDeleteManyMock = jest.fn() as jest.MockedFunction<DeleteManyMock>;
const transactionMock = jest.fn(
  async <T>(
    callback: (transaction: typeof transactionClientMock) => Promise<T>,
  ) => callback(transactionClientMock),
);
const transactionClientMock = {
  session: {
    deleteMany: sessionDeleteManyMock,
    findMany: sessionFindManyMock,
  },
};
const prismaMock = {
  $transaction: transactionMock,
  session: {
    deleteMany: sessionDeleteManyMock,
    findMany: sessionFindManyMock,
  },
};

jest.mock('@/lib/prisma', () => ({
  prisma: prismaMock,
}));

describe('session cleanup repository', () => {
  beforeEach(() => {
    transactionMock.mockClear();
    sessionFindManyMock.mockReset();
    sessionDeleteManyMock.mockReset();
    sessionFindManyMock.mockResolvedValue([]);
    sessionDeleteManyMock.mockResolvedValue({ count: 0 });
  });

  it('deletes a bounded batch of Auth.js sessions expired before the cleanup clock', async () => {
    const now = new Date('2026-05-26T03:15:00.000Z');
    sessionFindManyMock.mockResolvedValueOnce([
      { id: 'session-1' },
      { id: 'session-2' },
      { id: 'session-3' },
    ]);
    sessionDeleteManyMock.mockResolvedValueOnce({ count: 3 });
    const { cleanupExpiredAuthSessions } =
      await import('./session-cleanup-repository');

    await expect(
      cleanupExpiredAuthSessions({ now, take: 500 }),
    ).resolves.toEqual({
      deletedSessions: 3,
    });

    expect(sessionFindManyMock).toHaveBeenCalledWith({
      orderBy: { expires: 'asc' },
      select: { id: true },
      take: 500,
      where: {
        expires: {
          lt: now,
        },
      },
    });
    expect(sessionDeleteManyMock).toHaveBeenCalledWith({
      where: { id: { in: ['session-1', 'session-2', 'session-3'] } },
    });
  });

  it('does not delete when no expired sessions are selected', async () => {
    const { cleanupExpiredAuthSessions } =
      await import('./session-cleanup-repository');

    await expect(
      cleanupExpiredAuthSessions({
        now: new Date('2026-05-26T03:15:00.000Z'),
        take: 500,
      }),
    ).resolves.toEqual({ deletedSessions: 0 });

    expect(sessionDeleteManyMock).not.toHaveBeenCalled();
  });

  it('normalizes non-positive batch limits to one row', async () => {
    const now = new Date('2026-05-26T03:15:00.000Z');
    const { cleanupExpiredAuthSessions } =
      await import('./session-cleanup-repository');

    await cleanupExpiredAuthSessions({ now, take: 0 });

    expect(sessionFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({ take: 1 }),
    );
  });
});
