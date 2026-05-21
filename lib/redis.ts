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
    socket: {
      reconnectStrategy: (retries) => Math.min(retries * 100, 3_000),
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

  globalThis.redisConnectionPromise = client
    .connect()
    .then(() => {
      globalThis.redisClient = client;
      return client;
    })
    .catch((error: unknown) => {
      if (globalThis.redisClient === client) {
        globalThis.redisClient = undefined;
      }

      globalThis.redisConnectionPromise = undefined;
      throw error;
    });

  return globalThis.redisConnectionPromise;
}
