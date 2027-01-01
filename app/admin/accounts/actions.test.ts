import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import {
  ADMIN_BILLING_OPERATION_REASONS,
  ADMIN_BILLING_OPERATION_REFUND_POLICIES,
} from '@/lib/constants/admin-billing';
import { USER_ROLES, USER_STATUSES } from '@/lib/constants/auth';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const requireCurrentProfileMock = jest.fn<() => Promise<{ userId: string }>>();
const updateAdminAccountRoleMock =
  jest.fn<
    (input: unknown) => Promise<{ ok: true } | { code: string; ok: false }>
  >();
const updateAdminAccountStatusMock =
  jest.fn<
    (input: unknown) => Promise<{ ok: true } | { code: string; ok: false }>
  >();
const forceSignOutAdminAccountMock =
  jest.fn<
    (input: unknown) => Promise<{ ok: true } | { code: string; ok: false }>
  >();
const deleteAdminAccountMock =
  jest.fn<
    (input: unknown) => Promise<{ ok: true } | { code: string; ok: false }>
  >();
const grantPermanentFreeSubscriptionToUserMock =
  jest.fn<
    (input: unknown) => Promise<{ ok: true } | { code: string; ok: false }>
  >();
const grantTemporaryTrialToUserMock =
  jest.fn<
    (input: unknown) => Promise<{ ok: true } | { code: string; ok: false }>
  >();
const recoverPaidAccountAccessMock =
  jest.fn<
    (input: unknown) => Promise<{ ok: true } | { code: string; ok: false }>
  >();
const findSensitiveAuthReadinessByUserIdMock =
  jest.fn<
    (input: {
      purpose: string;
      userId: string;
    }) => Promise<{ expiresAt: Date; verifiedAt: Date } | null>
  >();
const consumeSensitiveAuthByUserIdMock =
  jest.fn<(input: { purpose: string; userId: string }) => Promise<boolean>>();
const revalidatePathMock = jest.fn<(path: string) => void>();
const redirectMock = jest.fn((path: string): never => {
  throw new Error(`NEXT_REDIRECT:${path}`);
});
const cookieSetMock = jest.fn();
const cookiesMock = jest.fn(async () => ({
  set: cookieSetMock,
}));
const signInMock =
  jest.fn<
    (
      provider: string,
      options: Record<string, unknown>,
      authorizationParams: Record<string, string>,
    ) => Promise<never>
  >();
const getServerEnvMock = jest.fn(() => ({
  ADMIN_EMAIL: 'owner@example.com',
  AUTH_SECRET: 'test-secret',
}));

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

jest.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

jest.mock('next/headers', () => ({
  cookies: cookiesMock,
}));

jest.mock('@/auth', () => ({
  signIn: signInMock,
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/accounts-admin-repository', () => ({
  DELETE_ADMIN_ACCOUNT_ERRORS: {
    confirmationMismatch: 'CONFIRMATION_MISMATCH',
    forbidden: 'FORBIDDEN',
    notFound: 'NOT_FOUND',
    protectedUser: 'PROTECTED_USER',
    selfDeletion: 'SELF_DELETION',
  },
  FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS: {
    confirmationMismatch: 'CONFIRMATION_MISMATCH',
    forbidden: 'FORBIDDEN',
    notFound: 'NOT_FOUND',
    selfSignOut: 'SELF_SIGN_OUT',
  },
  UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS: {
    confirmationMismatch: 'CONFIRMATION_MISMATCH',
    forbidden: 'FORBIDDEN',
    lastAdmin: 'LAST_ADMIN',
    notFound: 'NOT_FOUND',
    ownerDemotion: 'OWNER_DEMOTION',
    selfDemotion: 'SELF_DEMOTION',
  },
  UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS: {
    confirmationMismatch: 'CONFIRMATION_MISMATCH',
    notFound: 'NOT_FOUND',
    protectedUser: 'PROTECTED_USER',
    selfBan: 'SELF_BAN',
    subscriptionCancelFailed: 'SUBSCRIPTION_CANCEL_FAILED',
  },
  deleteAdminAccount: deleteAdminAccountMock,
  forceSignOutAdminAccount: forceSignOutAdminAccountMock,
  updateAdminAccountRole: updateAdminAccountRoleMock,
  updateAdminAccountStatus: updateAdminAccountStatusMock,
}));

