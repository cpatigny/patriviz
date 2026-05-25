/**
 * @fileoverview Runtime helper for resolving the current authenticated
 * Profile owner from Auth.js session state.
 */

import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

import {
  type CurrentProfile,
  resolveCurrentProfile,
  type FindCurrentProfileByUserId,
} from './profile';

const findCurrentProfileByUserId: FindCurrentProfileByUserId = async (
  userId,
) => {
  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      id: userId,
      profile: {
        deletedAt: null,
      },
    },
    select: {
      email: true,
      id: true,
      profile: {
        select: {
          displayName: true,
          id: true,
          taxCapitalLossCarryforwards: {
            orderBy: { taxYear: 'asc' },
            select: {
              amount: true,
              notes: true,
              taxYear: true,
            },
          },
          taxCapitalLossCarryforwardAmount: true,
          taxCapitalLossCarryforwardTaxYear: true,
          taxHouseholdStatus: true,
          taxMarginalIncomeRate: true,
        },
      },
    },
  });

  if (!user?.email) {
    return null;
  }

  return {
    email: user.email,
    profile: {
      ...user.profile,
      taxCapitalLossCarryforwards: user.profile.taxCapitalLossCarryforwards.map(
        (carryforward) => ({
          ...carryforward,
          amount: carryforward.amount.toString(),
        }),
      ),
      taxCapitalLossCarryforwardAmount:
        user.profile.taxCapitalLossCarryforwardAmount?.toString() ?? null,
    },
    userId: user.id,
  };
};

/**
 * Returns the current authenticated Profile owner for server-side app code.
 *
 * @returns The persisted profile owner linked to the current authenticated
 * session, or `null` when none is available.
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const session = await auth();

  return resolveCurrentProfile(findCurrentProfileByUserId, session?.user?.id);
}

/**
 * Returns the current authenticated Profile owner for server-side app code and
 * throws when the session cannot be resolved to a persisted owner.
 *
 * @returns The persisted profile owner linked to the current authenticated
 * session.
 * @throws {Error} When the current authenticated profile cannot be resolved.
 */
export async function requireCurrentProfile(): Promise<CurrentProfile> {
  const currentProfile = await getCurrentProfile();

  if (!currentProfile) {
    throw new Error('Current authenticated profile is missing.');
  }

  return currentProfile;
}
