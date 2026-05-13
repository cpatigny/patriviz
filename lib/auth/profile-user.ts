/**
 * @fileoverview Pure helpers that shape new auth users into persisted users
 * linked to a stable Profile owner record.
 */

import type { AdapterUser } from '@auth/core/adapters';

/**
 * Builds the Prisma create payload that persists a new auth user together with
 * an attached Profile row. This keeps future product data anchored to Profile
 * rather than directly to the login identity.
 *
 * @param user Auth.js user payload about to be persisted.
 * @returns A nested create payload that provisions both the login identity and
 * its owning Profile.
 */
export function buildProfiledUserCreateData(user: AdapterUser) {
  const { email, emailVerified } = user;

  return {
    email,
    emailVerified,
    ...(user.name !== undefined ? { name: user.name } : {}),
    ...(user.image !== undefined ? { image: user.image } : {}),
    profile: {
      create: {
        displayName: user.name ?? null,
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwardTaxYear: null,
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
    },
  };
}
