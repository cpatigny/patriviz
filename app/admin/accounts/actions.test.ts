import { beforeEach, describe, expect, it, jest } from '@jest/globals';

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
const findAccountDeletionReadinessByUserIdMock =
  jest.fn<
    (userId: string) => Promise<{ lastSensitiveAuthAt: Date | null } | null>
  >();
const consumeSensitiveAuthByUserIdMock =
  jest.fn<(userId: string) => Promise<number>>();
const revalidatePathMock = jest.fn<(path: string) => void>();
const signInMock = jest.fn<() => Promise<never>>();
const getServerEnvMock = jest.fn(() => ({
  ADMIN_EMAIL: 'owner@example.com',
  AUTH_SECRET: 'test-secret',
}));

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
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
  },
  forceSignOutAdminAccount: forceSignOutAdminAccountMock,
  updateAdminAccountRole: updateAdminAccountRoleMock,
  updateAdminAccountStatus: updateAdminAccountStatusMock,
}));

jest.mock('@/lib/auth/account-deletion-repository', () => ({
  consumeSensitiveAuthByUserId: consumeSensitiveAuthByUserIdMock,
  findAccountDeletionReadinessByUserId:
    findAccountDeletionReadinessByUserIdMock,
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
    findAccountDeletionReadinessByUserIdMock.mockResolvedValue({
      lastSensitiveAuthAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(1);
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
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith(
      'current-user',
    );
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
  });

  it('requires recent sensitive auth before changing a role', async () => {
    findAccountDeletionReadinessByUserIdMock.mockResolvedValue({
      lastSensitiveAuthAt: null,
    });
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
    findAccountDeletionReadinessByUserIdMock.mockResolvedValue({
      lastSensitiveAuthAt: new Date(Date.now() - 301_000),
    });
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
    findAccountDeletionReadinessByUserIdMock.mockResolvedValue({
      lastSensitiveAuthAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(1);
  });

  it('bans a target user after checking admin access and sensitive auth', async () => {
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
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
      confirmation: 'CONFIRMER',
      currentUserId: 'current-user',
      status: USER_STATUSES.banned,
      userId: 'target-user',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith(
      'current-user',
    );
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
  });

  it('rejects status changes when the sensitive auth window is older than five minutes', async () => {
    findAccountDeletionReadinessByUserIdMock.mockResolvedValue({
      lastSensitiveAuthAt: new Date(Date.now() - 301_000),
    });
    const formData = new FormData();
    formData.set('confirmation', 'CONFIRMER');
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
    findAccountDeletionReadinessByUserIdMock.mockResolvedValue({
      lastSensitiveAuthAt: new Date(),
    });
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(1);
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
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith(
      'current-user',
    );
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/accounts');
  });

  it('rejects force sign-out when the sensitive auth window is older than five minutes', async () => {
    findAccountDeletionReadinessByUserIdMock.mockResolvedValue({
      lastSensitiveAuthAt: new Date(Date.now() - 301_000),
    });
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
