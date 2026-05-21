/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';

import { getRedisClient } from '@/lib/redis';
import { createRateLimitRedisKey } from '@/lib/rate-limit/keys';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

jest.mock('server-only', () => ({}));

describe('rate-limit integration', () => {
  const actor = `integration:${Date.now()}:auth-signin`;
  const key = createRateLimitRedisKey({
    actor,
    environment: 'test',
    policyName: RATE_LIMIT_POLICY_NAMES.authSignin,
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
    delete process.env.RATE_LIMIT_REDIS_IN_TESTS;
  });

  it('persists sliding-window attempts in Redis and rejects after the policy limit', async () => {
    const allowedResults = await Promise.all(
      Array.from({ length: 10 }, () =>
        enforceRateLimit({
          actor,
          actorType: 'ip',
          policyName: RATE_LIMIT_POLICY_NAMES.authSignin,
          route: '/api/auth/signin',
        }),
      ),
    );

    expect(allowedResults.every((result) => result.ok)).toBe(true);

    await expect(
      enforceRateLimit({
        actor,
        actorType: 'ip',
        policyName: RATE_LIMIT_POLICY_NAMES.authSignin,
        route: '/api/auth/signin',
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: 'limited',
    });
  });
});
beforeAll(() => {
  process.env.RATE_LIMIT_REDIS_IN_TESTS = 'true';
});
