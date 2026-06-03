'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';

import { signIn } from '@/auth';
import { ACCOUNT_DELETION_REAUTH_WINDOW_MS } from '@/lib/auth/account-deletion-policy';
import {
  ADMIN_SENSITIVE_REAUTH_CHALLENGE_COOKIE,
  ADMIN_SENSITIVE_REAUTH_TOKEN_PARAM,
  createAdminSensitiveReauthChallenge,
} from '@/lib/auth/admin-sensitive-reauth-challenge';
import {
  DELETE_ADMIN_ACCOUNT_ERRORS,
  FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS,
  UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS,
  UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS,
  deleteAdminAccount,
  forceSignOutAdminAccount,
  updateAdminAccountStatus,
  updateAdminAccountRole,
} from '@/lib/auth/accounts-admin-repository';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  GRANT_FREE_SUBSCRIPTION_ERRORS,
  grantPermanentFreeSubscriptionToUser,
} from '@/lib/billing/admin-free-subscription';
import {
  consumeSensitiveAuthByUserId,
  findSensitiveAuthReadinessByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { getServerEnv } from '@/lib/config/server-env';
import {
  AUTH_PROVIDER_IDS,
  USER_ROLES,
  USER_STATUSES,
} from '@/lib/constants/auth';
import { APP_ROUTES, getAdminAccountRoute } from '@/lib/constants/routes';
import {
  normalizeSensitiveActionReturnValue,
  SENSITIVE_ACTION_QUERY_PARAM,
  SENSITIVE_ACTION_RETURN_TO_PARAM,
} from '@/lib/constants/sensitive-actions';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import {
  parseDeleteAdminUserFormData,
  parseForceSignOutAdminUserFormData,
  parseUpdateAdminUserRoleFormData,
  parseUpdateAdminUserStatusFormData,
} from '@/lib/validation/admin-user-role';
import { parseGrantFreeSubscriptionFormData } from '@/lib/validation/admin-billing';

export type UpdateAdminUserRoleState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

export type UpdateAdminUserStatusState = UpdateAdminUserRoleState;
export type ForceSignOutAdminUserState = UpdateAdminUserRoleState;
export type DeleteAdminUserState = UpdateAdminUserRoleState;
export type GrantFreeSubscriptionState = UpdateAdminUserRoleState;

/**
 * Starts a fresh Google authentication flow before sensitive admin actions.
 *
 * @returns Never resolves in normal operation because Auth.js redirects.
 */
export async function requestAdminUserManagementReauthAction(
  formData: FormData,
) {
  await requireAuthenticatedAdminAppUser();
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'requestAdminUserManagementReauthAction',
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
  const sensitiveActionReturnPath = normalizeAdminSensitiveActionReturnPath(
    formData.get(SENSITIVE_ACTION_RETURN_TO_PARAM),
  );
  const challenge = createAdminSensitiveReauthChallenge({
    secret: getServerEnv().AUTH_SECRET,
    token,
    userId: currentProfile.userId,
  });
  const cookieStore = await cookies();
  const callbackUrl = new URL(
    APP_ROUTES.adminSensitiveAuthCallback,
    'http://localhost',
  );

  callbackUrl.searchParams.set(ADMIN_SENSITIVE_REAUTH_TOKEN_PARAM, token);

  if (sensitiveActionReturnValue) {
    callbackUrl.searchParams.set(
      SENSITIVE_ACTION_QUERY_PARAM,
      sensitiveActionReturnValue,
    );
  }

  if (sensitiveActionReturnPath) {
    callbackUrl.searchParams.set(
      SENSITIVE_ACTION_RETURN_TO_PARAM,
      sensitiveActionReturnPath,
    );
  }

  cookieStore.set(ADMIN_SENSITIVE_REAUTH_CHALLENGE_COOKIE, challenge, {
    httpOnly: true,
    maxAge: Math.floor(ACCOUNT_DELETION_REAUTH_WINDOW_MS / 1000),
    path: APP_ROUTES.admin,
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

function normalizeAdminSensitiveActionReturnPath(
  value: FormDataEntryValue | null,
) {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmedValue = value.trim();

  if (
    !trimmedValue ||
    !trimmedValue.startsWith(`${APP_ROUTES.adminAccounts}/`) ||
    trimmedValue.startsWith('//') ||
    trimmedValue.includes('://')
  ) {
    return null;
  }

  return trimmedValue;
}

/**
 * Updates a user's role from the admin account-management page.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns User-facing outcome for the row action.
 */
export async function updateAdminUserRoleAction(
  _previousState: UpdateAdminUserRoleState,
  formData: FormData,
): Promise<UpdateAdminUserRoleState> {
  const user = await requireAuthenticatedAdminAppUser();
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updateAdminUserRoleAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: formData.get('userId')?.toString().trim() || undefined,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  const parsedFormData = parseUpdateAdminUserRoleFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'La demande de changement de rôle est invalide.',
      status: 'error',
    };
  }

  const sensitiveAuthResult = await consumeRecentAdminSensitiveAuth(
    currentProfile.userId,
  );

  if (!sensitiveAuthResult.ok) {
    return sensitiveAuthResult.state;
  }

  const result = await updateAdminAccountRole({
    confirmation: parsedFormData.data.confirmation,
    currentUserRole: user.role,
    currentUserId: currentProfile.userId,
    ownerEmail: getServerEnv().ADMIN_EMAIL ?? null,
    role: parsedFormData.data.role,
    userId: parsedFormData.data.userId,
  });

  if (!result.ok) {
    return {
      message: getUpdateAdminUserRoleErrorMessage(result.code),
      status: 'error',
    };
  }

  revalidatePath(APP_ROUTES.adminAccounts);

  return {
    message: 'Rôle utilisateur mis à jour.',
    status: 'success',
  };
}

/**
 * Updates a user's ban status from the admin account-management page.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns User-facing outcome for the row action.
 */
export async function updateAdminUserStatusAction(
  _previousState: UpdateAdminUserStatusState,
  formData: FormData,
): Promise<UpdateAdminUserStatusState> {
  await requireAuthenticatedAdminAppUser();
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'updateAdminUserStatusAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: formData.get('userId')?.toString().trim() || undefined,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  const parsedFormData = parseUpdateAdminUserStatusFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'La demande de changement de statut est invalide.',
      status: 'error',
    };
  }

  const sensitiveAuthResult = await checkRecentAdminSensitiveAuth(
    currentProfile.userId,
  );

  if (!sensitiveAuthResult.ok) {
    return sensitiveAuthResult.state;
  }

  const result = await updateAdminAccountStatus({
    banReason: parsedFormData.data.banReason,
    confirmation: parsedFormData.data.confirmation,
    currentUserId: currentProfile.userId,
    internalNote: parsedFormData.data.internalNote,
    refundPolicy: parsedFormData.data.refundPolicy,
    status: parsedFormData.data.status,
    userId: parsedFormData.data.userId,
  });

  if (!result.ok) {
    return {
      message: getUpdateAdminUserStatusErrorMessage(result.code),
      status: 'error',
    };
  }

  await consumeSensitiveAuthByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId: currentProfile.userId,
  });

  revalidatePath(APP_ROUTES.adminAccounts);

  return {
    message:
      parsedFormData.data.status === USER_STATUSES.banned
        ? 'Utilisateur banni.'
        : 'Utilisateur réactivé.',
    status: 'success',
  };
}