jest.mock('@/lib/billing/admin-free-subscription', () => ({
  GRANT_FREE_SUBSCRIPTION_ERRORS: {
    alreadyPaid: 'ALREADY_PAID',
    configurationMissing: 'CONFIGURATION_MISSING',
    notFound: 'NOT_FOUND',
    stripeFailure: 'STRIPE_FAILURE',
    syncFailure: 'SYNC_FAILURE',
  },
  grantPermanentFreeSubscriptionToUser:
    grantPermanentFreeSubscriptionToUserMock,
}));

jest.mock('@/lib/billing/admin-temporary-trial', () => ({
  GRANT_TEMPORARY_TRIAL_ERRORS: {
    alreadyPaid: 'ALREADY_PAID',
    configurationMissing: 'CONFIGURATION_MISSING',
    deletedOrDisabled: 'DELETED_OR_DISABLED',
    existingStripePaymentMethod: 'EXISTING_STRIPE_PAYMENT_METHOD',
    existingStripeSubscription: 'EXISTING_STRIPE_SUBSCRIPTION',
    localBillingInconsistent: 'LOCAL_BILLING_INCONSISTENT',
    notFound: 'NOT_FOUND',
    pendingDeletion: 'PENDING_DELETION',
    stripeFailure: 'STRIPE_FAILURE',
    syncFailure: 'SYNC_FAILURE',
  },
  grantTemporaryTrialToUser: grantTemporaryTrialToUserMock,
}));

jest.mock('@/lib/billing/account-recovery', () => ({
  RECOVER_ACCOUNT_ACCESS_ERRORS: {
    confirmationMismatch: 'CONFIRMATION_MISMATCH',
    noRecoverableSubscription: 'NO_RECOVERABLE_SUBSCRIPTION',
    notFound: 'NOT_FOUND',
    sameUser: 'SAME_USER',
    sourceNotFound: 'SOURCE_NOT_FOUND',
    sourceProtected: 'SOURCE_PROTECTED',
    stripeFailure: 'STRIPE_FAILURE',
    targetNotFound: 'TARGET_NOT_FOUND',
    targetProfileIdProvided: 'TARGET_PROFILE_ID_PROVIDED',
    targetProtected: 'TARGET_PROTECTED',
    targetNotEmpty: 'TARGET_NOT_EMPTY',
  },
  recoverPaidAccountAccess: recoverPaidAccountAccessMock,
}));

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  consumeSensitiveAuthByUserId: consumeSensitiveAuthByUserIdMock,
  findSensitiveAuthReadinessByUserId: findSensitiveAuthReadinessByUserIdMock,
  SENSITIVE_AUTH_PURPOSES: {
    accountDeletion: 'account-deletion',
    adminUserManagement: 'admin-user-management',
  },
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: getServerEnvMock,
}));

