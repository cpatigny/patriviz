/**
 * @fileoverview Request evidence helpers for legal acceptance records.
 */

import 'server-only';

import { createHmac } from 'node:crypto';

import { getServerEnv } from '@/lib/config/server-env';
import { getClientIp } from '@/lib/rate-limit/client-ip';

const UNKNOWN_CLIENT_IP = 'unknown';
const LEGAL_ACCEPTANCE_IP_HASH_PREFIX = 'legal-acceptance-ip:';
const MAX_LEGAL_ACCEPTANCE_USER_AGENT_LENGTH = 256;

export type LegalAcceptanceRequestEvidence = {
  ipHash: string | null;
  userAgent: string | null;
};

/**
 * Builds minimal technical proof fields for a legal acceptance.
 *
 * The raw IP address is never persisted. The user-agent is normalized and
 * truncated to avoid storing unnecessary request detail.
 *
 * @param headers Request headers available at the acceptance boundary.
 * @returns Pseudonymized IP hash and sanitized user-agent evidence.
 */
export function createLegalAcceptanceRequestEvidence(
  headers: Headers,
): LegalAcceptanceRequestEvidence {
  return {
    ipHash: createLegalAcceptanceIpHash(getClientIp({ headers })),
    userAgent: sanitizeLegalAcceptanceUserAgent(headers.get('user-agent')),
  };
}

/**
 * Creates a stable HMAC for an IP address used in legal proof records.
 *
 * @param ip Client IP candidate extracted behind the trusted deployment proxy.
 * @returns HMAC-SHA256 digest, or `null` when no IP is available.
 */
export function createLegalAcceptanceIpHash(ip: string) {
  const normalizedIp = ip.trim();

  if (!normalizedIp || normalizedIp === UNKNOWN_CLIENT_IP) {
    return null;
  }

  return createHmac('sha256', getLegalAuditSecret())
    .update(`${LEGAL_ACCEPTANCE_IP_HASH_PREFIX}${normalizedIp}`)
    .digest('hex');
}

/**
 * Normalizes user-agent evidence for legal acceptance proof.
 *
 * @param userAgent Raw user-agent header value.
 * @returns Sanitized and truncated user-agent, or `null` when absent.
 */
export function sanitizeLegalAcceptanceUserAgent(userAgent: string | null) {
  const sanitized = (userAgent ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return sanitized
    ? sanitized.slice(0, MAX_LEGAL_ACCEPTANCE_USER_AGENT_LENGTH)
    : null;
}

function getLegalAuditSecret() {
  const secret = getServerEnv().LEGAL_AUDIT_SECRET;

  if (!secret) {
    throw new Error('LEGAL_AUDIT_SECRET is not configured.');
  }

  return secret;
}
