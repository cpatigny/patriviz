'use server';

/**
 * @fileoverview Server actions for creating account-level and position-linked
 * portfolio transactions.
 */

import { refresh } from 'next/cache';

import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { PORTFOLIO_TRANSACTION_KIND_LABELS } from '@/lib/constants/portfolio';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import { findPrismaPortfolioPositionByIdForProfileAndAccount } from '@/lib/portfolio/portfolio-position-repository';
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
 * Creates one account-level or position-linked transaction in the current
 * authenticated profile account.
 *
 * @param _previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the add-transaction
 * dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function createPortfolioTransactionAction(
  _previousState: PortfolioTransactionFormState,
  formData: FormData,
): Promise<PortfolioTransactionFormState> {
  const currentProfile = await requireCurrentProfile();
  const accountId = getTransactionAccountId(formData);

  if (!accountId) {
    return getCreatePortfolioTransactionFormErrorState(
      CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidAccountId,
    );
  }

  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    accountId,
  );

  if (!account) {
    return getCreatePortfolioTransactionServiceErrorState(
      CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound,
    );
  }

  const parsedFormData = parseCreatePortfolioTransactionFormData(
    formData,
    account.kind,
  );

  if (!parsedFormData.ok) {
    return getCreatePortfolioTransactionFormErrorState(parsedFormData.code);
  }

  const result = await createPortfolioTransaction(
    async (profileId, targetAccountId) =>
      profileId === currentProfile.profile.id && targetAccountId === account.id
        ? { id: account.id, kind: account.kind }
        : null,
    findPrismaPortfolioPositionByIdForProfileAndAccountForActions,
    createPrismaPortfolioTransaction,
    {
      profileId: currentProfile.profile.id,
      accountKind: account.kind,
      accountId: parsedFormData.data.accountId,
      kind: parsedFormData.data.kind,
      executedAt: parsedFormData.data.executedAt,
      amount:
        'amount' in parsedFormData.data
          ? parsedFormData.data.amount
          : undefined,
      description: parsedFormData.data.description,
      positionId:
        'positionId' in parsedFormData.data
          ? parsedFormData.data.positionId
          : undefined,
      quantity:
        'quantity' in parsedFormData.data
          ? parsedFormData.data.quantity
          : undefined,
      unitPrice:
        'unitPrice' in parsedFormData.data
          ? parsedFormData.data.unitPrice
          : undefined,
      feeAmount:
        'feeAmount' in parsedFormData.data
          ? parsedFormData.data.feeAmount
          : undefined,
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

/**
 * Resolves the authenticated profile required by account-scoped transaction
 * actions.
 */
async function requireCurrentProfile() {
  const currentProfile = await getCurrentProfile();

  if (!currentProfile) {
    throw new Error('Current authenticated profile is missing.');
  }

  return currentProfile;
}

/**
 * Narrows one accessible position lookup to the contract expected by the
 * transaction service.
 */
async function findPrismaPortfolioPositionByIdForProfileAndAccountForActions(
  profileId: string,
  accountId: string,
  positionId: string,
) {
  return findPrismaPortfolioPositionByIdForProfileAndAccount(
    profileId,
    accountId,
    positionId,
  );
}

/**
 * Extracts the raw account identifier before the account-kind-specific parser
 * can run.
 */
function getTransactionAccountId(formData: FormData) {
  return formData.get('accountId')?.toString().trim() ?? '';
}

/**
 * Maps transaction form-parser failures to one UI-focused form state.
 */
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

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidPositionId) {
    return {
      amountError: null,
      focusField: 'positionId',
      message: 'Sélectionnez une position',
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

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidQuantity) {
    return {
      amountError: null,
      focusField: 'quantity',
      message: 'La quantité doit être supérieure à 0',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidUnitPrice) {
    return {
      amountError: null,
      focusField: 'unitPrice',
      message: 'Le prix unitaire doit être supérieur à 0',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_FORM_ERRORS.invalidFeeAmount) {
    return {
      amountError: null,
      focusField: 'feeAmount',
      message: 'Les frais sont invalides',
      status: 'error',
    };
  }

  return {
    amountError: null,
    focusField: null,
    message: `La note dépasse ${MAX_PORTFOLIO_TRANSACTION_DESCRIPTION_LENGTH} caractères`,
    status: 'error',
  };
}

/**
 * Maps transaction-service failures to one UI-focused form state.
 */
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

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound) {
    return {
      amountError: null,
      focusField: 'positionId',
      message: 'Cette position est introuvable',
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

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidPositionId) {
    return {
      amountError: null,
      focusField: 'positionId',
      message: 'Sélectionnez une position',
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

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidQuantity) {
    return {
      amountError: null,
      focusField: 'quantity',
      message: 'La quantité doit être supérieure à 0',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidUnitPrice) {
    return {
      amountError: null,
      focusField: 'unitPrice',
      message: 'Le prix unitaire doit être supérieur à 0',
      status: 'error',
    };
  }

  if (code === CREATE_PORTFOLIO_TRANSACTION_ERRORS.invalidFeeAmount) {
    return {
      amountError: null,
      focusField: 'feeAmount',
      message: 'Les frais sont invalides',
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
