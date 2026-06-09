'use server';

import { revalidatePath } from 'next/cache';

import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  invalidateDashboardCachesForProfile,
  invalidatePortfolioCachesForAccount,
} from '@/lib/cache/portfolio-cache-invalidation';
import {
  assertCanCreatePortfolioAccount,
  withBillingQuotaLock,
} from '@/lib/billing/billing-usage';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import {
  archivePrismaPortfolioAccount,
  countPrismaPortfolioAccountDeletionBlockingData,
  countPrismaPortfolioAccountLinkedData,
  createPrismaPortfolioAccount,
  deletePrismaPortfolioAccount,
  findPrismaArchivedPortfolioAccountByIdForProfile,
  findPrismaPortfolioAccountByIdForProfile,
  restorePrismaPortfolioAccount,
  updatePrismaPortfolioAccount,
  updatePrismaPortfolioAccountTaxAssumptions,
} from '@/lib/portfolio/portfolio-account-repository';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import { normalizePortfolioAccountTaxAssumptions } from '@/lib/portfolio/tax/shared/portfolio-tax-assumptions';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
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
import { parsePortfolioAccountTaxAssumptionsFormData } from '@/lib/validation/portfolio-tax-assumptions';

export type PortfolioAccountFormState = {
  accountId?: string | null;
  focusField: 'name' | 'openedAt' | null;
  message: string | null;
  nameError: string | null;
  openedAtError: string | null;
  status: 'error' | 'idle' | 'success';
};

export type ArchivePortfolioAccountState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

export type RestorePortfolioAccountState = ArchivePortfolioAccountState;

export type DeletePortfolioAccountState = ArchivePortfolioAccountState;

export type PortfolioAccountTaxAssumptionsFormState = {
  message: string | null;
  perAnnuityStartAgeError?: string | null;
  perAnnuityTypeError?: string | null;
  perContributionDeductibilityError: string | null;
  perDeductedContributionShareError?: string | null;
  status: 'error' | 'idle' | 'success';
  taxExitModeError: string | null;
};

const PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE =
  "La date d'ouverture est requise";
const PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE =
  "La date d'ouverture ne peut pas être dans le futur";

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
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'createPortfolioAccountAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
  });

  if (!rateLimit.ok) {
    return getPortfolioAccountRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseCreatePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return getCreatePortfolioAccountFormErrorState(parsedFormData.code);
  }

  const result = await withBillingQuotaLock(
    currentProfile.profile.id,
    async () => {
      const quota = await assertCanCreatePortfolioAccount(
        currentProfile.profile.id,
      );

      if (!quota.ok) {
        return quota;
      }

      return createPortfolioAccount(createPrismaPortfolioAccount, {
        profileId: currentProfile.profile.id,
        ...parsedFormData.data,
      });
    },
  );

  if (!result.ok && 'message' in result) {
    return actionErrorState({
      accountId: null,
      focusField: null,
      nameError: null,
      openedAtError: null,
      message: result.message,
    });
  }

  if (!result.ok) {
    return getCreatePortfolioAccountServiceErrorState(result.code);
  }

  await recomputePortfolioAnalyticsAfterAccountMutation(
    currentProfile.profile.id,
    result.account.id,
  );
  await invalidateDashboardCachesForProfile(currentProfile.profile);
  revalidatePath(APP_ROUTES.accounts);
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(getAccountRoute(result.account.id));

  return actionSuccessState({
    accountId: result.account.id,
    focusField: null,
    nameError: null,
    openedAtError: null,
    message: `${PORTFOLIO_ACCOUNT_KIND_LABELS[result.account.kind]} ajouté : ${result.account.name}.`,
  });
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
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updatePortfolioAccountAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readFormScope(formData, 'accountId'),
  });

  if (!rateLimit.ok) {
    return getPortfolioAccountRateLimitErrorState(rateLimit.message);
  }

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
      ...parsedFormData.data,
    },
  );

  if (!result.ok) {
    return getUpdatePortfolioAccountServiceErrorState(result.code);
  }

  await recomputePortfolioAnalyticsAfterAccountMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: parsedFormData.data.accountId,
    profile: currentProfile.profile,
  });

  return actionSuccessState({
    focusField: null,
    nameError: null,
    openedAtError: null,
    message: `Compte mis à jour : ${result.account.name}.`,
  });
}

/**
 * Updates optional fiscal assumptions used by account tax estimates.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload submitted by the account detail page.
 * @returns The next form state with a user-facing outcome.
 */
