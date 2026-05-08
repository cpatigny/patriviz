'use server';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import {
  archivePrismaPortfolioAccount,
  countPrismaPortfolioAccountLinkedData,
  createPrismaPortfolioAccount,
  deletePrismaPortfolioAccount,
  findPrismaArchivedPortfolioAccountByIdForProfile,
  findPrismaPortfolioAccountByIdForProfile,
  restorePrismaPortfolioAccount,
  updatePrismaPortfolioAccount,
} from '@/lib/portfolio/portfolio-account-repository';
import {
  CREATE_PORTFOLIO_ACCOUNT_ERRORS,
  DELETE_PORTFOLIO_ACCOUNT_ERRORS,
  UPDATE_PORTFOLIO_ACCOUNT_ERRORS,
  archivePortfolioAccount,
  createPortfolioAccount,
  deletePortfolioAccount,
  restorePortfolioAccount,
  updatePortfolioAccount,
} from '@/lib/portfolio/portfolio-accounts';
import {
  CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH,
  MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH,
  UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS,
  parseArchivePortfolioAccountFormData,
  parseCreatePortfolioAccountFormData,
  parseDeletePortfolioAccountFormData,
  parseRestorePortfolioAccountFormData,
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

export type RestorePortfolioAccountState = ArchivePortfolioAccountState;

export type DeletePortfolioAccountState = ArchivePortfolioAccountState;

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
    countPrismaPortfolioAccountLinkedData,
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
 * @returns The next confirmation state. Successful submissions are handled by
 * the client confirmation component so it can navigate and refresh together.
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

  return {
    message: 'Compte archivé.',
    status: 'success',
  };
}

/**
 * Restores one archived investment account after ownership and payload
 * validation.
 *
 * @param _previousState Previous button state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the restore form.
 * @returns The next restore state with a user-facing outcome message.
 */
export async function restorePortfolioAccountAction(
  _previousState: RestorePortfolioAccountState,
  formData: FormData,
): Promise<RestorePortfolioAccountState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseRestorePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'Le compte ciblé est invalide',
      status: 'error',
    };
  }

  const result = await restorePortfolioAccount(
    findPrismaArchivedPortfolioAccountByIdForProfile,
    restorePrismaPortfolioAccount,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
    },
  );

  if (!result.ok) {
    return {
      message: "Ce compte d'investissement archivé est introuvable",
      status: 'error',
    };
  }

  return {
    message: 'Compte restauré.',
    status: 'success',
  };
}

/**
 * Permanently deletes one archived investment account after ownership,
 * archive-state, and emptiness validation.
 *
 * @param _previousState Previous button state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the delete
 * confirmation dialog.
 * @returns The next deletion state with a user-facing outcome message.
 */
export async function deletePortfolioAccountAction(
  _previousState: DeletePortfolioAccountState,
  formData: FormData,
): Promise<DeletePortfolioAccountState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseDeletePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'Le compte ciblé est invalide',
      status: 'error',
    };
  }

  const result = await deletePortfolioAccount(
    findPrismaArchivedPortfolioAccountByIdForProfile,
    countPrismaPortfolioAccountLinkedData,
    deletePrismaPortfolioAccount,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      confirmationName: parsedFormData.data.confirmationName,
    },
  );

  if (!result.ok) {
    return getDeletePortfolioAccountServiceErrorState(result.code);
  }

  return {
    message: 'Compte supprimé définitivement.',
    status: 'success',
  };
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

  return { id: account.id, kind: account.kind };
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

  if (code === UPDATE_PORTFOLIO_ACCOUNT_ERRORS.kindLocked) {
    return {
      focusField: null,
      nameError: null,
      message:
        'Le type du compte ne peut plus être modifié car des données y sont déjà enregistrées',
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

function getDeletePortfolioAccountServiceErrorState(
  code: (typeof DELETE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof DELETE_PORTFOLIO_ACCOUNT_ERRORS],
): DeletePortfolioAccountState {
  if (code === DELETE_PORTFOLIO_ACCOUNT_ERRORS.confirmationMismatch) {
    return {
      message: 'Le nom du compte ne correspond pas.',
      status: 'error',
    };
  }

  if (code === DELETE_PORTFOLIO_ACCOUNT_ERRORS.linkedDataExists) {
    return {
      message: 'Ce compte contient déjà des données. Conservez-le archivé.',
      status: 'error',
    };
  }

  return {
    message: "Ce compte d'investissement archivé est introuvable",
    status: 'error',
  };
}
