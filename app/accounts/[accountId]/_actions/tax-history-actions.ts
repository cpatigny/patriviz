'use server';

import { revalidatePath } from 'next/cache';

import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import {
  assertCanCreateTaxHistoryEntries,
  withBillingQuotaLock,
} from '@/lib/billing/billing-usage';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import type { ProfileSummary } from '@/lib/auth/profile';
import { invalidatePortfolioCachesForAccount } from '@/lib/cache/portfolio-cache-invalidation';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import { PORTFOLIO_TAX_LOT_KINDS } from '@/lib/constants/portfolio';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import {
  createPrismaPortfolioTaxLot,
  deletePrismaPortfolioTaxLot,
  updatePrismaPortfolioTaxLot,
} from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import {
  CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS,
  parseCreatePortfolioTaxHistoryFormData,
  parseDeletePortfolioTaxHistoryFormData,
  parseUpdatePortfolioTaxHistoryFormData,
} from '@/lib/validation/portfolio-tax-history';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

export type PortfolioTaxHistoryFormState = {
  amountError: string | null;
  dateError: string | null;
  message: string | null;
  quantityError: string | null;
  status: 'error' | 'idle' | 'success';
};

export type DeletePortfolioTaxHistoryState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

/**
 * Creates one manual fiscal-history entry for the current profile.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload submitted from the account page.
 * @returns Next form state with validation or success feedback.
 */
export async function createPortfolioTaxHistoryAction(
  _previousState: PortfolioTaxHistoryFormState,
  formData: FormData,
): Promise<PortfolioTaxHistoryFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'createPortfolioTaxHistoryAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readTaxHistoryScope(formData, 'accountId'),
  });

  if (!rateLimit.ok) {
    return getTaxHistoryRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseCreatePortfolioTaxHistoryFormData(formData);

  if (!parsedFormData.ok) {
    return getCreateTaxHistoryErrorState(parsedFormData.code);
  }

  const { accountId, ...taxLotData } = parsedFormData.data;
  const createdTaxLot = await withBillingQuotaLock(
    currentProfile.profile.id,
    async () => {
      const quota = await assertCanCreateTaxHistoryEntries(
        currentProfile.profile.id,
        1,
      );

      if (!quota.ok) {
        return quota;
      }

      return createPrismaPortfolioTaxLot({
        ...getPersistableTaxLotData(taxLotData),
        metadata: getManualTaxHistoryMetadata(taxLotData),
        portfolioAccountId: accountId,
        profileId: currentProfile.profile.id,
      });
    },
  );

  if (createdTaxLot && 'ok' in createdTaxLot && !createdTaxLot.ok) {
    return actionErrorState({
      amountError: null,
      dateError: null,
      message: createdTaxLot.message,
      quantityError: null,
    });
  }

  if (!createdTaxLot) {
    return actionErrorState({
      amountError: null,
      dateError: null,
      message: 'Ce compte est introuvable.',
      quantityError: null,
    });
  }

  await recomputePortfolioAnalyticsAfterTaxHistoryMutation(
    currentProfile.profile.id,
    accountId,
  );
  await revalidateTaxHistoryPaths(accountId, currentProfile.profile);

  return actionSuccessState({
    amountError: null,
    dateError: null,
    message: 'Donnée fiscale ajoutée.',
    quantityError: null,
  });
}

/**
 * Updates one manual fiscal-history entry for the current profile.
 *
 * @param _previousState Previous form state returned by useActionState.
 * @param formData Raw browser form payload submitted from the account page.
 * @returns Next form state with validation or success feedback.
 */
export async function updatePortfolioTaxHistoryAction(
  _previousState: PortfolioTaxHistoryFormState,
  formData: FormData,
): Promise<PortfolioTaxHistoryFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updatePortfolioTaxHistoryAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readTaxHistoryScope(formData, 'taxLotId'),
  });

  if (!rateLimit.ok) {
    return getTaxHistoryRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseUpdatePortfolioTaxHistoryFormData(formData);

  if (!parsedFormData.ok) {
    return getCreateTaxHistoryErrorState(parsedFormData.code);
  }

  const { accountId, taxLotId, ...taxLotData } = parsedFormData.data;
  const updatedTaxLot = await updatePrismaPortfolioTaxLot({
    ...getPersistableTaxLotData(taxLotData),
    metadata: getManualTaxHistoryMetadata(taxLotData),
    portfolioAccountId: accountId,
    profileId: currentProfile.profile.id,
    taxLotId,
  });

  if (!updatedTaxLot) {
    return actionErrorState({
      amountError: null,
      dateError: null,
      message: 'Cette donnée fiscale est introuvable.',
      quantityError: null,
    });
  }

  await recomputePortfolioAnalyticsAfterTaxHistoryMutation(
    currentProfile.profile.id,
    accountId,
  );
  await revalidateTaxHistoryPaths(accountId, currentProfile.profile);

  return actionSuccessState({
    amountError: null,
    dateError: null,
    message: 'Donnée fiscale mise à jour.',
    quantityError: null,
  });
}

