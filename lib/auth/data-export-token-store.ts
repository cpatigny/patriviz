/**
 * @fileoverview Redis-backed one-time download tokens for private data exports.
 *
 * Step-up authentication is consumed by mutating POST handlers. The resulting
 * GET download uses a short-lived, single-use token so browser navigation never
 * consumes the reusable sensitive-auth marker directly.
 */

import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';

import { currentSensitiveSession } from './sensitive-auth-session';
import { getRedisClient } from '@/lib/redis';

const exportGrantSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('admin'),
    adminUserId: z.string().min(1),
    targetProfileId: z.string().min(1),
    targetUserId: z.string().min(1),
  }),
  z.object({
    kind: z.literal('self'),
    profileId: z.string().min(1),
    userId: z.string().min(1),
  }),
]);
export type DataExportDownloadGrant = z.infer<typeof exportGrantSchema>;

const DATA_EXPORT_TOKEN_TTL_MS = 60_000;
const DATA_EXPORT_TOKEN_NAMESPACE = 'patriviz:data-export-download:v2';

/**
 * Issues a short-lived token that authorizes exactly one data-export download.
 *
 * @param grant User/profile scope that the eventual GET download must match.
 * @returns Opaque token safe to place in a same-origin download URL.
 */
export async function issueDataExportDownloadToken(
  grant: DataExportDownloadGrant,
) {
  const sessionToken = await currentSensitiveSession();
  if (!sessionToken) throw new Error('Export requires a current session.');
  const token = randomUUID();
  const redis = await getRedisClient();

  await redis.set(
    createDataExportDownloadTokenKey(token, sessionToken),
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
  const sessionToken = await currentSensitiveSession();
  if (!sessionToken) return null;
  const redis = await getRedisClient();
  const rawGrant = await redis.getDel(
    createDataExportDownloadTokenKey(token, sessionToken),
  );

  if (!rawGrant) {
    return null;
  }

  return parseDataExportDownloadGrant(rawGrant);
}

function createDataExportDownloadTokenKey(token: string, sessionToken: string) {
  const tokenHash = createHash('sha256')
    .update(JSON.stringify([token, sessionToken]))
    .digest('hex');

  return `${DATA_EXPORT_TOKEN_NAMESPACE}:${tokenHash}`;
}

function parseDataExportDownloadGrant(
  value: string,
): DataExportDownloadGrant | null {
  try {
    const grant = exportGrantSchema.safeParse(JSON.parse(value));
    return grant.success ? grant.data : null;
  } catch {
    return null;
  }
}
