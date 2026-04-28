'use server';

import { refresh } from 'next/cache';

import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import {
  deletePrismaPortfolioPosition,
  findPrismaPortfolioPositionByIdForProfileAndAccount,
  updatePrismaPortfolioPosition,
  createPrismaPortfolioPosition,
} from '@/lib/portfolio/portfolio-position-repository';
import {
  CREATE_PORTFOLIO_POSITION_ERRORS,
  UPDATE_PORTFOLIO_POSITION_ERRORS,
  createPortfolioPosition,
  deletePortfolioPosition,
  updatePortfolioPosition,
} from '@/lib/portfolio/portfolio-positions';
import {
  CREATE_PORTFOLIO_POSITION_FORM_ERRORS,
  MAX_PORTFOLIO_POSITION_LABEL_LENGTH,
  MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH,
  PORTFOLIO_POSITION_ISIN_LENGTH,
  UPDATE_PORTFOLIO_POSITION_FORM_ERRORS,
  parseCreatePortfolioPositionFormData,
  parseDeletePortfolioPositionFormData,
  parseUpdatePortfolioPositionFormData,
} from '@/lib/validation/portfolio';

export type PortfolioPositionFormState = {
  focusField: 'isin' | 'label' | 'quantity' | null;
  labelError: string | null;
  message: string | null;
  quantityError: string | null;
  status: 'error' | 'idle' | 'success';
};

export type DeletePortfolioPositionState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

/**
 * Server action used by the manual position creation form.
 */
export async function createPortfolioPositionAction(
  _previousState: PortfolioPositionFormState,
  formData: FormData,
): Promise<PortfolioPositionFormState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseCreatePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return getCreatePortfolioPositionFormErrorState(parsedFormData.code);
  }

  const result = await createPortfolioPosition(
    findPrismaPortfolioAccountByIdForProfileForActions,
    createPrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      label: parsedFormData.data.label,
      assetType: parsedFormData.data.assetType,
      quantity: parsedFormData.data.quantity,
      symbol: parsedFormData.data.symbol,
      isin: parsedFormData.data.isin,
    },
  );

  if (!result.ok) {
    return getCreatePortfolioPositionServiceErrorState(result.code);
  }

  refresh();

  return {
    focusField: null,
    labelError: null,
    message: `Position ajoutée : ${result.position.label}.`,
    quantityError: null,
    status: 'success',
  };
}

/**
 * Server action used by the manual position edit form.
 */
export async function updatePortfolioPositionAction(
  _previousState: PortfolioPositionFormState,
  formData: FormData,
): Promise<PortfolioPositionFormState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseUpdatePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return getUpdatePortfolioPositionFormErrorState(parsedFormData.code);
  }

  const result = await updatePortfolioPosition(
    findPrismaPortfolioPositionByIdForProfileAndAccount,
    updatePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      positionId: parsedFormData.data.positionId,
      label: parsedFormData.data.label,
      assetType: parsedFormData.data.assetType,
      quantity: parsedFormData.data.quantity,
      symbol: parsedFormData.data.symbol,
      isin: parsedFormData.data.isin,
    },
  );

  if (!result.ok) {
    return getUpdatePortfolioPositionServiceErrorState(result.code);
  }

  refresh();

  return {
    focusField: null,
    labelError: null,
    message: `Position mise à jour : ${result.position.label}.`,
    quantityError: null,
    status: 'success',
  };
}

/**
 * Server action used by the position delete confirmation dialog.
 */
export async function deletePortfolioPositionAction(
  _previousState: DeletePortfolioPositionState,
  formData: FormData,
): Promise<DeletePortfolioPositionState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseDeletePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'La position ciblée est invalide',
      status: 'error',
    };
  }

  const result = await deletePortfolioPosition(
    findPrismaPortfolioPositionByIdForProfileAndAccount,
    deletePrismaPortfolioPosition,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      positionId: parsedFormData.data.positionId,
    },
  );

  if (!result.ok) {
    return {
      message: 'Cette position est introuvable',
      status: 'error',
    };
  }

  refresh();

  return {
    message: 'Position supprimée',
    status: 'success',
  };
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