describe('updateAdminUserRoleAction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
      role: USER_ROLES.admin,
    });
    requireCurrentProfileMock.mockResolvedValue({ userId: 'current-user' });
    updateAdminAccountRoleMock.mockResolvedValue({ ok: true });
    updateAdminAccountStatusMock.mockResolvedValue({ ok: true });
    forceSignOutAdminAccountMock.mockResolvedValue({ ok: true });
    deleteAdminAccountMock.mockResolvedValue({ ok: true });
    grantPermanentFreeSubscriptionToUserMock.mockResolvedValue({ ok: true });
    grantTemporaryTrialToUserMock.mockResolvedValue({ ok: true });
    recoverPaidAccountAccessMock.mockResolvedValue({ ok: true });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
  });

  it('updates a target user role after checking admin access', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    formData.set('role', USER_ROLES.admin);
    const { updateAdminUserRoleAction } = await import('./actions');

    await expect(
      updateAdminUserRoleAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Rôle utilisateur mis à jour.',
      status: 'success',
    });

    expect(requireAuthenticatedAdminAppUserMock).toHaveBeenCalled();
    expect(updateAdminAccountRoleMock).toHaveBeenCalledWith({
      confirmation: 'CONFIRMER',
      currentUserRole: USER_ROLES.admin,
      currentUserId: 'current-user',
      ownerEmail: 'owner@example.com',
      role: USER_ROLES.admin,
      userId: 'target-user',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'current-user',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
  });

  it('requires recent sensitive auth before changing a role', async () => {
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue(null);
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    formData.set('role', USER_ROLES.admin);
    const { updateAdminUserRoleAction } = await import('./actions');

    await expect(
      updateAdminUserRoleAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'Confirmez d’abord votre identité avec Google avant cette action.',
      status: 'error',
    });
    expect(updateAdminAccountRoleMock).not.toHaveBeenCalled();
    expect(consumeSensitiveAuthByUserIdMock).not.toHaveBeenCalled();
  });

  it('rejects role changes when the sensitive auth window is older than five minutes', async () => {
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue(null);
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    formData.set('role', USER_ROLES.admin);
    const { updateAdminUserRoleAction } = await import('./actions');

    await expect(
      updateAdminUserRoleAction({ message: null, status: 'idle' }, formData),
    ).resolves.toMatchObject({
      status: 'error',
    });
    expect(updateAdminAccountRoleMock).not.toHaveBeenCalled();
    expect(consumeSensitiveAuthByUserIdMock).not.toHaveBeenCalled();
  });

  it('rejects invalid submitted roles before writing', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    formData.set('role', 'OWNER');
    const { updateAdminUserRoleAction } = await import('./actions');

    await expect(
      updateAdminUserRoleAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'La demande de changement de rôle est invalide.',
      status: 'error',
    });
    expect(updateAdminAccountRoleMock).not.toHaveBeenCalled();
  });

  it('rejects missing confirmation before writing', async () => {
    const formData = new FormData();
    formData.set('userId', 'target-user');
    formData.set('role', USER_ROLES.admin);
    const { updateAdminUserRoleAction } = await import('./actions');

    await expect(
      updateAdminUserRoleAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'La demande de changement de rôle est invalide.',
      status: 'error',
    });
    expect(updateAdminAccountRoleMock).not.toHaveBeenCalled();
  });

  it('returns a dedicated error for self-demotion', async () => {
    updateAdminAccountRoleMock.mockResolvedValue({
      code: 'SELF_DEMOTION',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'current-user');
    formData.set('role', USER_ROLES.user);
    const { updateAdminUserRoleAction } = await import('./actions');

    await expect(
      updateAdminUserRoleAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Vous ne pouvez pas retirer votre propre accès administrateur.',
      status: 'error',
    });
  });

  it('returns a dedicated error when confirmation does not match', async () => {
    updateAdminAccountRoleMock.mockResolvedValue({
      code: 'CONFIRMATION_MISMATCH',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'wrong@example.com');
    formData.set('userId', 'target-user');
    formData.set('role', USER_ROLES.admin);
    const { updateAdminUserRoleAction } = await import('./actions');

    await expect(
      updateAdminUserRoleAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'La confirmation ne correspond pas au compte ciblé.',
      status: 'error',
    });
  });

  it('returns a dedicated error when a non-owner changes roles', async () => {
    updateAdminAccountRoleMock.mockResolvedValue({
      code: 'FORBIDDEN',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    formData.set('role', USER_ROLES.admin);
    const { updateAdminUserRoleAction } = await import('./actions');

    await expect(
      updateAdminUserRoleAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Seul le propriétaire peut modifier les rôles administrateurs.',
      status: 'error',
    });
  });
});

