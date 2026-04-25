/**
 * @fileoverview Auth policy factories shared by NextAuth and tests.
 *
 * Keeping them outside auth.ts lets tests exercise the security rules
 * without importing the full NextAuth runtime wrapper.
 */

import {
  getAllowlistedSignInResult,
  syncBootstrapAdminRole,
} from '@/lib/auth/allowlist';

/**
 * Minimal database surface the auth policy needs from Prisma. Keeping this
 * narrow makes the policy functions testable without importing the full
 * NextAuth runtime or the generated Prisma client everywhere.
 */
type AuthPolicyDb = {
  allowedUser: {
    findUnique(args: {
      where: { email: string };
      select: { id: true };
    }): Promise<{ id: string } | null>;
  };
  user: {
    updateMany(args: unknown): Promise<{ count: number }>;
  };
};

/**
 * Optional policy overrides used by tests and bootstrap flows. In production
 * this falls back to process env, but explicit injection keeps tests precise.
 */
type AuthPolicyOptions = {
  adminEmail?: string;
};

/**
 * Returns the auth callbacks that gate sign-in before Auth.js persists any
 * user/session data. Keeping this as a plain function lets integration tests
 * exercise the exact policy without importing the NextAuth runtime wrapper.
 */
export function createAuthCallbacks(
  db: AuthPolicyDb,
  options: AuthPolicyOptions = {},
) {
  return {
    async signIn({ user }: { user: { email?: string | null } }) {
      return getAllowlistedSignInResult(db, user.email, options.adminEmail);
    },
  };
}

/**
 * Returns the auth event handlers that run after persistence. The bootstrap
 * admin path lives here because it needs a stored User row to promote.
 */
export function createAuthEvents(
  db: AuthPolicyDb,
  options: AuthPolicyOptions = {},
) {
  return {
    async signIn({ user }: { user: { email?: string | null } }) {
      await syncBootstrapAdminRole(db, user.email, options.adminEmail);
    },
  };
}
