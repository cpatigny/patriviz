import { describe, expect, it } from '@jest/globals';

import {
  createRateLimitRedisKey,
  getRateLimitEnvironment,
  hashRateLimitActor,
} from './keys';
import { RATE_LIMIT_POLICY_NAMES } from './policies';

describe('rate-limit keys', () => {
  it('isolates Redis keys by environment and hashes actors', () => {
    const key = createRateLimitRedisKey({
      actor: '192.0.2.10',
      environment: 'production',
      policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
    });

    expect(key).toMatch(
      /^patriviz:production:rate-limit:v1:GLOBAL_REQUEST:[a-f0-9]{64}$/,
    );
    expect(key).not.toContain('192.0.2.10');
  });

  it('prefers Vercel environment labels over NODE_ENV', () => {
    expect(
      getRateLimitEnvironment({
        NODE_ENV: 'production',
        VERCEL_ENV: 'preview',
      }),
    ).toBe('preview');
  });

  it('hashes actor identifiers deterministically', () => {
    expect(hashRateLimitActor('user-1')).toBe(hashRateLimitActor('user-1'));
    expect(hashRateLimitActor('user-1')).not.toBe(hashRateLimitActor('user-2'));
  });
});