/**
 * Deletes one manual fiscal-history entry for the current profile.
 *
 * @param _previousState Previous button state returned by useActionState.
 * @param formData Raw browser form payload submitted from the account page.
 * @returns Next button state with user-facing feedback.
 */
export async function deletePortfolioTaxHistoryAction(
  _previousState: DeletePortfolioTaxHistoryState,
  formData: FormData,
): Promise<DeletePortfolioTaxHistoryState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deletePortfolioTaxHistoryAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: readTaxHistoryScope(formData, 'taxLotId'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const parsedFormData = parseDeletePortfolioTaxHistoryFormData(formData);

  if (!parsedFormData.ok) {
    return actionErrorState({
      message: 'La donnée fiscale ciblée est invalide.',
    });
  }

  const deleted = await deletePrismaPortfolioTaxLot({
    ...parsedFormData.data,
    profileId: currentProfile.profile.id,
  });

  if (!deleted) {
    return actionErrorState({
      message: 'Cette donnée fiscale est introuvable.',
    });
  }

  await recomputePortfolioAnalyticsAfterTaxHistoryMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await revalidateTaxHistoryPaths(
    parsedFormData.data.accountId,
    currentProfile.profile,
  );

  return actionSuccessState({
    message: 'Donnée fiscale supprimée.',
  });
}

function readTaxHistoryScope(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() || undefined;
}

function getTaxHistoryRateLimitErrorState(
  message: string,
): PortfolioTaxHistoryFormState {
  return actionErrorState({
    amountError: null,
    dateError: null,
    message,
    quantityError: null,
  });
}

function getCreateTaxHistoryErrorState(
  code: (typeof CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS],
): PortfolioTaxHistoryFormState {
  if (code === CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidDate) {
    return actionErrorState({
      amountError: null,
      dateError: 'La date est invalide.',
      message: 'La date est invalide.',
      quantityError: null,
    });
  }

  if (code === CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.missingRequiredDate) {
    return actionErrorState({
      amountError: null,
      dateError: 'Renseignez une date de disponibilité.',
      message: 'Renseignez une date de disponibilité.',
      quantityError: null,
    });
  }

  if (
    code === CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidAmount ||
    code === CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.missingRequiredAmount
  ) {
    return actionErrorState({
      amountError: 'Renseignez un montant valide.',
      dateError: null,
      message: 'Renseignez un montant valide.',
      quantityError: null,
    });
  }

  if (code === CREATE_PORTFOLIO_TAX_HISTORY_FORM_ERRORS.invalidQuantity) {
    return actionErrorState({
      amountError: null,
      dateError: null,
      message: 'Renseignez une quantité valide.',
      quantityError: 'Renseignez une quantité valide.',
    });
  }

  return actionErrorState({
    amountError: null,
    dateError: null,
    message: 'La donnée fiscale est invalide.',
    quantityError: null,
  });
}

async function revalidateTaxHistoryPaths(
  accountId: string,
  profile: ProfileSummary,
) {
  await invalidatePortfolioCachesForAccount({ accountId, profile });
  revalidatePath(getAccountRoute(accountId));
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(APP_ROUTES.accounts);
}

async function recomputePortfolioAnalyticsAfterTaxHistoryMutation(
  profileId: string,
  accountId: string,
) {
  await recomputePortfolioAnalyticsForTouchedAccounts({
    accountIds: [accountId],
    profileId,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
  });
}

function getPersistableTaxLotData<
  T extends {
    globalAcquisitionCostAmount?: string | null;
    globalPortfolioValueBeforeDisposalAmount?: string | null;
  },
>(data: T) {
  const persistableData = { ...data };

  delete persistableData.globalAcquisitionCostAmount;
  delete persistableData.globalPortfolioValueBeforeDisposalAmount;

  return persistableData;
}

function getManualTaxHistoryMetadata(data: {
  globalAcquisitionCostAmount?: string | null;
  globalPortfolioValueBeforeDisposalAmount?: string | null;
  kind: string;
}) {
  const metadata: {
    cryptoDisposal?: {
      globalAcquisitionCostAmount?: string;
      globalPortfolioValueBeforeDisposalAmount?: string;
    };
    recordedAt: string;
    source: string;
  } = {
    recordedAt: new Date().toISOString(),
    source: 'USER_MANUAL_CORRECTION',
  };

  if (data.kind !== PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal) {
    return metadata;
  }

  const cryptoDisposal = {
    ...(data.globalAcquisitionCostAmount
      ? { globalAcquisitionCostAmount: data.globalAcquisitionCostAmount }
      : {}),
    ...(data.globalPortfolioValueBeforeDisposalAmount
      ? {
          globalPortfolioValueBeforeDisposalAmount:
            data.globalPortfolioValueBeforeDisposalAmount,
        }
      : {}),
  };

  if (Object.keys(cryptoDisposal).length > 0) {
    metadata.cryptoDisposal = cryptoDisposal;
  }

  return metadata;
}
