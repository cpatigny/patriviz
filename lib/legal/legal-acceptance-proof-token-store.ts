/**
 * @fileoverview Redis-backed one-time download tokens for admin legal
 * acceptance proof exports.
 */

import 'server-only';

import { createHash, randomUUID } from 'node:crypto';

import { getRedisClient } from '@/lib/redis';

export type LegalAcceptanceProofDownloadGrant = {
  adminUserId: string;
  exportedAt: string;
  legalAcceptanceId: string;
  targetProfileId: string;
  targetUserId: string;
};

const LEGAL_ACCEPTANCE_PROOF_TOKEN_TTL_MS = 60_000;
const LEGAL_ACCEPTANCE_PROOF_TOKEN_NAMESPACE =
  'patriviz:legal-acceptance-proof-download:v1';

/**
 * Issues a short-lived token for exactly one legal acceptance proof download.
 *
 * @param grant Admin, target user, and legal acceptance scope.
 * @returns Opaque token safe to place in a same-origin download URL.
 */
export async function issueLegalAcceptanceProofDownloadToken(
  grant: LegalAcceptanceProofDownloadGrant,
) {
  const token = randomUUID();
  const redis = await getRedisClient();

  await redis.set(
    createLegalAcceptanceProofDownloadTokenKey(token),
    JSON.stringify(grant),
    {
      PX: LEGAL_ACCEPTANCE_PROOF_TOKEN_TTL_MS,
    },
  );

  return token;
}

/**
 * Atomically consumes a one-time legal acceptance proof download token.
 *
 * @param token Opaque token from the download URL.
 * @returns Stored grant when the token exists and is well-formed.
 */
export async function consumeLegalAcceptanceProofDownloadToken(token: string) {
  const redis = await getRedisClient();
  const rawGrant = await redis.getDel(
    createLegalAcceptanceProofDownloadTokenKey(token),
  );

  if (!rawGrant) {
    return null;
  }

  return parseLegalAcceptanceProofDownloadGrant(rawGrant);
}

function createLegalAcceptanceProofDownloadTokenKey(token: string) {
  const tokenHash = createHash('sha256').update(token).digest('hex');

  return `${LEGAL_ACCEPTANCE_PROOF_TOKEN_NAMESPACE}:${tokenHash}`;
}

function parseLegalAcceptanceProofDownloadGrant(
  value: string,
): LegalAcceptanceProofDownloadGrant | null {
  try {
    const parsed = JSON.parse(
      value,
    ) as Partial<LegalAcceptanceProofDownloadGrant>;

    if (
      typeof parsed.adminUserId === 'string' &&
      typeof parsed.exportedAt === 'string' &&
      typeof parsed.legalAcceptanceId === 'string' &&
      typeof parsed.targetProfileId === 'string' &&
      typeof parsed.targetUserId === 'string'
    ) {
      return {
        adminUserId: parsed.adminUserId,
        exportedAt: parsed.exportedAt,
        legalAcceptanceId: parsed.legalAcceptanceId,
        targetProfileId: parsed.targetProfileId,
        targetUserId: parsed.targetUserId,
      };
    }
  } catch {
    return null;
  }

  return null;
}
