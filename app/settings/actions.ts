'use server';

import { randomUUID } from 'node:crypto';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

import { signIn } from '@/auth';
import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import { deleteUserAccount } from '@/lib/auth/account-deletion-repository';
import {
  ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE,
  ACCOUNT_DELETION_REAUTH_WINDOW_MS,
  isAccountDeletionConfirmationValid,
} from '@/lib/auth/account-deletion-policy';
import { createAccountDeletionReauthChallenge } from '@/lib/auth/account-deletion-reauth-challenge';
import {
  DATA_EXPORT_REAUTH_CHALLENGE_COOKIE,
  DATA_EXPORT_REAUTH_TOKEN_PARAM,
  createDataExportReauthChallenge,
} from '@/lib/auth/data-export-reauth-challenge';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  consumeSensitiveAuthByUserId,
  findSensitiveAuthReadinessByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { invalidateDashboardCachesForProfile } from '@/lib/cache/portfolio-cache-invalidation';
import {
  updatePrismaProfileDisplayName,
  updatePrismaProfileTaxSettings,
} from '@/lib/auth/profile-repository';
import { recomputePortfolioAnalyticsForProfileTaxSettingsChange } from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import { listPrismaActivePortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';
import { getServerEnv } from '@/lib/config/server-env';
import { AUTH_PROVIDER_IDS } from '@/lib/constants/auth';
import { APP_ROUTES, getAccountRoute } from '@/lib/constants/routes';
import {
  normalizeSensitiveActionReturnValue,
  SENSITIVE_ACTION_QUERY_PARAM,
} from '@/lib/constants/sensitive-actions';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { parseProfileDisplayNameFormData } from '@/lib/validation/profile-display-name';
import { parseProfileTaxSettingsFormData } from '@/lib/validation/profile-tax-settings';

export type ProfileTaxSettingsFormState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
  taxCapitalLossCarryforwardAmountError: string | null;
  taxCapitalLossCarryforwardTaxYearError: string | null;
  taxHouseholdStatusError: string | null;
  taxMarginalIncomeRateError: string | null;
};

export type ProfileDisplayNameFormState = {
  displayNameError: string | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

export type DeleteAccountFormState = {
  confirmationError: string | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

const ACCOUNT_DELETION_REAUTH_TOKEN_PARAM = 'token';

/**
 * Updates the current profile display name from the settings page.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns Next form state with a user-facing outcome.
 */
export async function updateProfileDisplayNameAction(
  _previousState: ProfileDisplayNameFormState,
  formData: FormData,
): Promise<ProfileDisplayNameFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updateProfileDisplayNameAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      displayNameError: null,
      message: rateLimit.message,
    });
  }

  const parsedFormData = parseProfileDisplayNameFormData(formData);

  if (!parsedFormData.ok) {
    return actionErrorState({
      displayNameError:
        'Saisissez un nom de 80 caractères maximum, ou laissez vide.',
      message: 'Le nom d’affichage est invalide.',
    });
  }

  await updatePrismaProfileDisplayName({
    displayName: parsedFormData.data.displayName,
    profileId: currentProfile.profile.id,
  });
  revalidatePath(APP_ROUTES.settings);

  return actionSuccessState({
    displayNameError: null,
    message: parsedFormData.data.displayName
      ? 'Nom dans Patriviz mis à jour.'
      : 'Nom dans Patriviz personnalisé supprimé.',
  });
}

/**
 * Updates the current profile's tax settings from the settings page.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns Next form state with a user-facing outcome.
 */
