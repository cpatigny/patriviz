'use server';

import { refresh } from 'next/cache';

import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import { createPrismaPortfolioAccount } from '@/lib/portfolio/portfolio-account-repository';
import {
  CREATE_PORTFOLIO_ACCOUNT_ERRORS,
  createPortfolioAccount,
} from '@/lib/portfolio/portfolio-accounts';

export type CreatePortfolioAccountState = {
  focusField: 'name' | null;
  message: string | null;
  nameError: string | null;
  status: 'error' | 'idle' | 'success';
};

/**
 * Server action used by the authenticated portfolio-account form.
 */
export async function createPortfolioAccountAction(
  _previousState: CreatePortfolioAccountState,
  formData: FormData,
): Promise<CreatePortfolioAccountState> {
  const currentProfile = await getCurrentProfile();

  if (!currentProfile) {
    throw new Error('Current authenticated profile is missing.');
  }

  const name = formData.get('name')?.toString();
  const kind = formData.get('kind')?.toString();
  const institution = formData.get('institution')?.toString();

  const result = await createPortfolioAccount(createPrismaPortfolioAccount, {
    profileId: currentProfile.profile.id,
    name,
    kind,
    institution,
  });

  if (!result.ok) {
    if (result.code === CREATE_PORTFOLIO_ACCOUNT_ERRORS.missingName) {
      return {
        focusField: 'name',
        nameError: 'Renseignez un nom de compte.',
        message: 'Ajout impossible tant que le nom du compte est vide.',
        status: 'error',
      };
    }

    return {
      focusField: null,
      nameError: null,
      message: 'Le type de compte sélectionné est invalide.',
      status: 'error',
    };
  }

  refresh();

  return {
    focusField: null,
    nameError: null,
    message: `${PORTFOLIO_ACCOUNT_KIND_LABELS[result.account.kind]} ajouté : ${result.account.name}.`,
    status: 'success',
  };
}
