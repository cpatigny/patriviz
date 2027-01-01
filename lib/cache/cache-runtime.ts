/**
 * @fileoverview Redis-backed cache helpers with fail-open behavior.
 */

import 'server-only';

import type { z } from 'zod';

import { writeServerLog } from '@/lib/observability/server-logger';
import { getRedisClient } from '@/lib/redis';

import {
  createCacheRedisKey,
  createCacheRedisKeyPrefix,
  hashCacheIdentifier,
  type CacheScope,
} from './cache-keys';

const CACHE_SCAN_COUNT = 100;

// Keep the family generation outside the key prefix scanned for deletion.
// Its cardinality is bounded by the static cache names, independent of users.
function generationKey(input: CacheInvalidateInput) {
  return createCacheRedisKeyPrefix(input).slice(0, -1);
}

// Check and publish on the Redis server. An invalidation during a slow load
// must prevent the obsolete result from being published after deletion.
const PUBLISH_IF_CURRENT = `
  if (redis.call('GET', KEYS[1]) or '0') ~= ARGV[1] then return 0 end
  redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3])
  return 1
`;

export type CacheEntryInput<TSchema extends z.ZodType> = {
  name: string;
  parts: readonly string[];
  schema: TSchema;
  scope: CacheScope;
};

export type CacheSetInput<TSchema extends z.ZodType> =
  CacheEntryInput<TSchema> & {
    ttlSeconds: number;
    value: z.output<TSchema>;
  };

export type CacheReadThroughInput<TSchema extends z.ZodType> =
  CacheEntryInput<TSchema> & {
    load: () => Promise<z.output<TSchema>>;
    ttlSeconds: number;
  };

export type CacheInvalidateInput = {
  name: string;
  parts?: readonly string[] | undefined;
  scope: CacheScope;
};

export type CacheReadResult<T> =
  | { hit: false; value: null }
  | { hit: true; value: T };

/**
 * Reads and validates one Redis cache entry.
 *
 * @param input Cache key parts and Zod schema for the serialized payload.
 * @returns Cache hit with parsed value, otherwise a miss.
 */
export async function readCache<TSchema extends z.ZodType>(
  input: CacheEntryInput<TSchema>,
): Promise<CacheReadResult<z.output<TSchema>>> {
  const key = createCacheRedisKey(input);
  const logFields = getCacheLogFields(input);

  try {
    const redis = await getRedisClient();
    const rawValue = await redis.get(key);

    if (!rawValue) {
      logCacheEvent('cache.miss', logFields);
      return { hit: false, value: null };
    }

    const parsedJson = JSON.parse(rawValue, reviveCacheJsonValue) as unknown;
    const parsedValue = input.schema.safeParse(parsedJson);

    if (!parsedValue.success) {
      await redis.del(key);
      logCacheEvent('cache.error', {
        ...logFields,
        reason: 'invalid-payload',
      });
      return { hit: false, value: null };
    }

    logCacheEvent('cache.hit', logFields);
    return { hit: true, value: parsedValue.data };
  } catch (error) {
    logCacheError('read', input, error);
    return { hit: false, value: null };
  }
}

/**
 * Writes one Redis cache entry.
 *
 * @param input Cache key parts, TTL, schema, and payload.
 * @param expectedGeneration For fills, reject any intervening invalidation.
 * @returns True when Redis accepted the cache entry.
 */
export async function writeCache<TSchema extends z.ZodType>(
  input: CacheSetInput<TSchema>,
  expectedGeneration?: string,
) {
  const key = createCacheRedisKey(input);

  try {
    const parsedValue = input.schema.safeParse(input.value);

    if (!parsedValue.success) {
      logCacheEvent('cache.error', {
        ...getCacheLogFields(input),
        reason: 'invalid-write-payload',
      });
      return false;
    }

    const redis = await getRedisClient();
    const payload = JSON.stringify(serializeCacheValue(parsedValue.data));
    const accepted =
      expectedGeneration === undefined
        ? (await redis.set(key, payload, { EX: input.ttlSeconds })) === 'OK'
        : (await redis.eval(PUBLISH_IF_CURRENT, {
            keys: [generationKey(input), key],
            arguments: [expectedGeneration, payload, String(input.ttlSeconds)],
          })) === 1;
    if (!accepted) return false;
    logCacheEvent('cache.set', {
      ...getCacheLogFields(input),
      ttlSeconds: input.ttlSeconds,
    });

    return true;
  } catch (error) {
    logCacheError('write', input, error);
    return false;
  }
}

