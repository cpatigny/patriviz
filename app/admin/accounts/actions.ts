'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { randomUUID } from 'node:crypto';

import { signIn } from '@/auth';
import {
  ACCOUNT_DELETION_REAUTH_WINDOW_MS,
  isSensitiveAuthRecent,
} from '@/lib/auth/account-deletion-policy';
import {
  consumeSensitiveAuthByUserId,
  findAccountDeletionReadinessByUserId,
} from '@/lib/auth/account-deletion-repository';
import {
  ADMIN_SENSITIVE_REAUTH_CHALLENGE_COOKIE,
  ADMIN_SENSITIVE_REAUTH_TOKEN_PARAM,
  createAdminSensitiveReauthChallenge,
} from '@/lib/auth/admin-sensitive-reauth-challenge';
import {
  FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS,
  UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS,
  UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS,
  forceSignOutAdminAccount,
  updateAdminAccountStatus,
  updateAdminAccountRole,
} from '@/lib/auth/accounts-admin-repository';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { getServerEnv } from '@/lib/config/server-env';
import { AUTH_PROVIDER_IDS, USER_STATUSES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  normalizeSensitiveActionReturnValue,
  SENSITIVE_ACTION_QUERY_PARAM,
} from '@/lib/constants/sensitive-actions';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import {
  parseForceSignOutAdminUserFormData,
  parseUpdateAdminUserRoleFormData,
  parseUpdateAdminUserStatusFormData,
} from '@/lib/validation/admin-user-role';

export type UpdateAdminUserRoleState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

export type UpdateAdminUserStatusState = UpdateAdminUserRoleState;
export type ForceSignOutAdminUserState = UpdateAdminUserRoleState;

/**
 * Starts a fresh Google authentication flow before sensitive admin actions.
 *
 * @returns Never resolves in normal operation because Auth.js redirects.
 */
export async function requestAdminUserManagementReauthAction(
  formData: FormData,
) {
  await requireAuthenticatedAdminAppUser();
  const currentProfile = await requireCurrentProfile();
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
  const currentProfile = await requireCurrentProfile();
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
  const currentProfile = await requireCurrentProfile();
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

  const sensitiveAuthResult = await consumeRecentAdminSensitiveAuth(
    currentProfile.userId,
  );

  if (!sensitiveAuthResult.ok) {
    return sensitiveAuthResult.state;
  }

  const result = await updateAdminAccountStatus({
    confirmation: parsedFormData.data.confirmation,
    currentUserId: currentProfile.userId,
    status: parsedFormData.data.status,
    userId: parsedFormData.data.userId,
  });

  if (!result.ok) {
    return {
      message: getUpdateAdminUserStatusErrorMessage(result.code),
      status: 'error',
    };
  }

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
  const currentProfile = await requireCurrentProfile();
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

async function consumeRecentAdminSensitiveAuth(userId: string): Promise<
  | { ok: true }
  | {
      ok: false;
      state: UpdateAdminUserRoleState;
    }
> {
  const readiness = await findAccountDeletionReadinessByUserId(userId);

  if (!readiness || !isSensitiveAuthRecent(readiness.lastSensitiveAuthAt)) {
    return {
      ok: false,
      state: {
        message:
          'Confirmez d’abord votre identité avec Google avant cette action.',
        status: 'error',
      },
    };
  }

  const consumedCount = await consumeSensitiveAuthByUserId(userId);

  if (consumedCount < 1) {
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
    | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.selfBan,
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
