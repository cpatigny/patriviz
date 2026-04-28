'use server';

import { refresh } from 'next/cache';

import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import { createPrismaPortfolioPosition } from '@/lib/portfolio/portfolio-position-repository';
import {
  CREATE_PORTFOLIO_POSITION_ERRORS,
  createPortfolioPosition,
} from '@/lib/portfolio/portfolio-positions';
import {
  CREATE_PORTFOLIO_POSITION_FORM_ERRORS,
  MAX_PORTFOLIO_POSITION_LABEL_LENGTH,
  MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH,
  PORTFOLIO_POSITION_ISIN_LENGTH,
  parseCreatePortfolioPositionFormData,
} from '@/lib/validation/portfolio';

export type CreatePortfolioPositionState = {
  focusField: 'isin' | 'label' | 'quantity' | null;
  labelError: string | null;
  message: string | null;
  quantityError: string | null;
  status: 'error' | 'idle' | 'success';
};

/**
 * Server action used by the manual position form on one investment account.
 */
export async function createPortfolioPositionAction(
  _previousState: CreatePortfolioPositionState,
  formData: FormData,
): Promise<CreatePortfolioPositionState> {
  const currentProfile = await getCurrentProfile();

  if (!currentProfile) {
    throw new Error('Current authenticated profile is missing.');
  }

  const parsedFormData = parseCreatePortfolioPositionFormData(formData);

  if (!parsedFormData.ok) {
    if (
      parsedFormData.code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.labelTooLong
    ) {
      return {
        focusField: 'label',
        labelError: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
        message: `Le nom de la position dépasse ${MAX_PORTFOLIO_POSITION_LABEL_LENGTH} caractères`,
        quantityError: null,
        status: 'error',
      };
    }

    if (
      parsedFormData.code ===
      CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAssetType
    ) {
      return {
        focusField: null,
        labelError: null,
        message: 'Le type de position est invalide',
        quantityError: null,
        status: 'error',
      };
    }

    if (
      parsedFormData.code ===
      CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidQuantity
    ) {
      return {
        focusField: 'quantity',
        labelError: null,
        message: 'La quantité doit être supérieure à 0',
        quantityError: 'La quantité doit être supérieure à 0',
        status: 'error',
      };
    }

    if (
      parsedFormData.code ===
      CREATE_PORTFOLIO_POSITION_FORM_ERRORS.symbolTooLong
    ) {
      return {
        focusField: null,
        labelError: null,
        message: `Le symbole dépasse ${MAX_PORTFOLIO_POSITION_SYMBOL_LENGTH} caractères`,
        quantityError: null,
        status: 'error',
      };
    }

    if (
      parsedFormData.code === CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidIsin
    ) {
      return {
        focusField: 'isin',
        labelError: null,
        message: `L’ISIN doit contenir ${PORTFOLIO_POSITION_ISIN_LENGTH} caractères au format valide`,
        quantityError: null,
        status: 'error',
      };
    }

    if (
      parsedFormData.code ===
      CREATE_PORTFOLIO_POSITION_FORM_ERRORS.invalidAccountId
    ) {
      return {
        focusField: null,
        labelError: null,
        message: 'Le compte cible est invalide',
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

  const result = await createPortfolioPosition(
    findPrismaPortfolioAccountByIdForProfile,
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
    if (result.code === CREATE_PORTFOLIO_POSITION_ERRORS.accountNotFound) {
      return {
        focusField: null,
        labelError: null,
        message: 'Ce compte d’investissement est introuvable',
        quantityError: null,
        status: 'error',
      };
    }

    if (result.code === CREATE_PORTFOLIO_POSITION_ERRORS.invalidQuantity) {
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

  refresh();

  return {
    focusField: null,
    labelError: null,
    message: `Position ajoutée : ${result.position.label}.`,
    quantityError: null,
    status: 'success',
  };
}
