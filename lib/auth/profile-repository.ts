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
  taxHouseholdStatus: TaxHouseholdStatus | null;
  taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
};

/**
 * Updates the tax settings attached to a profile owner.
 *
 * @param input Profile identifier and tax settings to persist.
 * @returns Updated profile tax settings.
 */
export async function updatePrismaProfileTaxSettings(
  input: UpdateProfileTaxSettingsInput,
) {
  return prisma.profile.update({
    where: {
      id: input.profileId,
    },
    data: {
      taxCapitalLossCarryforwardAmount: input.taxCapitalLossCarryforwardAmount,
      taxHouseholdStatus: input.taxHouseholdStatus,
      taxMarginalIncomeRate: input.taxMarginalIncomeRate,
    },
    select: {
      id: true,
      taxCapitalLossCarryforwardAmount: true,
      taxHouseholdStatus: true,
      taxMarginalIncomeRate: true,
    },
  });
}
