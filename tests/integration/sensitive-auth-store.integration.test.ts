/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import { getRedisClient } from '@/lib/redis';
import {
  consumeSensitiveAuthByUserId,
  createSensitiveAuthRedisKey,
  findSensitiveAuthReadinessByUserId,
  markSensitiveAuthCompletedByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';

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

describe('sensitive auth store integration', () => {
  const userId = `integration:${Date.now()}:sensitive-auth`;
  const key = createSensitiveAuthRedisKey({
    environment: 'test',
    sessionToken: 'session-a',
    purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
    userId,
  });
  const otherPurposeKey = createSensitiveAuthRedisKey({
    environment: 'test',
    sessionToken: 'session-a',
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId,
  });

  beforeEach(async () => {
    const redis = await getRedisClient();
    await Promise.all([redis.del(key), redis.del(otherPurposeKey)]);
  });

  afterAll(async () => {
    const redis = await getRedisClient();
    await Promise.all([redis.del(key), redis.del(otherPurposeKey)]);
    await redis.quit();
    globalThis.redisClient = undefined;
    globalThis.redisConnectionPromise = undefined;
  });

  it('stores, reads, and consumes one Redis-backed step-up marker', async () => {
    await expect(
      markSensitiveAuthCompletedByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
        userId,
      }),
    ).resolves.toBe(true);

    mockSession = 'session-b';
    const input = { userId, purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion };
    await expect(findSensitiveAuthReadinessByUserId(input)).resolves.toBeNull();
    await expect(consumeSensitiveAuthByUserId(input)).resolves.toBe(false);
    mockSession = 'session-a';
    await expect(
      findSensitiveAuthReadinessByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
        userId,
      }),
    ).resolves.toEqual({
      expiresAt: expect.any(Date),
      verifiedAt: expect.any(Date),
    });
    await expect(
      findSensitiveAuthReadinessByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
        userId,
      }),
    ).resolves.toBeNull();
    await expect(
      consumeSensitiveAuthByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
        userId,
      }),
    ).resolves.toBe(true);
    await expect(
      findSensitiveAuthReadinessByUserId({
        purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
        userId,
      }),
    ).resolves.toBeNull();
  });
});