export async function updateProfileTaxSettingsAction(
  _previousState: ProfileTaxSettingsFormState,
  formData: FormData,
): Promise<ProfileTaxSettingsFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updateProfileTaxSettingsAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
  });

  if (!rateLimit.ok) {
    return getProfileTaxSettingsRateLimitErrorState(rateLimit.message);
  }

  const parsedFormData = parseProfileTaxSettingsFormData(formData);

  if (!parsedFormData.ok) {
    if (parsedFormData.code === 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD') {
      return actionErrorState({
        message: 'La moins-value reportable renseignée est invalide.',
        taxCapitalLossCarryforwardAmountError:
          'Saisissez un montant positif avec deux décimales au maximum.',
        taxCapitalLossCarryforwardTaxYearError: null,
        taxHouseholdStatusError: null,
        taxMarginalIncomeRateError: null,
      });
    }

    if (
      parsedFormData.code === 'INVALID_TAX_CAPITAL_LOSS_CARRYFORWARD_TAX_YEAR'
    ) {
      return actionErrorState({
        message: 'L’année de moins-value reportable est invalide.',
        taxCapitalLossCarryforwardAmountError: null,
        taxCapitalLossCarryforwardTaxYearError:
          'Renseignez une année valide pour appliquer cette moins-value.',
        taxHouseholdStatusError: null,
        taxMarginalIncomeRateError: null,
      });
    }

    if (parsedFormData.code === 'INVALID_TAX_MARGINAL_INCOME_RATE') {
      return actionErrorState({
        message: 'Le taux marginal d’imposition sélectionné est invalide.',
        taxCapitalLossCarryforwardAmountError: null,
        taxCapitalLossCarryforwardTaxYearError: null,
        taxHouseholdStatusError: null,
        taxMarginalIncomeRateError: 'Sélectionnez une option valide.',
      });
    }

    return actionErrorState({
      message: 'Le foyer fiscal sélectionné est invalide.',
      taxCapitalLossCarryforwardAmountError: null,
      taxCapitalLossCarryforwardTaxYearError: null,
      taxHouseholdStatusError: 'Sélectionnez une option valide.',
      taxMarginalIncomeRateError: null,
    });
  }

  await updatePrismaProfileTaxSettings({
    profileId: currentProfile.profile.id,
    taxCapitalLossCarryforwardAmount:
      parsedFormData.data.taxCapitalLossCarryforwardAmount,
    taxCapitalLossCarryforwards:
      parsedFormData.data.taxCapitalLossCarryforwards,
    taxCapitalLossCarryforwardTaxYear:
      parsedFormData.data.taxCapitalLossCarryforwardTaxYear,
    taxHouseholdStatus: parsedFormData.data.taxHouseholdStatus,
    taxMarginalIncomeRate: parsedFormData.data.taxMarginalIncomeRate,
  });

  await recomputePortfolioAnalyticsForProfileTaxSettingsChange({
    profileId: currentProfile.profile.id,
  });
  const activeAccounts = await listPrismaActivePortfolioAccountsByProfileId(
    currentProfile.profile.id,
  );

  await invalidateDashboardCachesForProfile(currentProfile.profile);
  revalidatePath(APP_ROUTES.settings);
  revalidatePath(APP_ROUTES.dashboard);
  revalidatePath(APP_ROUTES.accounts);

  for (const account of activeAccounts) {
    revalidatePath(getAccountRoute(account.id));
  }

  return actionSuccessState({
    message: 'Paramètres fiscaux mis à jour.',
    taxCapitalLossCarryforwardAmountError: null,
    taxCapitalLossCarryforwardTaxYearError: null,
    taxHouseholdStatusError: null,
    taxMarginalIncomeRateError: null,
  });
}

/**
 * Starts a fresh Google authentication flow before sensitive account deletion.
 *
 * @returns Never resolves in normal operation because Auth.js redirects.
 */
