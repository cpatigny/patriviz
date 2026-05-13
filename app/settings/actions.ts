'use server';

import { revalidatePath } from 'next/cache';

import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { updatePrismaProfileTaxSettings } from '@/lib/auth/profile-repository';
import { APP_ROUTES } from '@/lib/constants/routes';
import { parseProfileTaxSettingsFormData } from '@/lib/validation/profile-tax-settings';

export type ProfileTaxSettingsFormState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
  taxCapitalLossCarryforwardAmountError: string | null;
  taxHouseholdStatusError: string | null;
  taxMarginalIncomeRateError: string | null;
};

/**
 * Updates the current profile's tax settings from the settings page.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns Next form state with a user-facing outcome.
 */
export async function updateProfileTaxSettingsAction(
  _previousState: ProfileTaxSettingsFormState,
  formData: FormData,
): Promise<ProfileTaxSettingsFormState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseProfileTaxSettingsFormData(formData);

  if (!parsedFormData.ok) {
    if (parsedFormData.code === 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD') {
      return actionErrorState({
        message: 'La moins-value reportable renseignée est invalide.',
        taxCapitalLossCarryforwardAmountError:
          'Saisissez un montant positif avec deux décimales au maximum.',
        taxHouseholdStatusError: null,
        taxMarginalIncomeRateError: null,
      });
    }

    if (parsedFormData.code === 'INVALID_TAX_MARGINAL_INCOME_RATE') {
      return actionErrorState({
        message: 'Le taux marginal d’imposition sélectionné est invalide.',
        taxCapitalLossCarryforwardAmountError: null,
        taxHouseholdStatusError: null,
        taxMarginalIncomeRateError: 'Sélectionnez une option valide.',
      });
    }

    return actionErrorState({
      message: 'Le foyer fiscal sélectionné est invalide.',
      taxCapitalLossCarryforwardAmountError: null,
      taxHouseholdStatusError: 'Sélectionnez une option valide.',
      taxMarginalIncomeRateError: null,
    });
  }

  await updatePrismaProfileTaxSettings({
    profileId: currentProfile.profile.id,
    taxCapitalLossCarryforwardAmount:
      parsedFormData.data.taxCapitalLossCarryforwardAmount,
    taxHouseholdStatus: parsedFormData.data.taxHouseholdStatus,
    taxMarginalIncomeRate: parsedFormData.data.taxMarginalIncomeRate,
  });

  revalidatePath(APP_ROUTES.settings);
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(APP_ROUTES.accounts);

  return actionSuccessState({
    message: 'Paramètres fiscaux mis à jour.',
    taxCapitalLossCarryforwardAmountError: null,
    taxHouseholdStatusError: null,
    taxMarginalIncomeRateError: null,
  });
}