describe('updateAdminUserStatusAction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
    });
    requireCurrentProfileMock.mockResolvedValue({ userId: 'current-user' });
    updateAdminAccountStatusMock.mockResolvedValue({ ok: true });
    forceSignOutAdminAccountMock.mockResolvedValue({ ok: true });
    deleteAdminAccountMock.mockResolvedValue({ ok: true });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
  });

  it('bans a target user after checking admin access and sensitive auth', async () => {
    const formData = new FormData();
    formData.set('banReason', ADMIN_BILLING_OPERATION_REASONS.termsViolation);
    formData.set('confirmation', 'CONFIRMER');
    formData.set(
      'refundPolicy',
      ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
    );
    formData.set('userId', 'target-user');
    formData.set('status', USER_STATUSES.banned);
    const { updateAdminUserStatusAction } = await import('./actions');

    await expect(
      updateAdminUserStatusAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Utilisateur banni.',
      status: 'success',
    });

    expect(updateAdminAccountStatusMock).toHaveBeenCalledWith({
      banReason: ADMIN_BILLING_OPERATION_REASONS.termsViolation,
      confirmation: 'CONFIRMER',
      currentUserId: 'current-user',
      internalNote: null,
      refundPolicy: ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
      status: USER_STATUSES.banned,
      userId: 'target-user',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'current-user',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
  });

  it('rejects status changes when the sensitive auth window is older than five minutes', async () => {
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue(null);
    const formData = new FormData();
    formData.set('banReason', ADMIN_BILLING_OPERATION_REASONS.termsViolation);
    formData.set('confirmation', 'CONFIRMER');
    formData.set(
      'refundPolicy',
      ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
    );
    formData.set('userId', 'target-user');
    formData.set('status', USER_STATUSES.banned);
    const { updateAdminUserStatusAction } = await import('./actions');

    await expect(
      updateAdminUserStatusAction({ message: null, status: 'idle' }, formData),
    ).resolves.toMatchObject({
      status: 'error',
    });
    expect(updateAdminAccountStatusMock).not.toHaveBeenCalled();
    expect(consumeSensitiveAuthByUserIdMock).not.toHaveBeenCalled();
  });

  it('blocks status updates if another request consumed the marker after readiness', async () => {
    consumeSensitiveAuthByUserIdMock.mockResolvedValueOnce(false);
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    formData.set('status', USER_STATUSES.active);
    const { updateAdminUserStatusAction } = await import('./actions');
    await expect(
      updateAdminUserStatusAction({ message: null, status: 'idle' }, formData),
    ).resolves.toMatchObject({ status: 'error' });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledTimes(1);
    expect(updateAdminAccountStatusMock).not.toHaveBeenCalled();
  });

  it('consumes the challenge even when the status update fails', async () => {
    updateAdminAccountStatusMock.mockResolvedValue({
      code: 'SUBSCRIPTION_CANCEL_FAILED',
      ok: false,
    });
    const formData = new FormData();
    formData.set('banReason', ADMIN_BILLING_OPERATION_REASONS.termsViolation);
    formData.set('confirmation', 'CONFIRMER');
    formData.set(
      'refundPolicy',
      ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
    );
    formData.set('userId', 'target-user');
    formData.set('status', USER_STATUSES.banned);
    const { updateAdminUserStatusAction } = await import('./actions');

    await expect(
      updateAdminUserStatusAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'L’abonnement Stripe n’a pas pu être annulé. Réessayez avant de bannir ce compte.',
      status: 'error',
    });

    expect(updateAdminAccountStatusMock).toHaveBeenCalled();
    expect(
      consumeSensitiveAuthByUserIdMock.mock.invocationCallOrder[0],
    ).toBeLessThan(updateAdminAccountStatusMock.mock.invocationCallOrder[0]!);
  });

  it('rejects invalid submitted statuses before writing', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    formData.set('status', 'DISABLED');
    const { updateAdminUserStatusAction } = await import('./actions');

    await expect(
      updateAdminUserStatusAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'La demande de changement de statut est invalide.',
      status: 'error',
    });
    expect(updateAdminAccountStatusMock).not.toHaveBeenCalled();
  });
});

