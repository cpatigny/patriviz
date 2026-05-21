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
} from '@/lib/auth/sensitive-auth-store';

jest.mock('server-only', () => ({}));

describe('sensitive auth store integration', () => {
  const userId = `integration:${Date.now()}:sensitive-auth`;
  const key = createSensitiveAuthRedisKey({
    environment: 'test',
    userId,
  });

  beforeEach(async () => {
    const redis = await getRedisClient();
    await redis.del(key);
  });

  afterAll(async () => {
    const redis = await getRedisClient();
    await redis.del(key);
    await redis.quit();
    globalThis.redisClient = undefined;
    globalThis.redisConnectionPromise = undefined;
  });

  it('stores, reads, and consumes one Redis-backed step-up marker', async () => {
    await expect(markSensitiveAuthCompletedByUserId(userId)).resolves.toBe(
      true,
    );

    await expect(findSensitiveAuthReadinessByUserId(userId)).resolves.toEqual({
      expiresAt: expect.any(Date),
      verifiedAt: expect.any(Date),
    });
    await expect(consumeSensitiveAuthByUserId(userId)).resolves.toBe(true);
    await expect(
      findSensitiveAuthReadinessByUserId(userId),
    ).resolves.toBeNull();
  });
});
