import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

const authMock = jest.fn<
  () => Promise<{
    user?: { email?: string | null; id?: string | null; name?: string | null };
  } | null>
>();
const redirectMock = jest.fn<(href: string) => never>();
const getPersistedUserRoleMock =
  jest.fn<
    (userId: string) => Promise<(typeof USER_ROLES)[keyof typeof USER_ROLES]>
  >();
const getPersistedUserDisplayNameMock =
  jest.fn<(userId: string) => Promise<string | null>>();

jest.mock('@/auth', () => ({
  auth: authMock,
}));

jest.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

jest.mock('./user-role', () => ({
  getPersistedUserDisplayName: getPersistedUserDisplayNameMock,
  getPersistedUserRole: getPersistedUserRoleMock,
}));

describe('app shell runtime', () => {
  beforeEach(() => {
    authMock.mockReset();
    redirectMock.mockReset();
    getPersistedUserDisplayNameMock.mockReset();
    getPersistedUserRoleMock.mockReset();
  });

  it('redirects anonymous users away from the protected shell', async () => {
    authMock.mockResolvedValue(null);
    redirectMock.mockImplementation(() => {
      throw new Error('REDIRECT_HOME');
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).rejects.toThrow('REDIRECT_HOME');
    expect(redirectMock).toHaveBeenCalledWith(APP_ROUTES.home);
  });

  it('resolves the authenticated shell user with admin access', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'admin@example.com',
        id: 'admin-user',
        name: 'Admin Owner',
      },
    });
    getPersistedUserDisplayNameMock.mockResolvedValue('Patriviz Admin');
    getPersistedUserRoleMock.mockResolvedValue(USER_ROLES.admin);

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toEqual({
      email: 'admin@example.com',
      id: 'admin-user',
      isAdmin: true,
      name: 'Patriviz Admin',
      role: USER_ROLES.admin,
    });
    expect(getPersistedUserDisplayNameMock).toHaveBeenCalledWith('admin-user');
    expect(getPersistedUserRoleMock).toHaveBeenCalledWith('admin-user');
  });

  it('redirects non-admin users from admin-only shell surfaces', async () => {
    authMock.mockResolvedValue({
      user: { email: 'owner@example.com', id: 'user-id', name: 'Owner' },
    });
    getPersistedUserDisplayNameMock.mockResolvedValue(null);
    getPersistedUserRoleMock.mockResolvedValue(USER_ROLES.user);
    redirectMock.mockImplementation(() => {
      throw new Error('REDIRECT_DASHBOARD');
    });

    const { requireAuthenticatedAdminAppUser } =
      await import('./app-shell-runtime');

    await expect(requireAuthenticatedAdminAppUser()).rejects.toThrow(
      'REDIRECT_DASHBOARD',
    );
    expect(redirectMock).toHaveBeenCalledWith(APP_ROUTES.dashboard);
  });
});
