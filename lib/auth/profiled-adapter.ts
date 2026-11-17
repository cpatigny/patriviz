/**
 * @fileoverview Pure Auth.js adapter wrapper that forces new users to be
 * provisioned with a linked Profile owner row.
 */

import type { Adapter, AdapterAccount, AdapterUser } from '@auth/core/adapters';

import { buildProfiledUserCreateData } from '@/lib/auth/profile-user';

type PersistProfiledUser = (
  data: ReturnType<typeof buildProfiledUserCreateData>,
) => Promise<AdapterUser>;

/**
 * Wraps a base Auth.js adapter so new persisted users always get a linked
 * Profile row.
 *
 * @param baseAdapter Existing Auth.js adapter implementation to extend.
 * @param persistProfiledUser Persistence callback able to create a user with a
 * linked Profile row.
 * @returns A wrapped adapter that intercepts user creation.
 */
export function createProfiledAuthAdapter(
  baseAdapter: Adapter,
  persistProfiledUser: PersistProfiledUser,
  isAllowedEmail?: (email: string | null | undefined) => Promise<boolean>,
): Adapter {
  return {
    ...baseAdapter,
    ...(isAllowedEmail
      ? {
          async getSessionAndUser(sessionToken: string) {
            const result = await baseAdapter.getSessionAndUser?.(sessionToken);
            if (!result?.user || !(await isAllowedEmail(result.user.email)))
              return null;
            return result;
          },
        }
      : {}),
    createUser(user) {
      return persistProfiledUser(buildProfiledUserCreateData(user));
    },
    linkAccount(account) {
      return baseAdapter.linkAccount?.(stripProviderTokens(account));
    },
  };
}

/**
 * Drops OAuth bearer tokens that are not needed for Patriviz's database-backed
 * session flow before the account link is persisted.
 *
 * @param account Full provider account payload received from Auth.js.
 * @returns Account payload containing only non-secret link metadata.
 */
function stripProviderTokens(account: AdapterAccount): AdapterAccount {
  const accountWithoutProviderTokens = { ...account };

  delete accountWithoutProviderTokens.access_token;
  delete accountWithoutProviderTokens.id_token;
  delete accountWithoutProviderTokens.refresh_token;

  return accountWithoutProviderTokens;
}