function getCreatePortfolioPositionFormErrorState(
  code: (typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_FORM_ERRORS],
): PortfolioPositionFormState {
  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong) {
    return {
      focusField: 'label',
      labelError: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      message: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      quantityError: null,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType) {
    return {
      focusField: null,
      labelError: null,
      message: 'Le type de position est invalide',
      quantityError: null,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidQuantity) {
    return {
      focusField: 'quantity',
      labelError: null,
      message: 'La quantité doit être supérieure à 0',
      quantityError: 'La quantité doit être supérieure à 0',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong) {
    return {
      focusField: null,
      labelError: null,
      message: `Le symbole dépasse ${MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH} caractères`,
      quantityError: null,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin) {
    return {
      focusField: 'isin',
      labelError: null,
      message: `L’ISIN doit contenir ${PORTFOLIO_POSITION_ISIN_LENGTH} caractères au format valide`,
      quantityError: null,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId) {
    return {
      focusField: null,
      labelError: null,
      message: 'La position ciblée est invalide',
      quantityError: null,
      status: 'error',
    };
  }

  return {
    focusField: 'label',
    labelError: 'Le nom de la position est requis',
    message: 'Le nom de la position est requis',
    quantityError: null,
    status: 'error',
  };
}

function getUpdatePortfolioPositionFormErrorState(
  code: (typeof UPDATE_PORTFOLIO_POSITION_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_FORM_ERRORS],
): PortfolioPositionFormState {
  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong) {
    return {
      focusField: 'label',
      labelError: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      message: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
      quantityError: null,
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType) {
    return {
      focusField: null,
      labelError: null,
      message: 'Le type de position est invalide',
      quantityError: null,
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidQuantity) {
    return {
      focusField: 'quantity',
      labelError: null,
      message: 'La quantité doit être supérieure à 0',
      quantityError: 'La quantité doit être supérieure à 0',
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong) {
    return {
      focusField: null,
      labelError: null,
      message: `Le symbole dépasse ${MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH} caractères`,
      quantityError: null,
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin) {
    return {
      focusField: 'isin',
      labelError: null,
      message: `L’ISIN doit contenir ${PORTFOLIO_POSITION_ISIN_LENGTH} caractères au format valide`,
      quantityError: null,
      status: 'error',
    };
  }

  if (
    code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId ||
    code === UPDATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidPositionId
  ) {
    return {
      focusField: null,
      labelError: null,
      message: 'La position ciblée est invalide',
      quantityError: null,
      status: 'error',
    };
  }

  return {
    focusField: 'label',
    labelError: 'Le nom de la position est requis',
    message: 'Le nom de la position est requis',
    quantityError: null,
    status: 'error',
  };
}

function getCreatePortfolioPositionServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof CREATE_PORTFOLIO_POSITION_ERRORS],
): PortfolioPositionFormState {
  if (code === CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound) {
    return {
      focusField: null,
      labelError: null,
      message: 'Ce compte d’investissement est introuvable',
      quantityError: null,
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_POSITION_ERRORS.invalidQuantity) {
    return {
      focusField: 'quantity',
      labelError: null,
      message: 'La quantité doit être supérieure à 0',
      quantityError: 'La quantité doit être supérieure à 0',
      status: 'error',
    };
  }

  return {
    focusField: 'label',
    labelError: 'Le nom de la position est requis',
    message: 'Le nom de la position est requis',
    quantityError: null,
    status: 'error',
  };
}

function getUpdatePortfolioPositionServiceErrorState(
  code: (typeof UPDATE_PORTFOLIO_POSITION_ERRORS)[keyof typeof UPDATE_PORTFOLIO_POSITION_ERRORS],
): PortfolioPositionFormState {
  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.invalidQuantity) {
    return {
      focusField: 'quantity',
      labelError: null,
      message: 'La quantité doit être supérieure à 0',
      quantityError: 'La quantité doit être supérieure à 0',
      status: 'error',
    };
  }

  if (code === UPDATE_PORTFOLIO_POSITION_ERRORS.positionNotFound) {
    return {
      focusField: null,
      labelError: null,
      message: 'Cette position est introuvable',
      quantityError: null,
      status: 'error',
    };
  }

  return {
    focusField: 'label',
    labelError: 'Le nom de la position est requis',
    message: 'Le nom de la position est requis',
    quantityError: null,
    status: 'error',
  };
}
