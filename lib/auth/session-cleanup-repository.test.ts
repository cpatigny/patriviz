/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));

type DeleteManyMock = (args: unknown) => Promise<{ count: number }>;

const sessionDeleteManyMock = jest.fn() as jest.MockedFunction<DeleteManyMock>;
const prismaMock = {
  session: {
    deleteMany: sessionDeleteManyMock,
  },
};

jest.mock('@/lib/prisma', () => ({
  prisma: prismaMock,
}));

describe('session cleanup repository', () => {
  beforeEach(() => {
    sessionDeleteManyMock.mockReset();
    sessionDeleteManyMock.mockResolvedValue({ count: 0 });
  });

  it('deletes only Auth.js sessions that expired before the cleanup clock', async () => {
    const now = new Date('2026-05-26T03:15:00.000Z');
    sessionDeleteManyMock.mockResolvedValueOnce({ count: 3 });
    const { cleanupExpiredAuthSessions } =
      await import('./session-cleanup-repository');

    await expect(cleanupExpiredAuthSessions({ now })).resolves.toEqual({
      deletedSessions: 3,
    });

    expect(sessionDeleteManyMock).toHaveBeenCalledWith({
      where: {
        expires: {
          lt: now,
        },
      },
    });
  });
});