describe('forceSignOutAdminUserAction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
      role: USER_ROLES.owner,
    });
    requireCurrentProfileMock.mockResolvedValue({ userId: 'current-user' });
    forceSignOutAdminAccountMock.mockResolvedValue({ ok: true });
    deleteAdminAccountMock.mockResolvedValue({ ok: true });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
  });

  it('forces a target user sign-out after checking admin access and sensitive auth', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    const { forceSignOutAdminUserAction } = await import('./actions');

    await expect(
      forceSignOutAdminUserAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Sessions utilisateur fermées.',
      status: 'success',
    });

    expect(forceSignOutAdminAccountMock).toHaveBeenCalledWith({
      confirmation: 'CONFIRMER',
      currentUserId: 'current-user',
      currentUserRole: USER_ROLES.owner,
      userId: 'target-user',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'current-user',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
  });

  it('rejects force sign-out when the sensitive auth window is older than five minutes', async () => {
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue(null);
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('userId', 'target-user');
    const { forceSignOutAdminUserAction } = await import('./actions');

    await expect(
      forceSignOutAdminUserAction({ message: null, status: 'idle' }, formData),
    ).resolves.toMatchObject({
      status: 'error',
    });
    expect(forceSignOutAdminAccountMock).not.toHaveBeenCalled();
    expect(consumeSensitiveAuthByUserIdMock).not.toHaveBeenCalled();
  });
});

describe('grantFreeSubscriptionAction', () => {
  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
      role: USER_ROLES.owner,
    });
    requireCurrentProfileMock.mockResolvedValue({ userId: 'current-user' });
    grantPermanentFreeSubscriptionToUserMock.mockResolvedValue({ ok: true });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
  });

  it('rejects subscription grants while private billing is disabled', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { grantFreeSubscriptionAction } = await import('./actions');

    await expect(
      grantFreeSubscriptionAction(
        { message: null, status: 'idle' },
        new FormData(),
      ),
    ).resolves.toEqual({
      message: 'Les abonnements ne sont pas disponibles.',
      status: 'error',
    });
    expect(grantPermanentFreeSubscriptionToUserMock).not.toHaveBeenCalled();
  });

  it('grants a permanent free subscription after owner and sensitive auth checks', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('plan', 'PRO');
    formData.set('userId', 'target-user');
    const { grantFreeSubscriptionAction } = await import('./actions');

    await expect(
      grantFreeSubscriptionAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Abonnement offert activé.',
      status: 'success',
    });

    expect(grantPermanentFreeSubscriptionToUserMock).toHaveBeenCalledWith({
      adminUserId: 'current-user',
      plan: 'PRO',
      userId: 'target-user',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'current-user',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/admin/accounts/target-user',
    );
  });

  it('rejects free subscription grants from non-owner admins', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
      role: USER_ROLES.admin,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('plan', 'PRO');
    formData.set('userId', 'target-user');
    const { grantFreeSubscriptionAction } = await import('./actions');

    await expect(
      grantFreeSubscriptionAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Seul le propriétaire peut offrir un abonnement.',
      status: 'error',
    });
    expect(grantPermanentFreeSubscriptionToUserMock).not.toHaveBeenCalled();
  });

  it('rejects invalid free subscription grant payloads before calling Stripe', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('plan', 'FREE');
    formData.set('userId', 'target-user');
    const { grantFreeSubscriptionAction } = await import('./actions');

    await expect(
      grantFreeSubscriptionAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'La demande d’abonnement offert est invalide.',
      status: 'error',
    });
    expect(grantPermanentFreeSubscriptionToUserMock).not.toHaveBeenCalled();
  });
});

