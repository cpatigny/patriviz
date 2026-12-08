'use server';

/**
 * @fileoverview Server actions for creating, updating, and deleting manual
 * portfolio valuation snapshots on one account detail page.
 */

import {
  actionErrorState,
  actionIdleState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import type { ProfileSummary } from '@/lib/auth/profile';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  assertCanCreateValuations,
  withBillingQuotaLock,
} from '@/lib/billing/billing-usage';
import { invalidatePortfolioCachesForAccount } from '@/lib/cache/portfolio-cache-invalidation';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import { findPrismaPortfolioPositionByIdForProfileAndAccount } from '@/lib/portfolio/portfolio-position-repository';
import {
  deletePrismaPortfolioValuationSnapshot,
  findPrismaPortfolioValuationSnapshotByIdForProfileAndAccount,
  listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile,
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
import {
  isDateOnlyOnOrAfterDate,
  parseDateOnlyToUtcDate,
} from '@/lib/validation/date-only';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import {
  writeServerLog,
  type ServerLogFields,
} from '@/lib/observability/server-logger';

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
const FUTURE_VALUED_AT_MESSAGE =
  'La date de valorisation ne peut pas être dans le futur';
const INVALID_VALUE_MESSAGE =
  'Le montant doit être supérieur à 0 avec 2 décimales maximum';
const INVALID_BATCH_VALUES_MESSAGE =
  'Renseignez au moins une valorisation valide, supérieure à 0 avec 2 décimales maximum';
const POSITION_NOT_FOUND_MESSAGE =
  'Un des supports sélectionnés est introuvable';
const SNAPSHOT_NOT_FOUND_MESSAGE = 'Cette valorisation est introuvable';
const SLOW_VALUATION_MUTATION_LOG_THRESHOLD_MS = 3_000;
const VALUATION_BEFORE_ACCOUNT_OPENED_MESSAGE =
  'La date de valorisation ne peut pas être antérieure à l’ouverture du compte';

/**
 * Loads the last saved value per position strictly before the chosen day.
 *
 * @param accountId Account displayed in the valuation form.
 * @param valuedAt Selected day in YYYY-MM-DD format.
 * @returns Reference values scoped to the current profile's account.
 */
export async function loadPreviousPortfolioValuationsAction(
  accountId: string,
  valuedAt: string,
) {
  if (
    typeof accountId !== 'string' ||
    !/^[a-z0-9_-]{1,64}$/iu.test(accountId) ||
    typeof valuedAt !== 'string' ||
    valuedAt.length !== 10
  ) {
    return [];
  }

  const before = parseDateOnlyToUtcDate(valuedAt);
  if (!before) {
    return [];
  }

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'loadPreviousPortfolioValuationsAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.readExpensive,
  });
  if (!rateLimit.ok) {
    return [];
  }

  return listPrismaLatestPortfolioPositionValuationsByAccountIdForProfile(
    currentProfile.profile.id,
    accountId,
    before,
  );
}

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
  const timing = createValuationActionTiming();

  timing.start('authRateLimitMs');
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'createPortfolioValuationSnapshotAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readValuationScope(formData, 'accountId'),
  });
  timing.end('authRateLimitMs');

  if (!rateLimit.ok) {
    writeSlowValuationMutationTiming('create', timing, {
      status: 'rate_limited',
    });
    return getPortfolioValuationRateLimitErrorState(rateLimit.message);
  }

  timing.start('parseFormMs');
  const parsedFormData = parseCreatePortfolioValuationFormData(formData);
  timing.end('parseFormMs');

  if (!parsedFormData.ok) {
    writeSlowValuationMutationTiming('create', timing, {
      errorCode: parsedFormData.code,
      status: 'form_error',
    });
    return getPortfolioValuationCreateFormErrorState(parsedFormData.code);
  }

  timing.set('entryCount', parsedFormData.data.entries.length);
  timing.start('loadAccountMs');
  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  timing.end('loadAccountMs');

  if (!account) {
    writeSlowValuationMutationTiming('create', timing, {
      errorCode: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.positionNotFound,
      status: 'account_not_found',
    });
    return getPortfolioValuationServiceErrorState(
      CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.positionNotFound,
    );
  }

  if (
    !isDateOnlyOnOrAfterDate(parsedFormData.data.valuedAt, account.openedAt)
  ) {
    writeSlowValuationMutationTiming('create', timing, {
      errorCode: 'VALUATION_BEFORE_ACCOUNT_OPENED',
      status: 'date_error',
    });
    return getValuationBeforeAccountOpenedState();
  }

  timing.start('billingQuotaLockMs');
  const result = await withBillingQuotaLock(
    currentProfile.profile.id,
    async () => {
      timing.start('assertQuotaMs');
      const quota = await assertCanCreateValuations(
        currentProfile.profile.id,
        parsedFormData.data.entries.length,
      );
      timing.end('assertQuotaMs');

      if (!quota.ok) {
        return quota;
      }

      timing.start('createSnapshotsMs');
      const snapshotsResult = await createPortfolioValuationSnapshots(
        findPrismaPortfolioPositionByIdForProfileAndAccount,
        upsertPrismaPortfolioValuationSnapshots,
        {
          profileId: currentProfile.profile.id,
          ...parsedFormData.data,
        },
      );
      timing.end('createSnapshotsMs');

      return snapshotsResult;
    },
  );
  timing.end('billingQuotaLockMs');

  if (!result.ok && 'message' in result) {
    writeSlowValuationMutationTiming('create', timing, {
      status: 'quota_error',
    });
    return actionErrorState({
      focusField: null,
      message: result.message,
      valueError: null,
    });
  }

  if (!result.ok) {
    writeSlowValuationMutationTiming('create', timing, {
      errorCode: result.code,
      status: 'service_error',
    });
    return getPortfolioValuationServiceErrorState(result.code);
  }

  timing.start('analyticsRecomputeMs');
  await recomputePortfolioAnalyticsAfterValuationMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  timing.end('analyticsRecomputeMs');
  timing.start('cacheInvalidationMs');
  await invalidateValuationMutationCaches(
    parsedFormData.data.accountId,
    currentProfile.profile,
  );
  timing.end('cacheInvalidationMs');

  writeSlowValuationMutationTiming('create', timing, {
    snapshotCount: result.snapshots.length,
    status: 'success',
  });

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
  await invalidateValuationMutationCaches(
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
  const timing = createValuationActionTiming();

  timing.start('authRateLimitMs');
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deletePortfolioValuationSnapshotAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: readValuationScope(formData, 'snapshotId'),
  });
  timing.end('authRateLimitMs');

  if (!rateLimit.ok) {
    writeSlowValuationMutationTiming('delete', timing, {
      status: 'rate_limited',
    });
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  timing.start('parseFormMs');
  const accountId = formData.get('accountId')?.toString().trim() ?? '';
  const snapshotId = formData.get('snapshotId')?.toString().trim() ?? '';
  timing.end('parseFormMs');

  if (!accountId || !snapshotId) {
    writeSlowValuationMutationTiming('delete', timing, {
      errorCode: 'MISSING_DELETE_SCOPE',
      status: 'form_error',
    });
    return actionErrorState({
      message: SNAPSHOT_NOT_FOUND_MESSAGE,
    });
  }

  timing.start('loadSnapshotMs');
  const snapshot =
    await findPrismaPortfolioValuationSnapshotByIdForProfileAndAccount(
      currentProfile.profile.id,
      accountId,
      snapshotId,
    );
  timing.end('loadSnapshotMs');

  if (!snapshot) {
    writeSlowValuationMutationTiming('delete', timing, {
      errorCode: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.snapshotNotFound,
      status: 'snapshot_not_found',
    });
    return actionErrorState({
      message: SNAPSHOT_NOT_FOUND_MESSAGE,
    });
  }

  timing.start('deleteSnapshotMs');
  const deleted = await deletePrismaPortfolioValuationSnapshot({
    accountId,
    profileId: currentProfile.profile.id,
    snapshotId,
  });
  timing.end('deleteSnapshotMs');

  if (!deleted) {
    writeSlowValuationMutationTiming('delete', timing, {
      errorCode: CREATE_PORTFOLIO_VALUATION_SNAPSHOT_ERRORS.snapshotNotFound,
      status: 'snapshot_not_found',
    });
    return actionErrorState({
      message: SNAPSHOT_NOT_FOUND_MESSAGE,
    });
  }

  timing.start('analyticsRecomputeMs');
  await recomputePortfolioAnalyticsAfterValuationMutation(
    currentProfile.profile.id,
    accountId,
  );
  timing.end('analyticsRecomputeMs');
  timing.start('cacheInvalidationMs');
  await invalidateValuationMutationCaches(accountId, currentProfile.profile);
  timing.end('cacheInvalidationMs');

  writeSlowValuationMutationTiming('delete', timing, {
    status: 'success',
  });

  return actionSuccessState({
    deletedSnapshotId: snapshotId,
    message: `Valorisation supprimée : ${snapshot.positionLabel}.`,
  });
}