export async function requestAccountDeletionReauthAction(formData: FormData) {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'requestAccountDeletionReauthAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
  });

  if (!rateLimit.ok) {
    return;
  }

  const token = randomUUID();
  const sensitiveActionReturnValue = normalizeSensitiveActionReturnValue(
    formData.get(SENSITIVE_ACTION_QUERY_PARAM),
  );
  const challenge = createAccountDeletionReauthChallenge({
    secret: getServerEnv().AUTH_SECRET,
    token,
    userId: currentProfile.userId,
  });
  const cookieStore = await cookies();
  const callbackUrl = new URL(
    APP_ROUTES.accountDeletionReauthCallback,
    'http://localhost',
  );

  callbackUrl.searchParams.set(ACCOUNT_DELETION_REAUTH_TOKEN_PARAM, token);

  if (sensitiveActionReturnValue) {
    callbackUrl.searchParams.set(
      SENSITIVE_ACTION_QUERY_PARAM,
      sensitiveActionReturnValue,
    );
  }

  cookieStore.set(ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE, challenge, {
    httpOnly: true,
    maxAge: Math.floor(ACCOUNT_DELETION_REAUTH_WINDOW_MS / 1000),
    path: APP_ROUTES.settings,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  await signIn(
    AUTH_PROVIDER_IDS.google,
    { redirectTo: `${callbackUrl.pathname}${callbackUrl.search}` },
    {
      login_hint: currentProfile.email,
      prompt: 'login',
    },
  );
}

/**
 * Starts a fresh Google authentication flow before exporting personal data.
 *
 * @returns Never resolves in normal operation because Auth.js redirects.
 */
export async function requestDataExportReauthAction(formData: FormData) {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'requestDataExportReauthAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
  });

  if (!rateLimit.ok) {
    return;
  }

  const token = randomUUID();
  const sensitiveActionReturnValue = normalizeSensitiveActionReturnValue(
    formData.get(SENSITIVE_ACTION_QUERY_PARAM),
  );
  const challenge = createDataExportReauthChallenge({
    secret: getServerEnv().AUTH_SECRET,
    token,
    userId: currentProfile.userId,
  });
  const cookieStore = await cookies();
  const callbackUrl = new URL(
    APP_ROUTES.settingsDataExportReauthCallback,
    'http://localhost',
  );

  callbackUrl.searchParams.set(DATA_EXPORT_REAUTH_TOKEN_PARAM, token);

  if (sensitiveActionReturnValue) {
    callbackUrl.searchParams.set(
      SENSITIVE_ACTION_QUERY_PARAM,
      sensitiveActionReturnValue,
    );
  }

  cookieStore.set(DATA_EXPORT_REAUTH_CHALLENGE_COOKIE, challenge, {
    httpOnly: true,
    maxAge: Math.floor(ACCOUNT_DELETION_REAUTH_WINDOW_MS / 1000),
    path: APP_ROUTES.settings,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  await signIn(
    AUTH_PROVIDER_IDS.google,
    { redirectTo: `${callbackUrl.pathname}${callbackUrl.search}` },
    {
      login_hint: currentProfile.email,
      prompt: 'login',
    },
  );
}

/**
 * Permanently removes the current user's financial data and anonymizes the
 * retained account shell after typed confirmation and recent reauthentication.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns Error form state when deletion cannot proceed.
 */
export async function deleteCurrentAccountAction(
  _previousState: DeleteAccountFormState,
  formData: FormData,
): Promise<DeleteAccountFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deleteCurrentAccountAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      confirmationError: null,
      message: rateLimit.message,
    });
  }

  const confirmation = formData.get('confirmation');

  if (
    typeof confirmation !== 'string' ||
    !isAccountDeletionConfirmationValid(confirmation)
  ) {
    return actionErrorState({
      confirmationError: 'Saisissez SUPPRIMER pour confirmer.',
      message: 'Confirmation invalide.',
    });
  }

  const readiness = await findSensitiveAuthReadinessByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
    userId: currentProfile.userId,
  });

  if (!readiness) {
    return actionErrorState({
      confirmationError: null,
      message:
        'Confirmez d’abord votre identité avec Google avant de supprimer le compte.',
    });
  }

  const sensitiveAuthConsumed = await consumeSensitiveAuthByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
    userId: currentProfile.userId,
  });

  if (!sensitiveAuthConsumed) {
    return actionErrorState({
      confirmationError: null,
      message:
        'La vérification Google a expiré. Confirmez de nouveau votre identité.',
    });
  }

  const deletionResult = await deleteUserAccount({
    email: currentProfile.email,
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });

  if (!deletionResult.ok) {
    return actionErrorState({
      confirmationError: null,
      message:
        deletionResult.code === 'subscription-cancel-failed'
          ? 'L’abonnement Stripe n’a pas pu être annulé. Réessayez avant de supprimer le compte.'
          : 'Le compte n’existe plus ou a déjà été supprimé.',
    });
  }

  redirect(APP_ROUTES.home);
}

function getProfileTaxSettingsRateLimitErrorState(
  message: string,
): ProfileTaxSettingsFormState {
  return actionErrorState({
    message,
    taxCapitalLossCarryforwardAmountError: null,
    taxCapitalLossCarryforwardTaxYearError: null,
    taxHouseholdStatusError: null,
    taxMarginalIncomeRateError: null,
  });
}
