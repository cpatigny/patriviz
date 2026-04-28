'use server';

import { refresh } from 'next/cache';

import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import { createPrismaPortfolioAccount } from '@/lib/portfolio/portfolio-account-repository';
import {
  CREATE_PORTFOLIO_ACCOUNT_ERRORS,
  createPortfolioAccount,
} from '@/lib/portfolio/portfolio-accounts';
import {
  CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH,
  MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH,
  parseCreatePortfolioAccountFormData,
} from '@/lib/validation/portfolio';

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

  const parsedFormData = parseCreatePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    if (
      parsedFormData.code ===
      CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong
    ) {
      return {
        focusField: null,
        nameError: null,
        message: `Le nom de l’établissement dépasse ${MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH} caractères`,
        status: 'error',
      };
    }

    if (
      parsedFormData.code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind
    ) {
      return {
        focusField: null,
        nameError: null,
        message: 'Le type de compte est invalide',
        status: 'error',
      };
    }

    if (
      parsedFormData.code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong
    ) {
      return {
        focusField: 'name',
        nameError: `Le nom du compte dépasse ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
        message: `Le nom du compte dépasse ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
        status: 'error',
      };
    }

    return {
      focusField: 'name',
      nameError: 'Le nom du compte est requis',
      message: 'Le nom du compte est requis',
      status: 'error',
    };
  }

  const result = await createPortfolioAccount(createPrismaPortfolioAccount, {
    profileId: currentProfile.profile.id,
    name: parsedFormData.data.name,
    kind: parsedFormData.data.kind,
    institution: parsedFormData.data.institution,
  });

  if (!result.ok) {
    if (result.code === CREATE_PORTFOLIO_ACCOUNT_ERRORS.missingName) {
      return {
        focusField: 'name',
        nameError: `Le nom du compte ne peut pas dépasser ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
        message: 'Le nom du compte est requis',
        status: 'error',
      };
    }

    return {
      focusField: null,
      nameError: null,
      message: 'Le type de compte est invalide',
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
