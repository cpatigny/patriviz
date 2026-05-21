import {
  CACHE_SCOPES,
  createCacheRedisKey,
  createCacheRedisKeyPrefix,
  getCacheEnvironment,
} from './cache-keys';

describe('cache keys', () => {
  it('normalizes environment names for Redis key isolation', () => {
    expect(getCacheEnvironment({ VERCEL_ENV: 'Preview/Branch' })).toBe(
      'preview-branch',
    );
    expect(getCacheEnvironment({ NODE_ENV: 'production' })).toBe('production');
    expect(getCacheEnvironment({ NODE_ENV: '' })).toBe('unknown');
  });

  it('builds versioned cache keys without exposing raw identifiers', () => {
    const key = createCacheRedisKey({
      environment: 'production',
      name: 'summary',
      parts: ['profile-1', 'account-1'],
      scope: CACHE_SCOPES.account,
    });

    expect(key).toMatch(
      /^patriviz:production:cache:v1:account:summary:[a-f0-9]{64}$/,
    );
    expect(key).not.toContain('profile-1');
    expect(key).not.toContain('account-1');
  });

  it('builds scan prefixes for cache family invalidation', () => {
    expect(
      createCacheRedisKeyPrefix({
        environment: 'test',
        name: 'summary',
        scope: CACHE_SCOPES.dashboard,
      }),
    ).toBe('patriviz:test:cache:v1:dashboard:summary:');
  });
});