/**
 * Forces a user's active sessions to be deleted from the admin page.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns User-facing outcome for the row action.
 */
export async function forceSignOutAdminUserAction(
  _previousState: ForceSignOutAdminUserState,
  formData: FormData,
): Promise<ForceSignOutAdminUserState> {
  const user = await requireAuthenticatedAdminAppUser();
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'forceSignOutAdminUserAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: formData.get('userId')?.toString().trim() || undefined,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  const parsedFormData = parseForceSignOutAdminUserFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'La demande de déconnexion est invalide.',
      status: 'error',
    };
  }

  const sensitiveAuthResult = await consumeRecentAdminSensitiveAuth(
    currentProfile.userId,
  );

  if (!sensitiveAuthResult.ok) {
    return sensitiveAuthResult.state;
  }

  const result = await forceSignOutAdminAccount({
    confirmation: parsedFormData.data.confirmation,
    currentUserId: currentProfile.userId,
    currentUserRole: user.role,
    userId: parsedFormData.data.userId,
  });

  if (!result.ok) {
    return {
      message: getForceSignOutAdminUserErrorMessage(result.code),
      status: 'error',
    };
  }

  revalidatePath(APP_ROUTES.adminAccounts);

  return {
    message: 'Sessions utilisateur fermées.',
    status: 'success',
  };
}

/**
 * Grants a permanent free paid subscription to one user from the admin detail page.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns User-facing outcome for the billing grant action.
 */
