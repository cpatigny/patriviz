/**
 * @fileoverview Shared Redis client singleton for server-side app code.
 */

import 'server-only';

import { createClient } from 'redis';

import { getServerEnv } from './config/server-env';
import { writeServerLog } from './observability/server-logger';

export type RedisClient = ReturnType<typeof createClient>;

declare global {
  var redisClient: RedisClient | undefined;
  var redisConnectionPromise: Promise<RedisClient> | undefined;
}

/**
 * Creates a Redis client configured for Patriviz server workloads.
 *
 * @param redisUrl Redis or Redis over TLS connection URL.
 * @returns A disconnected Redis client instance.
 */
export function createRedisClient(redisUrl: string): RedisClient {
  return createClient({
    // Retry on a subsequent request. Never replay a sensitive command offline.
    disableOfflineQueue: true,
    commandOptions: { timeout: 2_000 },
    socket: {
      connectTimeout: 2_000,
      reconnectStrategy: false,
    },
    url: redisUrl,
  });
}

/**
 * Returns a connected Redis client singleton for rate limiting, caching, and
 * other server-side coordination features.
 *
 * @returns Connected Redis client.
 * @throws Error when REDIS_URL is not configured or the connection fails.
 */
export async function getRedisClient(): Promise<RedisClient> {
  const redisUrl = getServerEnv().REDIS_URL;

  if (!redisUrl) {
    throw new Error('Redis is not configured: set REDIS_URL.');
  }

  if (globalThis.redisClient?.isReady) {
    return globalThis.redisClient;
  }

  if (globalThis.redisConnectionPromise) {
    return globalThis.redisConnectionPromise;
  }

  const client = createRedisClient(redisUrl);

  client.on('error', (error) => {
    writeServerLog({
      event: 'redis.client.error',
      fields: {
        message: error instanceof Error ? error.message : 'Unknown Redis error',
      },
      level: 'error',
    });
  });

  const pending = connectWithinBudget(client);
  globalThis.redisConnectionPromise = pending;
  try {
    globalThis.redisClient = await pending;
    return globalThis.redisClient;
  } finally {
    globalThis.redisConnectionPromise = undefined;
  }
}

/** Bound the full handshake including DNS, TLS and authentication. */
async function connectWithinBudget(client: RedisClient) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      client.connect(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Redis connection timed out')),
          3000,
        );
      }),
    ]);
    return client;
  } catch (error) {
    if (client.isOpen) client.destroy();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
