'use server';

import { refresh } from 'next/cache';

import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { PORTFOLIO_TRANSACTION_KIND_LABELS } from '@/lib/constants/portfolio';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import { createPrismaPortfolioTransaction } from '@/lib/portfolio/portfolio-transaction-repository';
import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  createPortfolioTransaction,
} from '@/lib/portfolio/portfolio-transactions';
import {
  CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS,
  MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH,
  parseCreatePortfolioTransactionFormData,
} from '@/lib/validation/portfolio-transactions';

import { type PortfolioTransactionFormState } from './portfolio-transaction-form-state';

/**
 * Server action used by the account transaction form.
 */
export async function createPortfolioTransactionAction(
  _previousState: PortfolioTransactionFormState,
  formData: FormData,
): Promise<PortfolioTransactionFormState> {
  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseCreatePortfolioTransactionFormData(formData);

  if (!parsedFormData.ok) {
    return getCreatePortfolioTransactionFormErrorState(parsedFormData.code);
  }

  const result = await createPortfolioTransaction(
    findPrismaPortfolioAccountByIdForProfileForActions,
    createPrismaPortfolioTransaction,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      kind: parsedFormData.data.kind,
      executedAt: parsedFormData.data.executedAt,
      amount: parsedFormData.data.amount,
      description: parsedFormData.data.description,
    },
  );

  if (!result.ok) {
    return getCreatePortfolioTransactionServiceErrorState(result.code);
  }

  refresh();

  return {
    amountError: null,
    focusField: null,
    message: `Opération ajoutée : ${PORTFOLIO_TRANSACTION_KIND_LABELS[result.transaction.kind]}`,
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

function getCreatePortfolioTransactionFormErrorState(
  code: (typeof CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS],
): PortfolioTransactionFormState {
  if (
    code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAccountId ||
    code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidKind
  ) {
    return {
      amountError: null,
      focusField: null,
      message: 'Le type d’opération est invalide',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidExecutedAt) {
    return {
      amountError: null,
      focusField: 'executedAt',
      message: 'La date de l’opération est invalide',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAmount) {
    return {
      amountError:
        'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      focusField: 'amount',
      message: 'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      status: 'error',
    };
  }

  return {
    amountError: null,
    focusField: null,
    message: `Le libellé dépasse ${MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH} caractères`,
    status: 'error',
  };
}

function getCreatePortfolioTransactionServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS)[keyof typeof CREATE_PORTFOLIO_TRANSACTION_ERRORS],
): PortfolioTransactionFormState {
  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound) {
    return {
      amountError: null,
      focusField: null,
      message: "Ce compte d'investissement est introuvable",
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidExecutedAt) {
    return {
      amountError: null,
      focusField: 'executedAt',
      message: 'La date de l’opération est invalide',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidAmount) {
    return {
      amountError:
        'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      focusField: 'amount',
      message: 'Le montant doit être supérieur à 0 avec 2 décimales maximum',
      status: 'error',
    };
  }

  return {
    amountError: null,
    focusField: null,
    message: 'Le type d’opération est invalide',
    status: 'error',
  };
}
