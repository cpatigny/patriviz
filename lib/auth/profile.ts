/**
 * @fileoverview Pure helpers for resolving a persisted Profile owner from an
 * authenticated email.
 */

import type { ProfileSummary } from '@/lib/types/auth';

export type { ProfileSummary } from '@/lib/types/auth';

export type CurrentProfile = {
  email: string;
  profile: ProfileSummary;
  userId: string;
};

export type FindCurrentProfileByUserId = (
  userId: string,
) => Promise<CurrentProfile | null>;

/**
 * Resolves the persisted Profile owner for an authenticated email. Returns
 * null when the session is missing, the email is invalid, or no persisted user
 * exists yet.
 *
 * @param findCurrentProfileByEmail Read contract used to resolve one stored
 * profile owner.
 * @param userId Candidate persisted Auth.js user id from the current session.
 * @returns The persisted profile owner or `null` when it cannot be resolved.
 */
export async function resolveCurrentProfile(
  findCurrentProfileByUserId: FindCurrentProfileByUserId,
  userId?: string | null,
): Promise<CurrentProfile | null> {
  const normalizedUserId = userId?.trim();

  if (!normalizedUserId) {
    return null;
  }

  return findCurrentProfileByUserId(normalizedUserId);
}
