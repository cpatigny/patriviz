/**
 * @fileoverview Repository helpers for profile-owned settings.
 */

import { prisma } from '@/lib/prisma';

import type {
  TaxHouseholdStatus,
  TaxMarginalIncomeRate,
} from './profile-tax-settings';

export type UpdateProfileTaxSettingsInput = {
  profileId: string;
  taxCapitalLossCarryforwardAmount: string | null;
  taxCapitalLossCarryforwards: {
    amount: string;
    taxYear: number;
  }[];
  taxCapitalLossCarryforwardTaxYear: number | null;
  taxHouseholdStatus: TaxHouseholdStatus | null;
  taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
};

export type UpdateProfileDisplayNameInput = {
  displayName: string | null;
  profileId: string;
};

/**
 * Updates the display name attached to a profile.
 *
 * @param input Profile identifier and normalized display name.
 * @returns Updated profile display name.
 */
export async function updatePrismaProfileDisplayName(
  input: UpdateProfileDisplayNameInput,
) {
  return prisma.profile.update({
    where: {
      id: input.profileId,
    },
    data: {
      displayName: input.displayName,
    },
    select: {
      displayName: true,
      id: true,
    },
  });
}

/**
 * Updates the tax settings attached to a profile owner.
 *
 * @param input Profile identifier and tax settings to persist.
 * @returns Updated profile tax settings.
 */
export async function updatePrismaProfileTaxSettings(
  input: UpdateProfileTaxSettingsInput,
) {
  return prisma.$transaction(async (transaction) => {
    await transaction.profileCapitalLossCarryforward.deleteMany({
      where: {
        profileId: input.profileId,
      },
    });

    if (input.taxCapitalLossCarryforwards.length > 0) {
      await transaction.profileCapitalLossCarryforward.createMany({
        data: input.taxCapitalLossCarryforwards.map((carryforward) => ({
          amount: carryforward.amount,
          notes: 'Saisi depuis les paramètres fiscaux',
          profileId: input.profileId,
          taxYear: carryforward.taxYear,
        })),
      });
    }

    return transaction.profile.update({
      where: {
        id: input.profileId,
      },
      data: {
        taxCapitalLossCarryforwardAmount:
          input.taxCapitalLossCarryforwardAmount,
        taxCapitalLossCarryforwardTaxYear:
          input.taxCapitalLossCarryforwardTaxYear,
        taxHouseholdStatus: input.taxHouseholdStatus,
        taxMarginalIncomeRate: input.taxMarginalIncomeRate,
      },
      select: {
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
    });
  });
}
