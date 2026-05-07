/**
 * @fileoverview Auth policy factories shared by NextAuth and tests.
 *
 * Keeping them outside auth.ts lets tests exercise the security rules
 * without importing the full NextAuth runtime wrapper.
 */

import {
  type FindAllowedUserByEmail,
  type FindAuthUserByEmail,
  getAllowlistedSignInResult,
  syncBootstrapAdminRole,
  type UpsertAllowedUserByEmail,
  type UpdateUserRoleByEmail,
} from '@/lib/auth/allowlist';

/**
 * Minimal function contracts the auth policy needs. Keeping these narrow makes
 * the policy functions testable without importing the full NextAuth runtime or
 * generated Prisma client everywhere.
 */
type AuthPolicyDependencies = {
  findAllowedUserByEmail: FindAllowedUserByEmail;
  findAuthUserByEmail: FindAuthUserByEmail;
  upsertAllowedUserByEmail?: UpsertAllowedUserByEmail;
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
 * Returns the auth callbacks that gate sign-in before Auth.js persists any
 * user/session data. Keeping this as a plain function lets integration tests
 * exercise the exact policy without importing the NextAuth runtime wrapper.
 *
 * @param dependencies Narrow persistence contracts used by the sign-in policy.
 * @param options Optional overrides for bootstrap-admin tests and setup flows.
 * @returns The Auth.js callback handlers used before persistence.
 */
export function createAuthCallbacks(
  dependencies: AuthPolicyDependencies,
  options: AuthPolicyOptions = {},
) {
  return {
    async signIn({ user }: { user: { email?: string | null } }) {
      return getAllowlistedSignInResult(
        dependencies.findAllowedUserByEmail,
        dependencies.findAuthUserByEmail,
        user.email,
        options.adminEmail,
      );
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
    async signIn({ user }: { user: { email?: string | null } }) {
      await syncBootstrapAdminRole(
        dependencies.updateUserRoleByEmail,
        dependencies.upsertAllowedUserByEmail,
        user.email,
        options.adminEmail,
      );
    },
  };
}