export async function updatePortfolioAccountTaxAssumptionsAction(
  _previousState: PortfolioAccountTaxAssumptionsFormState,
  formData: FormData,
): Promise<PortfolioAccountTaxAssumptionsFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updatePortfolioAccountTaxAssumptionsAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readFormScope(formData, 'accountId'),
  });

  if (!rateLimit.ok) {
    return getPortfolioAccountTaxAssumptionsRateLimitErrorState(
      rateLimit.message,
    );
  }

  const parsedFormData = parsePortfolioAccountTaxAssumptionsFormData(formData);

  if (!parsedFormData.ok) {
    return getPortfolioAccountTaxAssumptionsFormErrorState(parsedFormData.code);
  }

  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );

  if (!account) {
    return actionErrorState({
      message: 'Ce compte est introuvable.',
      perAnnuityStartAgeError: null,
      perAnnuityTypeError: null,
      perContributionDeductibilityError: null,
      perDeductedContributionShareError: null,
      taxExitModeError: null,
    });
  }

  const normalizedAssumptions = normalizePortfolioAccountTaxAssumptions(
    account.kind,
    parsedFormData.data,
  );

  await updatePrismaPortfolioAccountTaxAssumptions({
    accountId: account.id,
    profileId: currentProfile.profile.id,
    ...normalizedAssumptions,
  });

  await recomputePortfolioAnalyticsAfterAccountMutation(
    currentProfile.profile.id,
    account.id,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: account.id,
    profile: currentProfile.profile,
  });
  revalidatePath(getAccountRoute(account.id));
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(APP_ROUTES.accounts);

  return actionSuccessState({
    message: 'Paramètres fiscaux mis à jour.',
    perAnnuityStartAgeError: null,
    perAnnuityTypeError: null,
    perContributionDeductibilityError: null,
    perDeductedContributionShareError: null,
    taxExitModeError: null,
  });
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
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'archivePortfolioAccountAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readFormScope(formData, 'accountId'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const parsedFormData = parseArchivePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return actionErrorState({
      message: 'Le compte ciblé est invalide',
    });
  }

  const result = await archivePortfolioAccount(
    findPrismaPortfolioAccountByIdForProfileForActions,
    archivePrismaPortfolioAccount,
    {
      profileId: currentProfile.profile.id,
      ...parsedFormData.data,
    },
  );

  if (!result.ok) {
    return actionErrorState({
      message: "Ce compte d'investissement est introuvable",
    });
  }

  await recomputePortfolioAnalyticsAfterAccountMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: parsedFormData.data.accountId,
    profile: currentProfile.profile,
  });

  return actionSuccessState({
    message: 'Compte archivé.',
  });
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
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'restorePortfolioAccountAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: readFormScope(formData, 'accountId'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const parsedFormData = parseRestorePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return actionErrorState({
      message: 'Le compte ciblé est invalide',
    });
  }

  const result = await restorePortfolioAccount(
    findPrismaArchivedPortfolioAccountByIdForProfile,
    restorePrismaPortfolioAccount,
    {
      profileId: currentProfile.profile.id,
      ...parsedFormData.data,
    },
  );

  if (result.ok) {
    await recomputePortfolioAnalyticsAfterAccountMutation(
      currentProfile.profile.id,
      parsedFormData.data.accountId,
    );
    await invalidatePortfolioCachesForAccount({
      accountId: parsedFormData.data.accountId,
      profile: currentProfile.profile,
    });
  }

  if (!result.ok) {
    return actionErrorState({
      message: "Ce compte d'investissement archivé est introuvable",
    });
  }

  return actionSuccessState({
    message: 'Compte restauré.',
  });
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
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deletePortfolioAccountAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: readFormScope(formData, 'accountId'),
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      message: rateLimit.message,
    });
  }

  const parsedFormData = parseDeletePortfolioAccountFormData(formData);

  if (!parsedFormData.ok) {
    return actionErrorState({
      message: 'Le compte ciblé est invalide',
    });
  }

  const result = await deletePortfolioAccount(
    findPrismaArchivedPortfolioAccountByIdForProfile,
    countPrismaPortfolioAccountDeletionBlockingData,
    deletePrismaPortfolioAccount,
    {
      profileId: currentProfile.profile.id,
      ...parsedFormData.data,
    },
  );

  if (!result.ok) {
    return getDeletePortfolioAccountServiceErrorState(result.code);
  }

  await recomputePortfolioAnalyticsAfterAccountMutation(
    currentProfile.profile.id,
    parsedFormData.data.accountId,
  );
  await invalidatePortfolioCachesForAccount({
    accountId: parsedFormData.data.accountId,
    profile: currentProfile.profile,
  });

  return actionSuccessState({
    message: 'Compte supprimé définitivement.',
  });
}

function readFormScope(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() || undefined;
}

async function recomputePortfolioAnalyticsAfterAccountMutation(
  profileId: string,
  accountId: string,
) {
  await recomputePortfolioAnalyticsForTouchedAccounts({
    accountIds: [accountId],
    profileId,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
  });
}

