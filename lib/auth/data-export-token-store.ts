/**
 * @fileoverview Redis-backed one-time download tokens for private data exports.
 *
 * Step-up authentication is consumed by mutating POST handlers. The resulting
 * GET download uses a short-lived, single-use token so browser navigation never
 * consumes the reusable sensitive-auth marker directly.
 */

import 'server-only';

import { createHash, randomUUID } from 'node:crypto';

import { getRedisClient } from '@/lib/redis';

export type DataExportDownloadGrant =
  | {
      kind: 'admin';
      adminUserId: string;
      targetProfileId: string;
      targetUserId: string;
    }
  | {
      kind: 'self';
      profileId: string;
      userId: string;
    };

const DATA_EXPORT_TOKEN_TTL_MS = 60_000;
const DATA_EXPORT_TOKEN_NAMESPACE = 'patriviz:data-export-download:v1';

/**
 * Issues a short-lived token that authorizes exactly one data-export download.
 *
 * @param grant User/profile scope that the eventual GET download must match.
 * @returns Opaque token safe to place in a same-origin download URL.
 */
export async function issueDataExportDownloadToken(
  grant: DataExportDownloadGrant,
) {
  const token = randomUUID();
  const redis = await getRedisClient();

  await redis.set(
    createDataExportDownloadTokenKey(token),
    JSON.stringify(grant),
    {
      PX: DATA_EXPORT_TOKEN_TTL_MS,
    },
  );

  return token;
}

/**
 * Atomically consumes a one-time data-export download token.
 *
 * @param token Opaque token from the download URL.
 * @returns Stored grant when the token exists and is well-formed.
 */
export async function consumeDataExportDownloadToken(token: string) {
  const redis = await getRedisClient();
  const rawGrant = await redis.getDel(createDataExportDownloadTokenKey(token));

  if (!rawGrant) {
    return null;
  }

  return parseDataExportDownloadGrant(rawGrant);
}

function createDataExportDownloadTokenKey(token: string) {
  const tokenHash = createHash('sha256').update(token).digest('hex');

  return `${DATA_EXPORT_TOKEN_NAMESPACE}:${tokenHash}`;
}

function parseDataExportDownloadGrant(
  value: string,
): DataExportDownloadGrant | null {
  try {
    const parsed = JSON.parse(value) as Partial<DataExportDownloadGrant>;

    if (
      parsed.kind === 'self' &&
      typeof parsed.profileId === 'string' &&
      typeof parsed.userId === 'string'
    ) {
      return {
        kind: 'self',
        profileId: parsed.profileId,
        userId: parsed.userId,
      };
    }

    if (
      parsed.kind === 'admin' &&
      typeof parsed.adminUserId === 'string' &&
      typeof parsed.targetProfileId === 'string' &&
      typeof parsed.targetUserId === 'string'
    ) {
      return {
        adminUserId: parsed.adminUserId,
        kind: 'admin',
        targetProfileId: parsed.targetProfileId,
        targetUserId: parsed.targetUserId,
      };
    }
  } catch {
    return null;
  }

  return null;
}
