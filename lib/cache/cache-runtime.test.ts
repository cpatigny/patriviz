/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { z } from 'zod';

import { CACHE_SCOPES } from './cache-keys';

jest.mock('server-only', () => ({}));

const redisMock = {
  incr: jest.fn<(...args: unknown[]) => Promise<number>>(),
  eval: jest.fn<(...args: unknown[]) => Promise<number>>(),
  del: jest.fn<(...args: unknown[]) => Promise<number>>(),
  get: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
  scan: jest.fn<
    (...args: unknown[]) => Promise<{ cursor: string; keys: string[] }>
  >(),
  set: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
};
const writeServerLogMock = jest.fn();

jest.mock('@/lib/redis', () => ({
  getRedisClient: jest.fn(async () => redisMock),
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

const schema = z.object({
  generatedAt: z.date().optional(),
  total: z.number(),
});

describe('cache runtime', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns a typed hit for valid cached JSON', async () => {
    redisMock.get.mockResolvedValue(JSON.stringify({ total: 42 }));
    const { readCache } = await import('./cache-runtime');

    await expect(
      readCache({
        name: 'summary',
        parts: ['profile-1'],
        schema,
        scope: CACHE_SCOPES.dashboard,
      }),
    ).resolves.toEqual({
      hit: true,
      value: { total: 42 },
    });
  });

  it('fails open and deletes invalid cached payloads', async () => {
    redisMock.get.mockResolvedValue(JSON.stringify({ total: 'bad' }));
    redisMock.del.mockResolvedValue(1);
    const { readCache } = await import('./cache-runtime');

    await expect(
      readCache({
        name: 'summary',
        parts: ['profile-1'],
        schema,
        scope: CACHE_SCOPES.dashboard,
      }),
    ).resolves.toEqual({ hit: false, value: null });
    expect(redisMock.del).toHaveBeenCalledWith(expect.any(String));
  });

  it('writes validated payloads with a TTL', async () => {
    redisMock.set.mockResolvedValue('OK');
    const { writeCache } = await import('./cache-runtime');

    await expect(
      writeCache({
        name: 'summary',
        parts: ['profile-1'],
        schema,
        scope: CACHE_SCOPES.dashboard,
        ttlSeconds: 60,
        value: { total: 42 },
      }),
    ).resolves.toBe(true);
    expect(redisMock.set).toHaveBeenCalledWith(
      expect.stringMatching(/^patriviz:test:cache:v1:dashboard:summary:/),
      JSON.stringify({ total: 42 }),
      { EX: 60 },
    );
  });

  it('loads and writes through on cache misses', async () => {
    redisMock.eval.mockResolvedValue(1);
    redisMock.get.mockResolvedValue(null);
    redisMock.set.mockResolvedValue('OK');
    const load = jest.fn(async () => ({ total: 42 }));
    const { readThroughCache } = await import('./cache-runtime');

    await expect(
      readThroughCache({
        load,
        name: 'summary',
        parts: ['profile-1'],
        schema,
        scope: CACHE_SCOPES.dashboard,
        ttlSeconds: 60,
      }),
    ).resolves.toEqual({ total: 42 });
    expect(load).toHaveBeenCalledTimes(1);
    expect(redisMock.eval).toHaveBeenCalledWith(
      expect.stringContaining("redis.call('GET'"),
      {
        keys: [
          'patriviz:test:cache:v1:dashboard:summary',
          expect.stringMatching(/^patriviz:test:cache:v1:dashboard:summary:/),
        ],
        arguments: ['0', JSON.stringify({ total: 42 }), '60'],
      },
    );
  });
  it('does not republish a cache miss after an intervening invalidation', async () => {
    redisMock.get.mockResolvedValueOnce(null).mockResolvedValueOnce('8');
    redisMock.eval.mockResolvedValueOnce(0);
    const { invalidateCache, readThroughCache } =
      await import('./cache-runtime');
    const entry = {
      name: 'summary',
      parts: ['profile-1'],
      scope: CACHE_SCOPES.dashboard,
    };
    const result = await readThroughCache({
      ...entry,
      schema,
      ttlSeconds: 60,
      load: async () => {
        await invalidateCache(entry);
        return { total: 43 };
      },
    });
    expect(result.total).toBe(43);
    expect(redisMock.incr).toHaveBeenCalledWith(
      'patriviz:test:cache:v1:dashboard:summary',
    );
    expect(redisMock.eval).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        arguments: ['8', JSON.stringify({ total: 43 }), '60'],
      }),
    );
    expect(redisMock.set).not.toHaveBeenCalled();
  });

  it('returns read-through cache hits without calling the loader', async () => {
    redisMock.get.mockResolvedValue(JSON.stringify({ total: 42 }));
    const load = jest.fn(async () => ({ total: 0 }));
    const { readThroughCache } = await import('./cache-runtime');

    await expect(
      readThroughCache({
        load,
        name: 'summary',
        parts: ['profile-1'],
        schema,
        scope: CACHE_SCOPES.dashboard,
        ttlSeconds: 60,
      }),
    ).resolves.toEqual({ total: 42 });
    expect(load).not.toHaveBeenCalled();
    expect(redisMock.set).not.toHaveBeenCalled();
  });

  it('round-trips Date values without turning them into strings', async () => {
    redisMock.set.mockResolvedValue('OK');
    redisMock.get.mockImplementation(async () => {
      const [, rawValue] = redisMock.set.mock.calls[0] ?? [];
      return typeof rawValue === 'string' ? rawValue : null;
    });
    const { readCache, writeCache } = await import('./cache-runtime');
    const generatedAt = new Date('2026-05-21T10:00:00.000Z');

    await writeCache({
      name: 'summary',
      parts: ['profile-1'],
      schema,
      scope: CACHE_SCOPES.dashboard,
      ttlSeconds: 60,
      value: { generatedAt, total: 42 },
    });

    await expect(
      readCache({
        name: 'summary',
        parts: ['profile-1'],
        schema,
        scope: CACHE_SCOPES.dashboard,
      }),
    ).resolves.toEqual({
      hit: true,
      value: { generatedAt, total: 42 },
    });
  });

  it('invalidates exact keys and cache families', async () => {
    redisMock.del.mockResolvedValue(1);
    redisMock.scan.mockResolvedValueOnce({
      cursor: '0',
      keys: ['cache-key-1', 'cache-key-2'],
    });
    const { invalidateCache } = await import('./cache-runtime');

    await expect(
      invalidateCache({
        name: 'summary',
        parts: ['profile-1'],
        scope: CACHE_SCOPES.dashboard,
      }),
    ).resolves.toBe(1);
    await expect(
      invalidateCache({
        name: 'summary',
        scope: CACHE_SCOPES.dashboard,
      }),
    ).resolves.toBe(1);
    expect(redisMock.scan).toHaveBeenCalledWith('0', {
      COUNT: 100,
      MATCH: 'patriviz:test:cache:v1:dashboard:summary:*',
    });
  });

  it('fails open when Redis is unavailable', async () => {
    const { getRedisClient } = await import('@/lib/redis');
    jest.mocked(getRedisClient).mockRejectedValueOnce(new Error('offline'));
    const { readCache } = await import('./cache-runtime');

    await expect(
      readCache({
        name: 'summary',
        parts: ['profile-1'],
        schema,
        scope: CACHE_SCOPES.dashboard,
      }),
    ).resolves.toEqual({ hit: false, value: null });
  });
});
