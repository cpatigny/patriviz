'use server';

/**
 * @fileoverview Server action for creating manual valuation snapshots on one
 * account detail page.
 */

import { refresh } from 'next/cache';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { findPrismaPortfolioPositionByIdForProfileAndAccount } from '@/lib/portfolio/portfolio-position-repository';
import { createPrismaPortfolioValuationSnapshot } from '@/lib/portfolio/portfolio-valuation-repository';
import {
  CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS,
  createPortfolioValuationSnapshots,
} from '@/lib/portfolio/portfolio-valuations';
import {
  CREATE_PORTFOLIO_VALUATION_FORM_ERRORS,
  parseCreatePortfolioValuationFormData,
} from '@/lib/validation/portfolio-valuations';

import { type PortfolioValuationFormState } from './portfolio-valuation-form-state';

const INITIAL_PORTFOLIO_VALUATION_FORM_STATE: PortfolioValuationFormState = {
  focusField: null,
  message: null,
  status: 'idle',
  valueError: null,
};

/**
 * Creates one or more manual valuation snapshots for positions owned by the
 * current authenticated profile.
 *
 * @param previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the valuation dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function createPortfolioValuationSnapshotAction(
  previousState: PortfolioValuationFormState = INITIAL_PORTFOLIO_VALUATION_FORM_STATE,
  formData: FormData,
): Promise<PortfolioValuationFormState> {
  void previousState;

  const currentProfile = await requireCurrentProfile();
  const parsedFormData = parseCreatePortfolioValuationFormData(formData);

  if (!parsedFormData.ok) {
    return getPortfolioValuationFormErrorState(parsedFormData.code);
  }

  const result = await createPortfolioValuationSnapshots(
    findPrismaPortfolioPositionByIdForProfileAndAccount,
    createPrismaPortfolioValuationSnapshot,
    {
      profileId: currentProfile.profile.id,
      accountId: parsedFormData.data.accountId,
      entries: parsedFormData.data.entries,
      valuedAt: parsedFormData.data.valuedAt,
    },
  );

  if (!result.ok) {
    return getPortfolioValuationServiceErrorState(result.code);
  }

  refresh();

  return {
    focusField: null,
    message:
      result.snapshots.length === 1
        ? `Valorisation ajoutée : ${result.snapshots[0]!.positionLabel}.`
        : `${result.snapshots.length} valorisations ajoutées.`,
    status: 'success',
    valueError: null,
  };
}

function getPortfolioValuationFormErrorState(
  code: (typeof CREATE_PORTFOLIO_VALUATION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_VALUATION_FORM_ERRORS],
): PortfolioValuationFormState {
  if (code === CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValuedAt) {
    return {
      focusField: 'valuedAt',
      message: 'La date de valorisation est invalide',
      status: 'error',
      valueError: null,
    };
  }

  return {
    focusField: 'value',
    message:
      'Renseignez au moins une valorisation valide, supérieure à 0 avec 2 décimales maximum',
    status: 'error',
    valueError:
      'Renseignez au moins une valorisation valide, supérieure à 0 avec 2 décimales maximum',
  };
}

function getPortfolioValuationServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS)[keyof typeof CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS],
): PortfolioValuationFormState {
  if (code === CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.positionNotFound) {
    return {
      focusField: 'value',
      message: 'Une des positions sélectionnées est introuvable',
      status: 'error',
      valueError: null,
    };
  }

  if (code === CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidValuedAt) {
    return {
      focusField: 'valuedAt',
      message: 'La date de valorisation est invalide',
      status: 'error',
      valueError: null,
    };
  }

  return {
    focusField: 'value',
    message:
      'Renseignez au moins une valorisation valide, supérieure à 0 avec 2 décimales maximum',
    status: 'error',
    valueError:
      'Renseignez au moins une valorisation valide, supérieure à 0 avec 2 décimales maximum',
  };
}
