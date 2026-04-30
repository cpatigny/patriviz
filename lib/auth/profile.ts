/**
 * @fileoverview Pure helpers for resolving a persisted Profile owner from an
 * authenticated email.
 */

import { normalizeEmail } from '@/lib/auth/email';
import type { ProfileSummary } from '@/lib/types/auth';

export type { ProfileSummary } from '@/lib/types/auth';

export type CurrentProfile = {
  email: string;
  profile: ProfileSummary;
  userId: string;
};

export type FindCurrentProfileByEmail = (
  email: string,
) => Promise<CurrentProfile | null>;

/**
 * Resolves the persisted Profile owner for an authenticated email. Returns
 * null when the session is missing, the email is invalid, or no persisted user
 * exists yet.
 *
 * @param findCurrentProfileByEmail Read contract used to resolve one stored
 * profile owner.
 * @param email Candidate authenticated email.
 * @returns The persisted profile owner or `null` when it cannot be resolved.
 */
export async function resolveCurrentProfile(
  findCurrentProfileByEmail: FindCurrentProfileByEmail,
  email?: string | null,
): Promise<CurrentProfile | null> {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return null;
  }

  return findCurrentProfileByEmail(normalizedEmail);
}
