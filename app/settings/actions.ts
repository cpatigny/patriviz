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
  taxHouseholdStatusError: string | null;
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
    return actionErrorState({
      message: 'Le foyer fiscal sélectionné est invalide.',
      taxHouseholdStatusError: 'Sélectionnez une option valide.',
    });
  }

  await updatePrismaProfileTaxSettings({
    profileId: currentProfile.profile.id,
    taxHouseholdStatus: parsedFormData.data.taxHouseholdStatus,
  });

  revalidatePath(APP_ROUTES.settings);
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(APP_ROUTES.accounts);

  return actionSuccessState({
    message: 'Paramètres fiscaux mis à jour.',
    taxHouseholdStatusError: null,
  });
}
