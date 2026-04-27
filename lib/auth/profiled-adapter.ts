/**
 * @fileoverview Pure Auth.js adapter wrapper that forces new users to be
 * provisioned with a linked Profile owner row.
 */

import type { Adapter, AdapterUser } from '@auth/core/adapters';

import { buildProfiledUserCreateData } from '@/lib/auth/profile-user';

type ProfiledAuthDb = {
  user: {
    create(args: {
      data: ReturnType<typeof buildProfiledUserCreateData>;
    }): Promise<AdapterUser>;
  };
};

/**
 * Wraps a base Auth.js adapter so new persisted users always get a linked
 * Profile row.
 */
export function createProfiledAuthAdapter(
  baseAdapter: Adapter,
  prisma: ProfiledAuthDb,
): Adapter {
  return {
    ...baseAdapter,
    createUser(user) {
      return prisma.user.create({
        data: buildProfiledUserCreateData(user),
      }) as Promise<AdapterUser>;
    },
  };
}