function readValuationScope(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() || undefined;
}

function createValuationActionTiming() {
  const startedAt = performance.now();
  const phaseStarts = new Map<string, number>();
  const fields: Record<string, number | string> = {};

  return {
    end(fieldName: string) {
      const phaseStartedAt = phaseStarts.get(fieldName);

      if (phaseStartedAt === undefined) {
        return;
      }

      fields[fieldName] = Math.round(performance.now() - phaseStartedAt);
      phaseStarts.delete(fieldName);
    },
    getFields() {
      return {
        ...fields,
        totalMs: Math.round(performance.now() - startedAt),
      };
    },
    set(fieldName: string, value: number | string) {
      fields[fieldName] = value;
    },
    start(fieldName: string) {
      phaseStarts.set(fieldName, performance.now());
    },
  };
}

function writeSlowValuationMutationTiming(
  operation: 'create' | 'delete',
  timing: ReturnType<typeof createValuationActionTiming>,
  fields: ServerLogFields,
) {
  const timingFields = timing.getFields();

  if (timingFields.totalMs < SLOW_VALUATION_MUTATION_LOG_THRESHOLD_MS) {
    return;
  }

  writeServerLog({
    event: `portfolio_valuation.${operation}.slow`,
    fields: {
      ...timingFields,
      ...fields,
    },
    level: 'warn',
  });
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
 * Invalidates cached account data that display valuation-derived totals and
 * charts. The client-side mutation flow owns the visible route refresh.
 *
 * @param accountId Account whose valuation history changed.
 * @param profile Current profile used to scope portfolio cache entries.
 */
async function invalidateValuationMutationCaches(
  accountId: string,
  profile: ProfileSummary,
) {
  await invalidatePortfolioCachesForAccount({ accountId, profile });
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

  if (code === CREATE_PORTFOLIO_VALUATION_FORM_ERRORS.futureValuedAt) {
    return actionErrorState({
      focusField: 'valuedAt',
      message: FUTURE_VALUED_AT_MESSAGE,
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

  if (code === UPDATE_PORTFOLIO_VALUATION_FORM_ERRORS.futureValuedAt) {
    return actionErrorState({
      focusField: 'valuedAt',
      message: FUTURE_VALUED_AT_MESSAGE,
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