export async function grantFreeSubscriptionAction(
  _previousState: GrantFreeSubscriptionState,
  formData: FormData,
): Promise<GrantFreeSubscriptionState> {
  const user = await requireAuthenticatedAdminAppUser();
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'grantFreeSubscriptionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: formData.get('userId')?.toString().trim() || undefined,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  if (user.role !== USER_ROLES.owner) {
    return {
      message: 'Seul le propriétaire peut offrir un abonnement.',
      status: 'error',
    };
  }

  const parsedFormData = parseGrantFreeSubscriptionFormData(formData);

  if (!parsedFormData.success) {
    return {
      message: 'La demande d’abonnement offert est invalide.',
      status: 'error',
    };
  }

  const sensitiveAuthResult = await consumeRecentAdminSensitiveAuth(
    currentProfile.userId,
  );

  if (!sensitiveAuthResult.ok) {
    return sensitiveAuthResult.state;
  }

  const result = await grantPermanentFreeSubscriptionToUser({
    adminUserId: currentProfile.userId,
    plan: parsedFormData.data.plan,
    userId: parsedFormData.data.userId,
  });

  if (!result.ok) {
    return {
      message: getGrantFreeSubscriptionErrorMessage(result.code),
      status: 'error',
    };
  }

  revalidatePath(APP_ROUTES.adminAccounts);
  revalidatePath(getAdminAccountRoute(parsedFormData.data.userId));

  return {
    message: 'Abonnement offert activé.',
    status: 'success',
  };
}

/**
 * Permanently deletes a regular user account from the admin user-detail page.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns Error form state when deletion cannot proceed.
 */
export async function deleteAdminUserAction(
  _previousState: DeleteAdminUserState,
  formData: FormData,
): Promise<DeleteAdminUserState> {
  const user = await requireAuthenticatedAdminAppUser();
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deleteAdminUserAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: formData.get('userId')?.toString().trim() || undefined,
  });

  if (!rateLimit.ok) {
    return {
      message: rateLimit.message,
      status: 'error',
    };
  }

  const parsedFormData = parseDeleteAdminUserFormData(formData);

  if (!parsedFormData.ok) {
    return {
      message: 'La demande de suppression est invalide.',
      status: 'error',
    };
  }

  const sensitiveAuthResult = await consumeRecentAdminSensitiveAuth(
    currentProfile.userId,
  );

  if (!sensitiveAuthResult.ok) {
    return sensitiveAuthResult.state;
  }

  const result = await deleteAdminAccount({
    confirmation: parsedFormData.data.confirmation,
    currentUserId: currentProfile.userId,
    currentUserRole: user.role,
    ownerEmail: getServerEnv().ADMIN_EMAIL ?? null,
    userId: parsedFormData.data.userId,
  });

  if (!result.ok) {
    return {
      message: getDeleteAdminUserErrorMessage(result.code),
      status: 'error',
    };
  }

  revalidatePath(APP_ROUTES.adminAccounts);
  redirect(APP_ROUTES.adminAccounts);
}

async function consumeRecentAdminSensitiveAuth(userId: string): Promise<
  | { ok: true }
  | {
      ok: false;
      state: UpdateAdminUserRoleState;
    }
> {
  const readiness = await checkRecentAdminSensitiveAuth(userId);

  if (!readiness.ok) {
    return readiness;
  }

  const sensitiveAuthConsumed = await consumeSensitiveAuthByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId,
  });

  if (!sensitiveAuthConsumed) {
    return {
      ok: false,
      state: {
        message:
          'La vérification Google a expiré. Confirmez de nouveau votre identité.',
        status: 'error',
      },
    };
  }

  return { ok: true };
}

async function checkRecentAdminSensitiveAuth(userId: string): Promise<
  | { ok: true }
  | {
      ok: false;
      state: UpdateAdminUserRoleState;
    }
> {
  const readiness = await findSensitiveAuthReadinessByUserId({
    purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
    userId,
  });

  if (!readiness) {
    return {
      ok: false,
      state: {
        message:
          'Confirmez d’abord votre identité avec Google avant cette action.',
        status: 'error',
      },
    };
  }

  return { ok: true };
}

function getUpdateAdminUserRoleErrorMessage(
  code:
    | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.confirmationMismatch
    | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.forbidden
    | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.lastAdmin
    | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.notFound
    | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.ownerDemotion
    | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.selfDemotion,
) {
  if (code === UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.confirmationMismatch) {
    return 'La confirmation ne correspond pas au compte ciblé.';
  }

  if (code === UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.forbidden) {
    return 'Seul le propriétaire peut modifier les rôles administrateurs.';
  }

  if (code === UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.selfDemotion) {
    return 'Vous ne pouvez pas retirer votre propre accès administrateur.';
  }

  if (code === UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.ownerDemotion) {
    return 'Le compte propriétaire ne peut pas perdre son accès administrateur.';
  }

  if (code === UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.lastAdmin) {
    return 'Il doit toujours rester au moins un administrateur.';
  }

  return 'Utilisateur introuvable ou déjà supprimé.';
}

