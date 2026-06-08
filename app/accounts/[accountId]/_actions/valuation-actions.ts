'use server';

/**
 * @fileoverview Server actions for creating, updating, and deleting manual
 * portfolio valuation snapshots on one account detail page.
 */

import { revalidatePath } from 'next/cache';

import {
  actionErrorState,
  actionIdleState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import type { ProfileSummary } from '@/lib/auth/profile';
import {
  assertCanCreateValuations,
  withBillingQuotaLock,
} from '@/lib/billing/billing-usage';
import { invalidatePortfolioCachesForAccount } from '@/lib/cache/portfolio-cache-invalidation';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import { findPrismaPortfolioPositionByIdForProfileAndAccount } from '@/lib/portfolio/portfolio-position-repository';
import {
  deletePrismaPortfolioValuationSnapshot,
  findPrismaPortfolioValuationSnapshotByIdForProfileAndAccount,
  updatePrismaPortfolioValuationSnapshot,
  upsertPrismaPortfolioValuationSnapshots,
} from '@/lib/portfolio/portfolio-valuation-repository';
import {
  CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS,
  createPortfolioValuationSnapshots,
  updatePortfolioValuationSnapshot,
} from '@/lib/portfolio/portfolio-valuations';
import {
  CREATE_PORTFOLIO_VALUATION_FORM_ERRORS,
  parseCreatePortfolioValuationFormData,
  parseUpdatePortfolioValuationFormData,
  UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS,
} from '@/lib/validation/portfolio-valuations';
import { isDateOnlyOnOrAfterDate } from '@/lib/validation/date-only';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

import { type PortfolioValuationFormState } from '../_components/portfolio-valuation-form-state';

/**
 * Server-action state returned by valuation deletion confirmations.
 */
export type DeletePortfolioValuationState = {
  deletedSnapshotId?: string | undefined;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

const getInitialPortfolioValuationFormState = (): PortfolioValuationFormState =>
  actionIdleState({
    focusField: null,
    message: null,
    valueError: null,
  });

const getInitialDeletePortfolioValuationState =
  (): DeletePortfolioValuationState => actionIdleState({ message: null });

const INVALID_VALUED_AT_MESSAGE = 'La date de valorisation est invalide';
const INVALID_VALUE_MESSAGE =
  'Le montant doit être supérieur à 0 avec 2 décimales maximum';
const INVALID_BATCH_VALUES_MESSAGE =
  'Renseignez au moins une valorisation valide, supérieure à 0 avec 2 décimales maximum';
const POSITION_NOT_FOUND_MESSAGE =
  'Un des supports sélectionnés est introuvable';
const SNAPSHOT_NOT_FOUND_MESSAGE = 'Cette valorisation est introuvable';
const VALUATION_BEFORE_ACCOUNT_OPENED_MESSAGE =
  'La date de valorisation ne peut pas être antérieure à l’ouverture du compte';

/**
 * Records one or more manual valuation snapshots for positions owned by the
 * current authenticated profile, updating same-day valuations when present.
 *
 * @param previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the valuation dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function createPortfolioValuationSnapshotAction(
  previousState: PortfolioValuationFormState = getInitialPortfolioValuationFormState(),
  formData: FormData,
): Promise<PortfolioValuationFormState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'createPortfolioValuationSnapshotAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readValuationScope(formData, 'accountId'),
  });

  if (!rateLimit.ok) {
    return getPortfolioValuationRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseCreatePortfolioValuationFormData(formData);

  if (!parsedFormData.ok) {
    return getPortfolioValuationCreateFormErrorState(parsedFormData.code);
  }

  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );

  if (!account) {
    return getPortfolioValuationServiceErrorState(
      CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.positionNotFound,
    );
  }

  if (
    !isDateOnlyOnOrAfterDate(parsedFormData.data.valuedAt, account.openedAt)
  ) {
    return getValuationBeforeAccountOpenedState();
  }

  const result = await withBillingQuotaLock(
    currentProfile.profile.id,
    async () => {
      const quota = await assertCanCreateValuations(
        currentProfile.profile.id,
        parsedFormData.data.entries.length,
      );

      if (!quota.ok) {
        return quota;
      }

      return createPortfolioValuationSnapshots(
        findPrismaPortfolioPositionByIdForProfileAndAccount,
        upsertPrismaPortfolioValuationSnapshots,
        {
          profileId: currentProfile.profile.id,
          ...parsedFormData.data,
        },
      );
    },
  );

  if (!result.ok && 'message' in result) {
    return actionErrorState({
      focusField: null,
      message: result.message,
      valueError: null,
    });
  }

  if (!result.ok) {
    return getPortfolioValuationServiceErrorState(result.code);
  }

  await recomputePortfolioAnalyticsAfterValuationMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await revalidateValuationMutationPaths(
    parsedFormData.data.accountId,
    currentProfile.profile,
  );

  return actionSuccessState({
    focusField: null,
    message:
      result.snapshots.length === 1
        ? `Valorisation enregistrée : ${result.snapshots[0]!.positionLabel}.`
        : `${result.snapshots.length} valorisations enregistrées.`,
    snapshots: result.snapshots,
    valueError: null,
  });
}

/**
 * Updates one manual valuation snapshot owned by the current authenticated
 * profile.
 *
 * @param previousState Previous form state returned by the server action
 * reducer contract.
 * @param formData Raw browser form payload submitted by the valuation edit
 * dialog.
 * @returns The next form state, including field focus hints and a user-facing
 * success or error message.
 */
export async function updatePortfolioValuationSnapshotAction(
  previousState: PortfolioValuationFormState = getInitialPortfolioValuationFormState(),
  formData: FormData,
): Promise<PortfolioValuationFormState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updatePortfolioValuationSnapshotAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readValuationScope(formData, 'snapshotId'),
  });

  if (!rateLimit.ok) {
    return getPortfolioValuationRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseUpdatePortfolioValuationFormData(formData);

  if (!parsedFormData.ok) {
    return getPortfolioValuationUpdateFormErrorState(parsedFormData.code);
  }

  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );

  if (!account) {
    return getPortfolioValuationServiceErrorState(
      CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.snapshotNotFound,
    );
  }

  if (
    !isDateOnlyOnOrAfterDate(parsedFormData.data.valuedAt, account.openedAt)
  ) {
    return getValuationBeforeAccountOpenedState();
  }

  const result = await updatePortfolioValuationSnapshot(
    findPrismaPortfolioValuationSnapshotByIdForProfileAndAccount,
    updatePrismaPortfolioValuationSnapshot,
    {
      profileId: currentProfile.profile.id,
      ...parsedFormData.data,
    },
  );

  if (!result.ok) {
    return getPortfolioValuationServiceErrorState(result.code);
  }

  await recomputePortfolioAnalyticsAfterValuationMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await revalidateValuationMutationPaths(
    parsedFormData.data.accountId,
    currentProfile.profile,
  );

  return actionSuccessState({
    focusField: null,
    deletedSnapshotIds: result.deletedSnapshotIds,
    message: `Valorisation mise à jour : ${result.snapshot.positionLabel}.`,
    snapshot: result.snapshot,
    valueError: null,
  });
}

