/**
 * @fileoverview Shared database and Redis lifecycle utilities for integration
 * and Playwright tests.
 */

import '../../scripts/load-test-env.mjs';

import { Pool } from 'pg';
import { createClient } from 'redis';

import { createSensitiveAuthRedisKey } from '../../lib/auth/sensitive-auth-keys';

const TEST_SENSITIVE_AUTH_PURPOSES = [
  'account-deletion',
  'admin-user-management',
  'data-export',
] as const;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set for test auth helpers');
}

export const pool = new Pool({ connectionString });
export const testSessionLifetimeMs = 1000 * 60 * 60;
export const testBaseUrl = 'http://127.0.0.1:3001';
export const sessionCookieName = 'authjs.session-token';

let testDbDisconnected = false;
let testRedisClient: ReturnType<typeof createClient> | null = null;

/**
 * Closes the shared test database pool after integration and Playwright runs
 * finish.
 */
export async function disconnectTestDb() {
  if (testDbDisconnected) {
    return;
  }

  if (testRedisClient?.isOpen) {
    await testRedisClient.quit();
  }

  await pool.end();
  testDbDisconnected = true;
}

/**
 * Removes auth-related rows so each test starts from a clean database state.
 */
export async function resetTestAuthState() {
  await resetTestSensitiveAuthState();
  await resetTestPortfolioCacheState();
  await pool.query('DELETE FROM "AllowedGoogleEmail"');
  await pool.query('DELETE FROM "PortfolioTaxLot"');
  await pool.query('DELETE FROM "PortfolioValuationSnapshot"');
  await pool.query('DELETE FROM "PortfolioCorporateAction"');
  await pool.query('DELETE FROM "PortfolioTransaction"');
  await pool.query('DELETE FROM "PortfolioPosition"');
  await pool.query('DELETE FROM "PortfolioAccount"');
  await pool.query('DELETE FROM "Session"');
  await pool.query('DELETE FROM "Account"');
  await pool.query('DELETE FROM "User"');
  await pool.query('DELETE FROM "Profile"');
}

/**
 * Removes short-lived Redis step-up markers owned by the test environment.
 */
export async function resetTestSensitiveAuthState() {
  const redis = await getTestRedisClient();
  const keyBatches = await Promise.all(
    getTestSensitiveAuthEnvironments().map((environment) =>
      redis.keys(`patriviz:${environment}:sensitive-auth:v2:*`),
    ),
  );
  const keys = keyBatches.flat();

  if (keys.length > 0) {
    await redis.del(keys);
  }
}

/**
 * Removes Redis-backed portfolio read caches owned by the test environment.
 */
export async function resetTestPortfolioCacheState() {
  const redis = await getTestRedisClient();
  const keyBatches = await Promise.all(
    getTestCacheEnvironments().map((environment) =>
      redis.keys(`patriviz:${environment}:cache:v1:*`),
    ),
  );
  const keys = keyBatches.flat();

  if (keys.length > 0) {
    await redis.del(keys);
  }
}

/**
 * Seeds a live step-up marker for E2E users that skip the OAuth flow.
 */
export async function seedSensitiveAuthReadiness(input: {
  purpose?: (typeof TEST_SENSITIVE_AUTH_PURPOSES)[number] | undefined;
  userId: string;
  sessionToken: string;
  verifiedAt?: Date | undefined;
}) {
  const redis = await getTestRedisClient();
  const verifiedAt = input.verifiedAt ?? new Date();
  const ttlMs = Math.max(
    1,
    5 * 60 * 1000 - (Date.now() - verifiedAt.getTime()),
  );

  const purposes = input.purpose
    ? [input.purpose]
    : TEST_SENSITIVE_AUTH_PURPOSES;

  await Promise.all(
    getTestSensitiveAuthEnvironments().flatMap((environment) =>
      purposes.map((purpose) =>
        redis.set(
          createSensitiveAuthRedisKey({
            environment,
            purpose,
            userId: input.userId,
            sessionToken: input.sessionToken,
          }),
          verifiedAt.toISOString(),
          { PX: ttlMs },
        ),
      ),
    ),
  );
}

function getTestSensitiveAuthEnvironments() {
  return ['test', 'production'];
}

function getTestCacheEnvironments() {
  return ['test', 'production'];
}

async function getTestRedisClient() {
  if (!process.env.REDIS_URL) {
    throw new Error('REDIS_URL is not set for test auth helpers');
  }

  if (testRedisClient?.isReady) {
    return testRedisClient;
  }

  testRedisClient = createClient({ url: process.env.REDIS_URL });
  await testRedisClient.connect();

  return testRedisClient;
}
