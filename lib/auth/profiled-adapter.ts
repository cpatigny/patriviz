/**
 * @fileoverview Pure Auth.js adapter wrapper that forces new users to be
 * provisioned with a linked Profile owner row.
 */

import type { Adapter, AdapterUser } from '@auth/core/adapters';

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
): Adapter {
  return {
    ...baseAdapter,
    createUser(user) {
      return persistProfiledUser(buildProfiledUserCreateData(user));
    },
  };
}
