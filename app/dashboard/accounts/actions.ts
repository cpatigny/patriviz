'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  archivePrismaPortfolioAccount,
  createPrismaPortfolioAccount,
  findPrismaPortfolioAccountByIdForProfile,
  updatePrismaPortfolioAccount,
} from '@/lib/portfolio/portfolio-account-repository';
import {
  CREATE_PORTFOLIO_ACCOUNT_ERRORS,
  UPDATE_PORTFOLIO_ACCOUNT_ERRORS,
  archivePortfolioAccount,
  createPortfolioAccount,
  updatePortfolioAccount,
} from '@/lib/portfolio/portfolio-accounts';
import {
  CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH,
  MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH,
  UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  parseArchivePortfolioAccountFormData,
  parseCreatePortfolioAccountFormData,
  parseUpdatePortfolioAccountFormData,
} from '@/lib/validation/portfolio';

export type PortfolioAccountFormState = {
  focusField: 'name' | null;
  message: string | null;
  nameError: string | null;
  status: 'error' | 'idle' | 'success';
};

export type ArchivePortfolioAccountState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

/**
 * Creates one investment account for the current authenticated profile.
 *
 * @param _previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the create-account
 * dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function createPortfolioAccountAction(
  _previousState: PortfolioAccountFormState,
  formData: FormData,
): Promise<PortfolioAccountFormState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseCreatePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return getCreatePortfolioAccountFormErrorState(parsedFormData.code);
  }

  const result = await createPortfolioAccount(createPrismaPortfolioAccount, {
    profileId: currentProfile.profile.id,
    name: parsedFormData.data.name,
    kind: parsedFormData.data.kind,
    institution: parsedFormData.data.institution,
  });

  if (!result.ok) {
    return getCreatePortfolioAccountServiceErrorState(result.code);
  }

  refresh();

  return {
    focusField: null,
    nameError: null,
    message: `${PORTFOLIO_ACCOUNT_KIND_LABELS[result.account.kind]} ajouté : ${result.account.name}.`,
    status: 'success',
  };
}

/**
 * Updates one existing investment account owned by the current authenticated
 * profile.
 *
 * @param _previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the edit-account
 * dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function updatePortfolioAccountAction(
  _previousState: PortfolioAccountFormState,
  formData: FormData,
): Promise<PortfolioAccountFormState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseUpdatePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return getUpdatePortfolioAccountFormErrorState(parsedFormData.code);
  }

  const result = await updatePortfolioAccount(
    findPrismaPortfolioAccountByIdForProfileForActions,
    updatePrismaPortfolioAccount,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      name: parsedFormData.data.name,
      kind: parsedFormData.data.kind,
      institution: parsedFormData.data.institution,
    },
  );

  if (!result.ok) {
    return getUpdatePortfolioAccountServiceErrorState(result.code);
  }

  refresh();

  return {
    focusField: null,
    nameError: null,
    message: `Compte mis à jour : ${result.account.name}.`,
    status: 'success',
  };
}

/**
 * Archives one existing investment account after ownership and payload
 * validation.
 *
 * @param _previousState Previous confirmation state returned by the server
 * action reducer contract.
 * @param formData Raw browser form payload submitted by the archive
 * confirmation dialog.
 * @returns The next confirmation state when validation fails. On success, this
 * action redirects back to the account list after refreshing cached data.
 */
export async function archivePortfolioAccountAction(
  _previousState: ArchivePortfolioAccountState,
  formData: FormData,
): Promise<ArchivePortfolioAccountState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseArchivePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'Le compte ciblé est invalide',
      status: 'error',
    };
  }

  const result = await archivePortfolioAccount(
    findPrismaPortfolioAccountByIdForProfileForActions,
    archivePrismaPortfolioAccount,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
    },
  );

  if (!result.ok) {
    return {
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    };
  }

  refresh();
  redirect(APP_ROUTES.dashboardAccounts);
}

async function requireCurrentProfile() {
  const currentProfile = await getCurrentProfile();

  if (!currentProfile) {
    throw new Error('Current authenticated profile is missing.');
  }

  return currentProfile;
}

async function findPrismaPortfolioAccountByIdForProfileForActions(
  profileId: string,
  accountId: string,
) {
  const account = await findPrismaPortfolioAccountByIdForProfile(
    profileId,
    accountId,
  );

  if (!account) {
    return null;
  }

  return { id: account.id };
}

function getCreatePortfolioAccountFormErrorState(
  code: (typeof CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS],
): PortfolioAccountFormState {
  if (code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong) {
    return {
      focusField: null,
      nameError: null,
      message: `Le nom de l’établissement dépasse ${MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH} caractères`,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind) {
    return {
      focusField: null,
      nameError: null,
      message: 'Le type de compte est invalide',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong) {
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

function getUpdatePortfolioAccountFormErrorState(
  code: (typeof UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS],
): PortfolioAccountFormState {
  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong) {
    return {
      focusField: null,
      nameError: null,
      message: `Le nom de l’établissement dépasse ${MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH} caractères`,
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind) {
    return {
      focusField: null,
      nameError: null,
      message: 'Le type de compte est invalide',
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong) {
    return {
      focusField: 'name',
      nameError: `Le nom du compte dépasse ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
      message: `Le nom du compte dépasse ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId) {
    return {
      focusField: null,
      nameError: null,
      message: 'Le compte ciblé est invalide',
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

function getCreatePortfolioAccountServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS],
): PortfolioAccountFormState {
  if (code === CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidKind) {
    return {
      focusField: null,
      nameError: null,
      message: 'Le type de compte est invalide',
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

function getUpdatePortfolioAccountServiceErrorState(
  code: (typeof UPDATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof UPDATE_PORTFOLIO_ACCOUNT_ERRORS],
): PortfolioAccountFormState {
  if (code === UPDATE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound) {
    return {
      focusField: null,
      nameError: null,
      message: "Ce compte d'investissement est introuvable",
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