/**
 * Deletes one valuation snapshot after validating ownership and account
 * membership.
 *
 * @param previousState Previous delete confirmation state.
 * @param formData Raw browser form payload submitted by the confirmation
 * dialog.
 * @returns The next delete confirmation state with one user-facing outcome
 * message.
 */
export async function deletePortfolioValuationSnapshotAction(
  previousState: DeletePortfolioValuationState = getInitialDeletePortfolioValuationState(),
  formData: FormData,
): Promise<DeletePortfolioValuationState> {
  void previousState;

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deletePortfolioValuationSnapshotAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: readValuationScope(formData, 'snapshotId'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const accountId = formData.get('accountId')?.toString().trim() ?? '';
  const snapshotId = formData.get('snapshotId')?.toString().trim() ?? '';

  if (!accountId || !snapshotId) {
    return actionErrorState({
      message: SNAPSHOT_NOT_FOUND_MESSAGE,
    });
  }

  const snapshot =
    await findPrismaPortfolioValuationSnapshotByIdForProfileAndAccount(
      currentProfile.profile.id,
      accountId,
      snapshotId,
    );

  if (!snapshot) {
    return actionErrorState({
      message: SNAPSHOT_NOT_FOUND_MESSAGE,
    });
  }

  const deleted = await deletePrismaPortfolioValuationSnapshot({
    accountId,
    profileId: currentProfile.profile.id,
    snapshotId,
  });

  if (!deleted) {
    return actionErrorState({
      message: SNAPSHOT_NOT_FOUND_MESSAGE,
    });
  }

  await recomputePortfolioAnalyticsAfterValuationMutation(
    currentProfile.profile.id,
    accountId,
  );
  await revalidateValuationMutationPaths(accountId, currentProfile.profile);

  return actionSuccessState({
    deletedSnapshotId: snapshotId,
    message: `Valorisation supprimée : ${snapshot.positionLabel}.`,
  });
}

function readValuationScope(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() || undefined;
}

async function recomputePortfolioAnalyticsAfterValuationMutation(
  profileId: string,
  accountId: string,
) {
  await recomputePortfolioAnalyticsForTouchedAccounts({
    accountIds: [accountId],
    profileId,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
  });
}

function getPortfolioValuationRateLimitErrorState(
  message: string,
): PortfolioValuationFormState {
  return actionErrorState({
    focusField: null,
    message,
    valueError: null,
  });
}

function getValuationBeforeAccountOpenedState(): PortfolioValuationFormState {
  return actionErrorState({
    focusField: 'valuedAt',
    message: VALUATION_BEFORE_ACCOUNT_OPENED_MESSAGE,
    valueError: null,
  });
}

/**
 * Revalidates account pages that display valuation-derived totals and charts.
 *
 * @param accountId Account whose valuation history changed.
 */
async function revalidateValuationMutationPaths(
  accountId: string,
  profile: ProfileSummary,
) {
  await invalidatePortfolioCachesForAccount({ accountId, profile });
  revalidatePath(getAccountRoute(accountId));
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(APP_ROUTES.accounts);
}

/**
 * Maps batch-creation form-parser failures to one UI-focused form state.
 */
function getPortfolioValuationCreateFormErrorState(
  code: (typeof CREATE_PORTFOLIO_VALUATION_FORM_ERRORS)[keyof typeof CREATE_PORTFOLIO_VALUATION_FORM_ERRORS],
): PortfolioValuationFormState {
  if (code === CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValuedAt) {
    return actionErrorState({
      focusField: 'valuedAt',
      message: INVALID_VALUED_AT_MESSAGE,
      valueError: null,
    });
  }

  return actionErrorState({
    focusField: 'value',
    message: INVALID_BATCH_VALUES_MESSAGE,
    valueError: INVALID_BATCH_VALUES_MESSAGE,
  });
}

/**
 * Maps single-snapshot update form-parser failures to one UI-focused form
 * state.
 */
function getPortfolioValuationUpdateFormErrorState(
  code: (typeof UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS],
): PortfolioValuationFormState {
  if (code === UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValuedAt) {
    return actionErrorState({
      focusField: 'valuedAt',
      message: INVALID_VALUED_AT_MESSAGE,
      valueError: null,
    });
  }

  if (code === UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.invalidValue) {
    return actionErrorState({
      focusField: 'value',
      message: INVALID_VALUE_MESSAGE,
      valueError: INVALID_VALUE_MESSAGE,
    });
  }

  return actionErrorState({
    focusField: null,
    message: SNAPSHOT_NOT_FOUND_MESSAGE,
    valueError: null,
  });
}

/**
 * Maps valuation-service failures to one UI-focused form state.
 */
function getPortfolioValuationServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS)[keyof typeof CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS],
): PortfolioValuationFormState {
  if (code === CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.positionNotFound) {
    return actionErrorState({
      focusField: 'value',
      message: POSITION_NOT_FOUND_MESSAGE,
      valueError: null,
    });
  }

  if (code === CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.snapshotNotFound) {
    return actionErrorState({
      focusField: null,
      message: SNAPSHOT_NOT_FOUND_MESSAGE,
      valueError: null,
    });
  }

  if (code === CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.invalidValuedAt) {
    return actionErrorState({
      focusField: 'valuedAt',
      message: INVALID_VALUED_AT_MESSAGE,
      valueError: null,
    });
  }

  return actionErrorState({
    focusField: 'value',
    message: INVALID_VALUE_MESSAGE,
    valueError: INVALID_VALUE_MESSAGE,
  });
}
