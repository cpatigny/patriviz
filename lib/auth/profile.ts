/**
 * @fileoverview Pure helpers for resolving a persisted Profile owner from an
 * authenticated email.
 */

import { normalizeEmail } from '@/lib/auth/email';

export type CurrentProfile = {
  email: string;
  profile: {
    displayName: string | null;
    id: string;
  };
  userId: string;
};

type ProfileReader = {
  user: {
    findUnique(args: {
      where: { email: string };
      select: {
        email: true;
        id: true;
        profile: {
          select: {
            displayName: true;
            id: true;
          };
        };
      };
    }): Promise<{
      email: string | null;
      id: string;
      profile: {
        displayName: string | null;
        id: string;
      };
    } | null>;
  };
};

/**
 * Resolves the persisted Profile owner for an authenticated email. Returns
 * null when the session is missing, the email is invalid, or no persisted user
 * exists yet.
 */
export async function resolveCurrentProfile(
  db: ProfileReader,
  email?: string | null,
): Promise<CurrentProfile | null> {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return null;
  }

  const user = await db.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      email: true,
      id: true,
      profile: {
        select: {
          displayName: true,
          id: true,
        },
      },
    },
  });

  if (!user?.email) {
    return null;
  }

  return {
    email: user.email,
    profile: user.profile,
    userId: user.id,
  };
}
