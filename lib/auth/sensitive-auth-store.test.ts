/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));
let mockSession: string | null = 'session-a';
jest.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'authjs.session-token' && mockSession
        ? { value: mockSession }
        : undefined,
  }),
}));

const redisMock = {
  del: jest.fn<(...args: unknown[]) => Promise<number>>(),
  get: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
  getDel: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
  pTTL: jest.fn<(...args: unknown[]) => Promise<number>>(),
  set: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
};

jest.mock('@/lib/redis', () => ({
  getRedisClient: jest.fn(async () => redisMock),
}));

describe('sensitive auth store', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('builds environment-scoped keys without exposing the raw user id', async () => {
    const { createSensitiveAuthRedisKey } =
      await import('./sensitive-auth-store');
    const key = createSensitiveAuthRedisKey({
      environment: 'Preview/Branch',
      sessionToken: 'session-a',
      purpose: 'Account Deletion',
      userId: 'user-1',
    });

    expect(key).toMatch(
      /^patriviz:preview-branch:sensitive-auth:v2:account-deletion:[a-f0-9]{64}$/,
    );
    expect(key).not.toContain('user-1');
    expect(key).not.toContain('session-a');
  });

  it('fails closed without an authenticated session cookie', async () => {
    const {
      markSensitiveAuthCompletedByUserId,
      consumeSensitiveAuthByUserId,
      findSensitiveAuthReadinessByUserId,
      SENSITIVE_AUTH_PURPOSES,
    } = await import('./sensitive-auth-store');
    const input = {
      purpose: SENSITIVE_AUTH_PURPOSES.dataExport,
      userId: 'user-1',
    };
    mockSession = null;
    try {
      await expect(markSensitiveAuthCompletedByUserId(input)).resolves.toBe(
        false,
      );
      await expect(
        findSensitiveAuthReadinessByUserId(input),
      ).resolves.toBeNull();
      await expect(consumeSensitiveAuthByUserId(input)).resolves.toBe(false);
      expect(redisMock.set).not.toHaveBeenCalled();
      expect(redisMock.getDel).not.toHaveBeenCalled();
    } finally {
      mockSession = 'session-a';
    }
  });

  it('stores a step-up marker with the configured reauth TTL', async () => {
    redisMock.set.mockResolvedValue('OK');
    const { markSensitiveAuthCompletedByUserId, SENSITIVE_AUTH_PURPOSES } =
      await import('./sensitive-auth-store');

    await expect(
      markSensitiveAuthCompletedByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
        userId: 'user-1',
      }),
    ).resolves.toBe(true);
    expect(redisMock.set).toHaveBeenCalledWith(
      expect.stringMatching(
        /^patriviz:test:sensitive-auth:v2:account-deletion:[a-f0-9]{64}$/,
      ),
      expect.any(String),
      { PX: 300_000 },
    );
  });

  it('reads valid readiness with a Redis-derived expiration timestamp', async () => {
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    redisMock.get.mockResolvedValue('2026-05-21T10:00:00.000Z');
    redisMock.pTTL.mockResolvedValue(12_000);
    const { findSensitiveAuthReadinessByUserId, SENSITIVE_AUTH_PURPOSES } =
      await import('./sensitive-auth-store');

    await expect(
      findSensitiveAuthReadinessByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
        userId: 'user-1',
      }),
    ).resolves.toEqual({
      expiresAt: new Date(13_000),
      verifiedAt: new Date('2026-05-21T10:00:00.000Z'),
    });
    nowSpy.mockRestore();
  });

  it('clears malformed markers and treats them as not ready', async () => {
    redisMock.get.mockResolvedValue('not-a-date');
    redisMock.pTTL.mockResolvedValue(12_000);
    redisMock.del.mockResolvedValue(1);
    const { findSensitiveAuthReadinessByUserId, SENSITIVE_AUTH_PURPOSES } =
      await import('./sensitive-auth-store');

    await expect(
      findSensitiveAuthReadinessByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
        userId: 'user-1',
      }),
    ).resolves.toBeNull();
    expect(redisMock.del).toHaveBeenCalledWith(expect.any(String));
  });

  it('consumes readiness atomically with Redis GETDEL', async () => {
    redisMock.getDel.mockResolvedValue('2026-05-21T10:00:00.000Z');
    const { consumeSensitiveAuthByUserId, SENSITIVE_AUTH_PURPOSES } =
      await import('./sensitive-auth-store');

    await expect(
      consumeSensitiveAuthByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
        userId: 'user-1',
      }),
    ).resolves.toBe(true);
    expect(redisMock.getDel).toHaveBeenCalledWith(
      expect.stringMatching(
        /^patriviz:test:sensitive-auth:v2:account-deletion:[a-f0-9]{64}$/,
      ),
    );
  });
});
