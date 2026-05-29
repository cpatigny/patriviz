/**
 * @fileoverview Runtime helper for resolving the current authenticated
 * Profile owner from Auth.js session state.
 */

import { auth } from '@/auth';
import { findCurrentAppLegalAcceptance } from '@/lib/legal/legal-acceptance-repository';
import { prisma } from '@/lib/prisma';

import {
  type CurrentProfile,
  resolveCurrentProfile,
  type FindCurrentProfileByUserId,
} from './profile';

type CurrentProfileOptions = {
  enforceGlobalLegalAcceptance?: boolean;
};

/**
 * Error raised when authenticated runtime code requires the current global
 * legal documents to be accepted before continuing.
 */
export class LegalAcceptanceRequiredError extends Error {
  constructor() {
    super('Current global legal documents must be accepted.');
    this.name = 'LegalAcceptanceRequiredError';
  }
}

/**
 * Checks whether an unknown error is the legal acceptance guard error.
 *
 * @param error Unknown error value caught at a runtime boundary.
 * @returns Whether the error asks the caller to show or handle the legal gate.
 */
export function isLegalAcceptanceRequiredError(
  error: unknown,
): error is LegalAcceptanceRequiredError {
  return error instanceof LegalAcceptanceRequiredError;
}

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
 * @param options Runtime guard options. Keep legal enforcement disabled for
 * reads that must render the app shell and legal gate.
 * @returns The persisted profile owner linked to the current authenticated
 * session, or `null` when none is available.
 */
export async function getCurrentProfile(
  options: CurrentProfileOptions = {},
): Promise<CurrentProfile | null> {
  const session = await auth();
  const currentProfile = await resolveCurrentProfile(
    findCurrentProfileByUserId,
    session?.user?.id,
  );

  if (currentProfile && options.enforceGlobalLegalAcceptance) {
    await assertCurrentGlobalLegalAcceptance(currentProfile);
  }

  return currentProfile;
}

/**
 * Returns the current authenticated Profile owner for server-side app code and
 * throws when the session cannot be resolved to a persisted owner.
 *
 * @param options Runtime guard options. Pass legal enforcement for mutations
 * and endpoint handlers that should not run behind a stale legal gate.
 * @returns The persisted profile owner linked to the current authenticated
 * session.
 * @throws {Error} When the current authenticated profile cannot be resolved.
 * @throws {LegalAcceptanceRequiredError} When legal acceptance enforcement is
 * enabled and the current global legal documents are not accepted.
 */
export async function requireCurrentProfile(
  options: CurrentProfileOptions = {},
): Promise<CurrentProfile> {
  const currentProfile = await getCurrentProfile(options);

  if (!currentProfile) {
    throw new Error('Current authenticated profile is missing.');
  }

  return currentProfile;
}

async function assertCurrentGlobalLegalAcceptance(
  currentProfile: CurrentProfile,
) {
  const currentAcceptance = await findCurrentAppLegalAcceptance({
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });

  if (!currentAcceptance) {
    throw new LegalAcceptanceRequiredError();
  }
}
