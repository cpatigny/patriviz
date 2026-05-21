/**
 * @fileoverview Server-action helpers for authenticated rate-limit policies.
 */

import type { CurrentProfile } from '@/lib/auth/profile';

import { enforceRateLimit, type RateLimitResult } from './limiter';
import type { RateLimitPolicyName } from './policies';
import { getRateLimitActionMessage } from './messages';

export type ServerActionRateLimitResult =
  | { ok: true }
  | {
      message: string;
      ok: false;
      result: Exclude<RateLimitResult, { ok: true }>;
    };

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