describe('grantTemporaryTrialAction', () => {
  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
      role: USER_ROLES.owner,
    });
    requireCurrentProfileMock.mockResolvedValue({ userId: 'current-user' });
    grantTemporaryTrialToUserMock.mockResolvedValue({ ok: true });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
  });

  it('rejects trial grants while private billing is disabled', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { grantTemporaryTrialAction } = await import('./actions');

    await expect(
      grantTemporaryTrialAction(
        { message: null, status: 'idle' },
        new FormData(),
      ),
    ).resolves.toEqual({
      message: 'Les abonnements ne sont pas disponibles.',
      status: 'error',
    });
    expect(grantTemporaryTrialToUserMock).not.toHaveBeenCalled();
  });

  it('grants a temporary trial after owner and sensitive auth checks', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('internalNote', 'Recherche utilisateur juillet.');
    formData.set('plan', 'PRO');
    formData.set('trialDays', '30');
    formData.set('userId', 'target-user');
    const { grantTemporaryTrialAction } = await import('./actions');

    await expect(
      grantTemporaryTrialAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Essai offert activé.',
      status: 'success',
    });

    expect(grantTemporaryTrialToUserMock).toHaveBeenCalledWith({
      adminUserId: 'current-user',
      internalNote: 'Recherche utilisateur juillet.',
      plan: 'PRO',
      trialDays: 30,
      userId: 'target-user',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'current-user',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/admin/accounts/target-user',
    );
  });

  it('rejects temporary trial grants from non-owner admins', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
      role: USER_ROLES.admin,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('internalNote', 'Recherche utilisateur juillet.');
    formData.set('plan', 'PRO');
    formData.set('trialDays', '30');
    formData.set('userId', 'target-user');
    const { grantTemporaryTrialAction } = await import('./actions');

    await expect(
      grantTemporaryTrialAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Seul le propriétaire peut offrir un essai.',
      status: 'error',
    });
    expect(grantTemporaryTrialToUserMock).not.toHaveBeenCalled();
  });

  it('rejects invalid temporary trial payloads before calling Stripe', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('internalNote', 'trop court');
    formData.set('plan', 'PRO');
    formData.set('trialDays', '181');
    formData.set('userId', 'target-user');
    const { grantTemporaryTrialAction } = await import('./actions');

    await expect(
      grantTemporaryTrialAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'Renseignez un plan, une durée de 1 à 180 jours, une note interne et la confirmation CONFIRMER.',
      status: 'error',
    });
    expect(grantTemporaryTrialToUserMock).not.toHaveBeenCalled();
  });

  it('returns a dedicated error when Stripe already has a payment method', async () => {
    grantTemporaryTrialToUserMock.mockResolvedValue({
      code: 'EXISTING_STRIPE_PAYMENT_METHOD',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('internalNote', 'Recherche utilisateur juillet.');
    formData.set('plan', 'PRO');
    formData.set('trialDays', '30');
    formData.set('userId', 'target-user');
    const { grantTemporaryTrialAction } = await import('./actions');

    await expect(
      grantTemporaryTrialAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        "Ce client Stripe a déjà un moyen de paiement enregistré. Vérifiez Stripe avant d'offrir un essai sans carte.",
      status: 'error',
    });
  });
});

