/**
 * @fileoverview Auth policy factories shared by NextAuth and tests.
 *
 * Keeping them outside auth.ts lets tests exercise the security rules
 * without importing the full NextAuth runtime wrapper.
 */

import {
  resolvePublicSignInResult,
  syncBootstrapAdminRole,
  type IsUserBannedByEmail,
  type UpdateUserRoleByEmail,
} from '@/lib/auth/sign-in-policy';
import { ACCESS_DENIED_REDIRECT } from '@/lib/constants/routes';
import type { Session, User } from 'next-auth';
import { normalizeEmail } from './email';

type GoogleSignInContext = {
  user: { email?: string | null | undefined };
  account?: { provider: string; providerAccountId: string } | null | undefined;
  profile?:
    | {
        email?: string | null | undefined;
        email_verified?: boolean | null | undefined;
        sub?: string | null | undefined;
      }
    | undefined;
};

/**
 * Auth.js can supply the persisted user for an existing link. Check the
 * current verified Google claims independently before trusting that email.
 */
function verifiedGoogleEmail({ user, account, profile }: GoogleSignInContext) {
  if (
    account?.provider !== 'google' ||
    !profile?.sub ||
    profile.sub !== account.providerAccountId ||
    profile.email_verified !== true
  )
    return null;
  const email = normalizeEmail(profile.email);
  return email && email === normalizeEmail(user.email) ? email : null;
}

/**
 * Minimal function contracts the auth policy needs. Keeping these narrow makes
 * the policy functions testable without importing the full NextAuth runtime or
 * generated Prisma client everywhere.
 */
type AuthPolicyDependencies = {
  isAllowedGoogleEmail?: (email: string) => Promise<boolean>;
  isUserBannedByEmail?: IsUserBannedByEmail;
  updateUserRoleByEmail?: UpdateUserRoleByEmail;
};

/**
 * Optional policy overrides used by tests and bootstrap flows. In production
 * this falls back to process env, but explicit injection keeps tests precise.
 */
type AuthPolicyOptions = {
  adminEmail?: string;
};

/**
 * Returns the auth callbacks that validate provider sign-in before Auth.js
 * persists any user/session data. Keeping this as a plain function lets
 * integration tests exercise the exact policy without importing the NextAuth
 * runtime wrapper.
 *
 * @returns The Auth.js callback handlers used before persistence.
 */
export function createAuthCallbacks(dependencies: AuthPolicyDependencies = {}) {
  return {
    async session({ session, user }: { session: Session; user?: User | null }) {
      if (session.user && user?.id) {
        session.user.id = user.id;
      }

      return session;
    },
    async signIn(context: GoogleSignInContext) {
      const email = verifiedGoogleEmail(context);
      if (
        !email ||
        !dependencies.isAllowedGoogleEmail ||
        !(await dependencies.isAllowedGoogleEmail(email))
      ) {
        return ACCESS_DENIED_REDIRECT;
      }
      return resolvePublicSignInResult(dependencies.isUserBannedByEmail, email);
    },
  };
}

/**
 * Returns the auth event handlers that run after persistence. The bootstrap
 * admin path lives here because it needs a stored User row to promote.
 *
 * @param dependencies Narrow persistence contracts used by the post-sign-in
 * policy.
 * @param options Optional overrides for bootstrap-admin tests and setup flows.
 * @returns The Auth.js event handlers used after persistence.
 */
export function createAuthEvents(
  dependencies: AuthPolicyDependencies,
  options: AuthPolicyOptions = {},
) {
  return {
    async signIn({ user }: { user: { id?: string; email?: string | null } }) {
      await syncBootstrapAdminRole(
        dependencies.updateUserRoleByEmail,
        user.email,
        options.adminEmail,
      );
    },
  };
}