function getUpdateAdminUserStatusErrorMessage(
  code:
    | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.confirmationMismatch
    | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.notFound
    | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.protectedUser
    | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.selfBan
    | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.subscriptionCancelFailed,
) {
  if (code === UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.confirmationMismatch) {
    return 'La confirmation ne correspond pas au compte ciblé.';
  }

  if (code === UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.selfBan) {
    return 'Vous ne pouvez pas bannir votre propre compte.';
  }

  if (code === UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.protectedUser) {
    return 'Ce compte administrateur doit être rétrogradé avant de pouvoir être banni.';
  }

  if (code === UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.subscriptionCancelFailed) {
    return 'L’abonnement Stripe n’a pas pu être annulé. Réessayez avant de bannir ce compte.';
  }

  return 'Utilisateur introuvable ou déjà supprimé.';
}

function getDeleteAdminUserErrorMessage(
  code:
    | typeof DELETE_ADMIN_ACCOUNT_ERRORS.confirmationMismatch
    | typeof DELETE_ADMIN_ACCOUNT_ERRORS.forbidden
    | typeof DELETE_ADMIN_ACCOUNT_ERRORS.notFound
    | typeof DELETE_ADMIN_ACCOUNT_ERRORS.protectedUser
    | typeof DELETE_ADMIN_ACCOUNT_ERRORS.selfDeletion
    | typeof DELETE_ADMIN_ACCOUNT_ERRORS.subscriptionCancelFailed,
) {
  if (code === DELETE_ADMIN_ACCOUNT_ERRORS.confirmationMismatch) {
    return 'Saisissez SUPPRIMER pour confirmer la suppression.';
  }

  if (code === DELETE_ADMIN_ACCOUNT_ERRORS.selfDeletion) {
    return 'Vous ne pouvez pas supprimer votre propre compte depuis l’administration.';
  }

  if (code === DELETE_ADMIN_ACCOUNT_ERRORS.forbidden) {
    return 'Seul le propriétaire peut supprimer un compte utilisateur.';
  }

  if (code === DELETE_ADMIN_ACCOUNT_ERRORS.protectedUser) {
    return 'Ce compte administrateur doit être rétrogradé avant de pouvoir être supprimé.';
  }

  if (code === DELETE_ADMIN_ACCOUNT_ERRORS.subscriptionCancelFailed) {
    return 'L’abonnement Stripe n’a pas pu être annulé. Réessayez avant de supprimer ce compte.';
  }

  return 'Utilisateur introuvable ou déjà supprimé.';
}

function getGrantFreeSubscriptionErrorMessage(
  code:
    | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.alreadyPaid
    | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.configurationMissing
    | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.notFound
    | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.stripeFailure
    | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.syncFailure,
) {
  if (code === GRANT_FREE_SUBSCRIPTION_ERRORS.alreadyPaid) {
    return 'Ce profil dispose déjà d’un abonnement payant actif.';
  }

  if (code === GRANT_FREE_SUBSCRIPTION_ERRORS.configurationMissing) {
    return 'La configuration Stripe pour les abonnements offerts est incomplète.';
  }

  if (code === GRANT_FREE_SUBSCRIPTION_ERRORS.stripeFailure) {
    return 'Stripe n’a pas pu créer l’abonnement offert.';
  }

  if (code === GRANT_FREE_SUBSCRIPTION_ERRORS.syncFailure) {
    return 'L’abonnement Stripe a été créé, mais la synchronisation locale a échoué.';
  }

  return 'Utilisateur introuvable ou déjà supprimé.';
}

function getForceSignOutAdminUserErrorMessage(
  code:
    | typeof FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.confirmationMismatch
    | typeof FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.forbidden
    | typeof FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.notFound
    | typeof FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.selfSignOut,
) {
  if (code === FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.confirmationMismatch) {
    return 'La confirmation ne correspond pas au compte ciblé.';
  }

  if (code === FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.selfSignOut) {
    return 'Vous ne pouvez pas forcer la déconnexion de votre propre compte.';
  }

  if (code === FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.forbidden) {
    return 'Seul le propriétaire peut déconnecter un administrateur.';
  }

  return 'Utilisateur introuvable ou déjà supprimé.';
}