/**
 * Reads one cache entry and populates it from the supplied loader on a miss.
 *
 * @param input Cache key parts, schema, TTL, and miss loader.
 * @returns Cached or freshly loaded value.
 */
export async function readThroughCache<TSchema extends z.ZodType>(
  input: CacheReadThroughInput<TSchema>,
): Promise<z.output<TSchema>> {
  const cachedValue = await readCache(input);

  if (cachedValue.hit) {
    return cachedValue.value;
  }

  let generation: string;
  try {
    const redis = await getRedisClient();
    generation = (await redis.get(generationKey(input))) ?? '0';
  } catch (error) {
    logCacheError('read', input, error);
    return input.load();
  }
  const value = await input.load();

  await writeCache(
    {
      name: input.name,
      parts: input.parts,
      schema: input.schema,
      scope: input.scope,
      ttlSeconds: input.ttlSeconds,
      value,
    },
    generation,
  );

  return value;
}

/**
 * Invalidates exact cache entries or a full cache family.
 *
 * @param input Cache scope/name and optional exact parts.
 * @returns Number of Redis keys removed.
 */
export async function invalidateCache(input: CacheInvalidateInput) {
  const logFields = getCacheLogFields({ ...input, parts: input.parts ?? [] });

  try {
    const redis = await getRedisClient();

    await redis.incr(generationKey(input));
    if (input.parts) {
      const key = createCacheRedisKey({
        name: input.name,
        parts: input.parts,
        scope: input.scope,
      });
      const deleted = await redis.del(key);
      logCacheEvent('cache.invalidate', { ...logFields, deleted });
      return deleted;
    }

    const prefix = createCacheRedisKeyPrefix(input);
    let cursor = '0';
    let deleted = 0;

    do {
      const scanResult = await redis.scan(cursor, {
        COUNT: CACHE_SCAN_COUNT,
        MATCH: `${prefix}*`,
      });
      cursor = scanResult.cursor;

      if (scanResult.keys.length > 0) {
        deleted += await redis.del(scanResult.keys);
      }
    } while (cursor !== '0');

    logCacheEvent('cache.invalidate', { ...logFields, deleted });
    return deleted;
  } catch (error) {
    logCacheError('invalidate', { ...input, parts: input.parts ?? [] }, error);
    return 0;
  }
}

function getCacheLogFields(input: {
  name: string;
  parts: readonly string[];
  scope: CacheScope;
}) {
  return {
    keyHash: hashCacheIdentifier(
      [input.scope, input.name, ...input.parts].join(':'),
    ),
    name: input.name,
    scope: input.scope,
  };
}

function logCacheEvent(
  event:
    | 'cache.error'
    | 'cache.hit'
    | 'cache.invalidate'
    | 'cache.miss'
    | 'cache.set',
  fields: Record<string, boolean | number | string | null>,
) {
  writeServerLog({
    event,
    fields,
    level: event === 'cache.error' ? 'warn' : 'debug',
  });
}

function logCacheError(
  operation: 'invalidate' | 'read' | 'write',
  input: {
    name: string;
    parts: readonly string[];
    scope: CacheScope;
  },
  error: unknown,
) {
  logCacheEvent('cache.error', {
    ...getCacheLogFields(input),
    message: error instanceof Error ? error.message : 'Unknown cache error',
    operation,
  });
}

function serializeCacheValue(value: unknown): unknown {
  if (value instanceof Date) {
    return {
      __cacheType: 'Date',
      value: value.toISOString(),
    };
  }

  if (Array.isArray(value)) {
    return value.map(serializeCacheValue);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entryValue]) => [
        key,
        serializeCacheValue(entryValue),
      ]),
    );
  }

  return value;
}

function reviveCacheJsonValue(_key: string, value: unknown) {
  if (!isSerializedCacheDate(value)) {
    return value;
  }

  const date = new Date(value.value);

  return Number.isNaN(date.getTime()) ? value : date;
}

function isSerializedCacheDate(
  value: unknown,
): value is { __cacheType: 'Date'; value: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    '__cacheType' in value &&
    'value' in value &&
    value.__cacheType === 'Date' &&
    typeof value.value === 'string'
  );
}
