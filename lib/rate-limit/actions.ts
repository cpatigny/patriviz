/**
 * @fileoverview Server-action helpers for authenticated rate-limit policies.
 */

import { headers } from 'next/headers';

import type { CurrentProfile } from '@/lib/auth/profile';

import { enforceRateLimit, type RateLimitResult } from './limiter';
import type { RateLimitPolicyName } from './policies';
import { getRateLimitActionMessage } from './messages';

export type ServerActionRateLimitResult =
  | { ok: true }
  | {
      message: string;
      ok: false;
      result?: Exclude<RateLimitResult, { ok: true }> | undefined;
    };

const SERVER_ACTION_SAME_ORIGIN_MESSAGE =
  'Requête refusée pour des raisons de sécurité. Rechargez la page puis réessayez.';

/**
 * Enforces one user/profile-scoped rate limit for an authenticated action.
 *
 * @param input Current profile, policy, action name, and optional resource
 * scope.
 * @returns Success or a ready-to-display action error message.
 */
export async function enforceCurrentProfileRateLimit(input: {
  action: string;
  currentProfile: CurrentProfile;
  policyName: RateLimitPolicyName;
  scope?: string | undefined;
}): Promise<ServerActionRateLimitResult> {
  const sameOrigin = await enforceServerActionSameOrigin();

  if (!sameOrigin.ok) {
    return sameOrigin;
  }

  const actor = getCurrentProfileRateLimitActor(input.currentProfile);
  const result = await enforceRateLimit({
    action: input.action,
    actor,
    actorType: 'profile',
    policyName: input.policyName,
    scope: input.scope,
  });

  if (result.ok) {
    return { ok: true };
  }

  return {
    message: getRateLimitActionMessage(result),
    ok: false,
    result,
  };
}

/**
 * Enforces an Origin/Host match for server actions before work is performed.
 *
 * @returns Success for same-origin requests, or a user-safe rejection message.
 */
export async function enforceServerActionSameOrigin(): Promise<ServerActionRateLimitResult> {
  const requestHeaders = await getServerActionHeaders();

  if (!requestHeaders) {
    return { ok: true };
  }

  const origin = requestHeaders.get('origin');

  if (!origin) {
    return { ok: true };
  }

  const originUrl = parseOriginUrl(origin);
  const expectedHost = getFirstForwardedHeaderValue(
    requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host'),
  );

  if (!originUrl || !expectedHost || originUrl.host !== expectedHost) {
    return getServerActionSameOriginError();
  }

  const expectedProtocol = getFirstForwardedHeaderValue(
    requestHeaders.get('x-forwarded-proto'),
  );

  if (expectedProtocol && originUrl.protocol !== `${expectedProtocol}:`) {
    return getServerActionSameOriginError();
  }

  return { ok: true };
}

/**
 * Builds the privacy-sensitive actor value used before hashing profile-scoped
 * limits.
 *
 * @param currentProfile Current authenticated profile shape.
 * @returns Stable raw actor string consumed only by the rate-limit hasher.
 */
export function getCurrentProfileRateLimitActor(
  currentProfile: Pick<CurrentProfile, 'userId'> & {
    profile?: Pick<CurrentProfile['profile'], 'id'> | undefined;
  },
) {
  return [currentProfile.userId, currentProfile.profile?.id]
    .filter(Boolean)
    .join(':');
}

async function getServerActionHeaders() {
  try {
    return await headers();
  } catch (error) {
    if (process.env.NODE_ENV === 'test') {
      return null;
    }

    throw error;
  }
}

function parseOriginUrl(origin: string) {
  try {
    return new URL(origin);
  } catch {
    return null;
  }
}

function getFirstForwardedHeaderValue(value: string | null) {
  return value?.split(',')[0]?.trim() || null;
}

function getServerActionSameOriginError(): ServerActionRateLimitResult {
  return {
    message: SERVER_ACTION_SAME_ORIGIN_MESSAGE,
    ok: false,
  };
}