function getPortfolioAccountRateLimitErrorState(
  message: string,
): PortfolioAccountFormState {
  return actionErrorState({
    focusField: null,
    nameError: null,
    openedAtError: null,
    message,
  });
}

function getPortfolioAccountTaxAssumptionsRateLimitErrorState(
  message: string,
): PortfolioAccountTaxAssumptionsFormState {
  return actionErrorState({
    message,
    perAnnuityStartAgeError: null,
    perAnnuityTypeError: null,
    perContributionDeductibilityError: null,
    perDeductedContributionShareError: null,
    taxExitModeError: null,
  });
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
    return actionErrorState({
      focusField: null,
      nameError: null,
      openedAtError: null,
      message: `Le nom de l’établissement dépasse ${MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH} caractères`,
    });
  }

  if (code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind) {
    return actionErrorState({
      focusField: null,
      nameError: null,
      openedAtError: null,
      message: 'Le type de compte est invalide',
    });
  }

  if (code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidOpenedAt) {
    return actionErrorState({
      focusField: 'openedAt',
      nameError: null,
      openedAtError: PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE,
      message: PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.futureOpenedAt) {
    return actionErrorState({
      focusField: 'openedAt',
      nameError: null,
      openedAtError: PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE,
      message: PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong) {
    return actionErrorState({
      focusField: 'name',
      nameError: `Le nom du compte dépasse ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
      openedAtError: null,
      message: `Le nom du compte dépasse ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
    });
  }

  return actionErrorState({
    focusField: 'name',
    nameError: 'Le nom du compte est requis',
    openedAtError: null,
    message: 'Le nom du compte est requis',
  });
}

function getUpdatePortfolioAccountFormErrorState(
  code: (typeof UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS)[keyof typeof UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS],
): PortfolioAccountFormState {
  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.institutionTooLong) {
    return actionErrorState({
      focusField: null,
      nameError: null,
      openedAtError: null,
      message: `Le nom de l’établissement dépasse ${MAX_PORTFOLIO_ACCOUNT_INSTITUTION_LENGTH} caractères`,
    });
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidKind) {
    return actionErrorState({
      focusField: null,
      nameError: null,
      openedAtError: null,
      message: 'Le type de compte est invalide',
    });
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidOpenedAt) {
    return actionErrorState({
      focusField: 'openedAt',
      nameError: null,
      openedAtError: PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE,
      message: PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE,
    });
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.futureOpenedAt) {
    return actionErrorState({
      focusField: 'openedAt',
      nameError: null,
      openedAtError: PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE,
      message: PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE,
    });
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.nameTooLong) {
    return actionErrorState({
      focusField: 'name',
      nameError: `Le nom du compte dépasse ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
      openedAtError: null,
      message: `Le nom du compte dépasse ${MAX_PORTFOLIO_ACCOUNT_NAME_LENGTH} caractères`,
    });
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_FORM_ERRORS.invalidAccountId) {
    return actionErrorState({
      focusField: null,
      nameError: null,
      openedAtError: null,
      message: 'Le compte ciblé est invalide',
    });
  }

  return actionErrorState({
    focusField: 'name',
    nameError: 'Le nom du compte est requis',
    openedAtError: null,
    message: 'Le nom du compte est requis',
  });
}

function getPortfolioAccountTaxAssumptionsFormErrorState(
  code:
    | 'INVALID_ACCOUNT_ID'
    | 'INVALID_PER_ANNUITY_START_AGE'
    | 'INVALID_PER_ANNUITY_TYPE'
    | 'INVALID_PER_CONTRIBUTION_DEDUCTIBILITY'
    | 'INVALID_PER_DEDUCTED_CONTRIBUTION_SHARE'
    | 'INVALID_TAX_EXIT_MODE',
): PortfolioAccountTaxAssumptionsFormState {
  if (code === 'INVALID_TAX_EXIT_MODE') {
    return actionErrorState({
      message: 'Le mode de sortie sélectionné est invalide.',
      perAnnuityStartAgeError: null,
      perAnnuityTypeError: null,
      perContributionDeductibilityError: null,
      perDeductedContributionShareError: null,
      taxExitModeError: 'Sélectionnez une option valide.',
    });
  }

  if (code === 'INVALID_PER_CONTRIBUTION_DEDUCTIBILITY') {
    return actionErrorState({
      message: 'Le traitement des versements PER est invalide.',
      perAnnuityStartAgeError: null,
      perAnnuityTypeError: null,
      perContributionDeductibilityError: 'Sélectionnez une option valide.',
      perDeductedContributionShareError: null,
      taxExitModeError: null,
    });
  }

  if (code === 'INVALID_PER_ANNUITY_TYPE') {
    return actionErrorState({
      message: 'Le type de rente PER est invalide.',
      perAnnuityStartAgeError: null,
      perAnnuityTypeError: 'Sélectionnez une option valide.',
      perContributionDeductibilityError: null,
      perDeductedContributionShareError: null,
      taxExitModeError: null,
    });
  }

  if (code === 'INVALID_PER_ANNUITY_START_AGE') {
    return actionErrorState({
      message: 'L’âge au premier versement de la rente PER est invalide.',
      perAnnuityStartAgeError: 'Saisissez un âge valide.',
      perAnnuityTypeError: null,
      perContributionDeductibilityError: null,
      perDeductedContributionShareError: null,
      taxExitModeError: null,
    });
  }

  if (code === 'INVALID_PER_DEDUCTED_CONTRIBUTION_SHARE') {
    return actionErrorState({
      message: 'La part des versements PER déduits est invalide.',
      perAnnuityStartAgeError: null,
      perAnnuityTypeError: null,
      perContributionDeductibilityError: null,
      perDeductedContributionShareError:
        'Saisissez un pourcentage entre 0 et 100.',
      taxExitModeError: null,
    });
  }

  return actionErrorState({
    message: 'Le compte ciblé est invalide.',
    perAnnuityStartAgeError: null,
    perAnnuityTypeError: null,
    perContributionDeductibilityError: null,
    perDeductedContributionShareError: null,
    taxExitModeError: null,
  });
}

function getCreatePortfolioAccountServiceErrorState(
  code: (typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof CREATE_PORTFOLIO_ACCOUNT_ERRORS],
): PortfolioAccountFormState {
  if (code === CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidKind) {
    return actionErrorState({
      focusField: null,
      nameError: null,
      openedAtError: null,
      message: 'Le type de compte est invalide',
    });
  }

  if (code === CREATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt) {
    return actionErrorState({
      focusField: 'openedAt',
      nameError: null,
      openedAtError: PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE,
      message: PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE,
    });
  }

  if (code === CREATE_PORTFOLIO_ACCOUNT_ERRORS.futureOpenedAt) {
    return actionErrorState({
      focusField: 'openedAt',
      nameError: null,
      openedAtError: PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE,
      message: PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE,
    });
  }

  return actionErrorState({
    focusField: 'name',
    nameError: 'Le nom du compte est requis',
    openedAtError: null,
    message: 'Le nom du compte est requis',
  });
}

function getUpdatePortfolioAccountServiceErrorState(
  code: (typeof UPDATE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof UPDATE_PORTFOLIO_ACCOUNT_ERRORS],
): PortfolioAccountFormState {
  if (code === UPDATE_PORTFOLIO_ACCOUNT_ERRORS.accountNotFound) {
    return actionErrorState({
      focusField: null,
      nameError: null,
      openedAtError: null,
      message: "Ce compte d'investissement est introuvable",
    });
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_ERRORS.kindLocked) {
    return actionErrorState({
      focusField: null,
      nameError: null,
      openedAtError: null,
      message:
        'Le type du compte ne peut plus être modifié car des données y sont déjà enregistrées',
    });
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_ERRORS.invalidOpenedAt) {
    return actionErrorState({
      focusField: 'openedAt',
      nameError: null,
      openedAtError: PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE,
      message: PORTFOLIO_ACCOUNT_OPENED_AT_REQUIRED_MESSAGE,
    });
  }

  if (code === UPDATE_PORTFOLIO_ACCOUNT_ERRORS.futureOpenedAt) {
    return actionErrorState({
      focusField: 'openedAt',
      nameError: null,
      openedAtError: PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE,
      message: PORTFOLIO_ACCOUNT_OPENED_AT_FUTURE_MESSAGE,
    });
  }

  return actionErrorState({
    focusField: 'name',
    nameError: 'Le nom du compte est requis',
    openedAtError: null,
    message: 'Le nom du compte est requis',
  });
}

function getDeletePortfolioAccountServiceErrorState(
  code: (typeof DELETE_PORTFOLIO_ACCOUNT_ERRORS)[keyof typeof DELETE_PORTFOLIO_ACCOUNT_ERRORS],
): DeletePortfolioAccountState {
  if (code === DELETE_PORTFOLIO_ACCOUNT_ERRORS.confirmationMismatch) {
    return actionErrorState({
      message: 'Le nom du compte ne correspond pas.',
    });
  }

  if (code === DELETE_PORTFOLIO_ACCOUNT_ERRORS.linkedDataExists) {
    return actionErrorState({
      message: 'Ce compte contient déjà des données. Conservez-le archivé.',
    });
  }

  return actionErrorState({
    message: "Ce compte d'investissement archivé est introuvable",
  });
}