describe('recoverAccountAccessAction', () => {
  afterEach(() => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
  });
  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
      role: USER_ROLES.owner,
    });
    requireCurrentProfileMock.mockResolvedValue({ userId: 'current-user' });
    recoverPaidAccountAccessMock.mockResolvedValue({ ok: true });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
  });

  it('transfers paid access after owner and sensitive auth checks', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('evidenceNote', 'Facture Stripe in_123 vérifiée.');
    formData.set('sourceUserId', 'source-user');
    formData.set('targetUserId', 'target-user');
    const { recoverAccountAccessAction } = await import('./actions');

    await expect(
      recoverAccountAccessAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Accès payant transféré vers le nouveau compte.',
      status: 'success',
    });

    expect(recoverPaidAccountAccessMock).toHaveBeenCalledWith({
      adminUserId: 'current-user',
      confirmation: 'CONFIRMER',
      evidenceNote: 'Facture Stripe in_123 vérifiée.',
      sourceUserId: 'source-user',
      targetUserId: 'target-user',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'current-user',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/admin/accounts/source-user',
    );
    expect(revalidatePathMock).toHaveBeenCalledWith(
      '/admin/accounts/target-user',
    );
  });

  it('rejects account recovery from non-owner admins', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
      role: USER_ROLES.admin,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('evidenceNote', 'Facture Stripe in_123 vérifiée.');
    formData.set('sourceUserId', 'source-user');
    formData.set('targetUserId', 'target-user');
    const { recoverAccountAccessAction } = await import('./actions');

    await expect(
      recoverAccountAccessAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Seul le propriétaire peut transférer un accès payant.',
      status: 'error',
    });
    expect(recoverPaidAccountAccessMock).not.toHaveBeenCalled();
  });

  it('rejects invalid account recovery payloads before writing', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('evidenceNote', 'trop court');
    formData.set('sourceUserId', 'same-user');
    formData.set('targetUserId', 'same-user');
    const { recoverAccountAccessAction } = await import('./actions');

    await expect(
      recoverAccountAccessAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'Renseignez l’ID du nouveau compte, une note de preuve d’au moins 12 caractères et la confirmation CONFIRMER.',
      status: 'error',
    });
    expect(recoverPaidAccountAccessMock).not.toHaveBeenCalled();
  });

  it('returns a clear error when the target account does not exist', async () => {
    recoverPaidAccountAccessMock.mockResolvedValue({
      code: 'TARGET_NOT_FOUND',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('evidenceNote', 'Facture Stripe in_123 vérifiée.');
    formData.set('sourceUserId', 'source-user');
    formData.set('targetUserId', 'missing-user');
    const { recoverAccountAccessAction } = await import('./actions');

    await expect(
      recoverAccountAccessAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'Le nouveau compte est introuvable. Vérifiez l’ID utilisateur saisi et assurez-vous que le client a déjà créé son nouveau compte.',
      status: 'error',
    });
  });

  it('returns a clear error when a profile id is submitted as the target', async () => {
    recoverPaidAccountAccessMock.mockResolvedValue({
      code: 'TARGET_PROFILE_ID_PROVIDED',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('evidenceNote', 'Facture Stripe in_123 vérifiée.');
    formData.set('sourceUserId', 'source-user');
    formData.set('targetUserId', 'profile-id');
    const { recoverAccountAccessAction } = await import('./actions');

    await expect(
      recoverAccountAccessAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'L’ID saisi est un ID profil, pas un ID utilisateur. Ouvrez la fiche admin du nouveau compte et copiez la valeur “ID utilisateur”.',
      status: 'error',
    });
  });

  it.each(['private mode', 'already consumed'] as const)(
    'rejects recovery before writing in %s',
    async (reason) => {
      if (reason === 'private mode')
        delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
      else consumeSensitiveAuthByUserIdMock.mockResolvedValueOnce(false);
      const formData = new FormData();
      formData.set('confirmation', 'CONFIRMER');
      formData.set('evidenceNote', 'Verified account evidence');
      formData.set('sourceUserId', 'source-user');
      formData.set('targetUserId', 'target-user');
      const { recoverAccountAccessAction } = await import('./actions');
      await expect(
        recoverAccountAccessAction({ message: null, status: 'idle' }, formData),
      ).resolves.toMatchObject({ status: 'error' });
      expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledTimes(
        reason === 'private mode' ? 0 : 1,
      );
      expect(recoverPaidAccountAccessMock).not.toHaveBeenCalled();
    },
  );

  it('consumes the challenge even when recovery fails', async () => {
    recoverPaidAccountAccessMock.mockResolvedValue({
      code: 'TARGET_NOT_EMPTY',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
    formData.set('evidenceNote', 'Facture Stripe in_123 vérifiée.');
    formData.set('sourceUserId', 'source-user');
    formData.set('targetUserId', 'target-user');
    const { recoverAccountAccessAction } = await import('./actions');

    await expect(
      recoverAccountAccessAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Le nouveau compte doit être vierge et sans abonnement local.',
      status: 'error',
    });
    expect(
      consumeSensitiveAuthByUserIdMock.mock.invocationCallOrder[0],
    ).toBeLessThan(recoverPaidAccountAccessMock.mock.invocationCallOrder[0]!);
  });
});

describe('deleteAdminUserAction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
      role: USER_ROLES.owner,
    });
    requireCurrentProfileMock.mockResolvedValue({ userId: 'current-user' });
    deleteAdminAccountMock.mockResolvedValue({ ok: true });
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
  });

  it('deletes a target user after checking admin access and sensitive auth', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');
    formData.set('userId', 'target-user');
    const { deleteAdminUserAction } = await import('./actions');

    await expect(
      deleteAdminUserAction({ message: null, status: 'idle' }, formData),
    ).rejects.toThrow('NEXT_REDIRECT:/admin/accounts');

    expect(deleteAdminAccountMock).toHaveBeenCalledWith({
      confirmation: 'SUPPRIMER',
      currentUserId: 'current-user',
      currentUserRole: USER_ROLES.owner,
      ownerEmail: 'owner@example.com',
      userId: 'target-user',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'current-user',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
  });

  it('keeps the requested admin detail return path through reauthentication', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'owner@example.com',
      role: USER_ROLES.owner,
    });
    signInMock.mockImplementation(async () => undefined as never);
    const formData = new FormData();
    formData.set('sensitiveAction', 'admin-user-delete:target-user');
    formData.set('returnTo', '/admin/accounts/target-user');
    const { requestAdminUserManagementReauthAction } =
      await import('./actions');

    await requestAdminUserManagementReauthAction(formData);

    const redirectTo = signInMock.mock.calls[0]?.[1]?.redirectTo;
    const callbackUrl = new URL(`http://localhost${redirectTo}`);

    expect(callbackUrl.searchParams.get('sensitiveAction')).toBe(
      'admin-user-delete:target-user',
    );
    expect(callbackUrl.searchParams.get('returnTo')).toBe(
      '/admin/accounts/target-user',
    );
  });

  it('requires recent sensitive auth before deleting a user', async () => {
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue(null);
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');
    formData.set('userId', 'target-user');
    const { deleteAdminUserAction } = await import('./actions');

    await expect(
      deleteAdminUserAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'Confirmez d’abord votre identité avec Google avant cette action.',
      status: 'error',
    });
    expect(deleteAdminAccountMock).not.toHaveBeenCalled();
    expect(consumeSensitiveAuthByUserIdMock).not.toHaveBeenCalled();
  });

  it('rejects invalid deletion payloads before writing', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');
    const { deleteAdminUserAction } = await import('./actions');

    await expect(
      deleteAdminUserAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'La demande de suppression est invalide.',
      status: 'error',
    });
    expect(deleteAdminAccountMock).not.toHaveBeenCalled();
  });

  it('returns a dedicated error for protected users', async () => {
    deleteAdminAccountMock.mockResolvedValue({
      code: 'PROTECTED_USER',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');
    formData.set('userId', 'target-admin');
    const { deleteAdminUserAction } = await import('./actions');

    await expect(
      deleteAdminUserAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'Ce compte administrateur doit être rétrogradé avant de pouvoir être supprimé.',
      status: 'error',
    });
  });

  it('returns a dedicated error when a non-owner admin deletes a user', async () => {
    deleteAdminAccountMock.mockResolvedValue({
      code: 'FORBIDDEN',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');
    formData.set('userId', 'target-user');
    const { deleteAdminUserAction } = await import('./actions');

    await expect(
      deleteAdminUserAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message: 'Seul le propriétaire peut supprimer un compte utilisateur.',
      status: 'error',
    });
  });

  it('returns a dedicated error when deleting yourself', async () => {
    deleteAdminAccountMock.mockResolvedValue({
      code: 'SELF_DELETION',
      ok: false,
    });
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');
    formData.set('userId', 'current-user');
    const { deleteAdminUserAction } = await import('./actions');

    await expect(
      deleteAdminUserAction({ message: null, status: 'idle' }, formData),
    ).resolves.toEqual({
      message:
        'Vous ne pouvez pas supprimer votre propre compte depuis l’administration.',
      status: 'error',
    });
  });
});
