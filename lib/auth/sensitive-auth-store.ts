/**
 * @fileoverview Redis-backed short-lived step-up authentication state.
 *
 * The OAuth challenge cookie proves the callback is authentic. This module
 * stores the resulting "recently verified" state in Redis so destructive
 * actions can consume it once without keeping sensitive-auth timestamps in the
 * relational user table.
 */

import 'server-only';

import { writeServerLog } from '@/lib/observability/server-logger';
import { getRedisClient } from '@/lib/redis';

import { ACCOUNT_DELETION_REAUTH_WINDOW_MS } from './account-deletion-policy';
import { currentSensitiveSession } from './sensitive-auth-session';
import { createSensitiveAuthRedisKey } from './sensitive-auth-keys';

export type SensitiveAuthReadiness = {
  expiresAt: Date;
  verifiedAt: Date;
};

export const SENSITIVE_AUTH_PURPOSES = {
  accountDeletion: 'account-deletion',
  adminUserManagement: 'admin-user-management',
  dataExport: 'data-export',
} as const;

export type SensitiveAuthPurpose =
  (typeof SENSITIVE_AUTH_PURPOSES)[keyof typeof SENSITIVE_AUTH_PURPOSES];

type SensitiveAuthStoreInput = {
  purpose: SensitiveAuthPurpose;
  userId: string;
};

/** Bind each read and consumption to the session that completed OAuth. */
async function currentMarkerKey(input: SensitiveAuthStoreInput) {
  const sessionToken = await currentSensitiveSession();
  return sessionToken
    ? createSensitiveAuthRedisKey({ ...input, sessionToken })
    : null;
}

/**
 * Stores a recent step-up verification for the current active user.
 *
 * @param input Authenticated user identifier and sensitive action purpose.
 * @returns True when Redis accepted the verification marker.
 */
export async function markSensitiveAuthCompletedByUserId(
  input: SensitiveAuthStoreInput,
) {
  try {
    const key = await currentMarkerKey(input);
    if (!key) return false;
    const redis = await getRedisClient();
    const verifiedAt = new Date();
    const result = await redis.set(key, verifiedAt.toISOString(), {
      PX: ACCOUNT_DELETION_REAUTH_WINDOW_MS,
    });

    return result === 'OK';
  } catch (error) {
    logSensitiveAuthRedisError('mark', error);
    return false;
  }
}

/**
 * Reads the recent step-up verification marker for a user without consuming it.
 *
 * @param input Authenticated user identifier and sensitive action purpose.
 * @returns Readiness timestamps, or null when no unexpired marker exists.
 */
export async function findSensitiveAuthReadinessByUserId(
  input: SensitiveAuthStoreInput,
) {
  try {
    const key = await currentMarkerKey(input);
    if (!key) return null;
    const redis = await getRedisClient();
    const [rawVerifiedAt, ttlMs] = await Promise.all([
      redis.get(key),
      redis.pTTL(key),
    ]);

    if (!rawVerifiedAt || ttlMs <= 0) {
      return null;
    }

    const verifiedAt = new Date(rawVerifiedAt);

    if (Number.isNaN(verifiedAt.getTime())) {
      await redis.del(key);
      return null;
    }

    return {
      expiresAt: new Date(Date.now() + ttlMs),
      verifiedAt,
    } satisfies SensitiveAuthReadiness;
  } catch (error) {
    logSensitiveAuthRedisError('read', error);
    return null;
  }
}

/**
 * Atomically consumes a recent step-up verification marker.
 *
 * @param input Authenticated user identifier and sensitive action purpose.
 * @returns True when a live marker existed and has been consumed.
 */
export async function consumeSensitiveAuthByUserId(
  input: SensitiveAuthStoreInput,
) {
  try {
    const key = await currentMarkerKey(input);
    if (!key) return false;
    const redis = await getRedisClient();
    const consumedValue = await redis.getDel(key);

    return Boolean(consumedValue);
  } catch (error) {
    logSensitiveAuthRedisError('consume', error);
    return false;
  }
}

export { createSensitiveAuthRedisKey };

function logSensitiveAuthRedisError(
  operation: 'consume' | 'mark' | 'read',
  error: unknown,
) {
  writeServerLog({
    event: 'sensitive_auth.redis.error',
    fields: {
      message: error instanceof Error ? error.message : 'Unknown Redis error',
      operation,
    },
    level: 'error',
  });
}
