import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

const authMock = jest.fn<
  () => Promise<{
    user?: { email?: string | null; id?: string | null; name?: string | null };
  } | null>
>();
const redirectMock = jest.fn<(href: string) => never>();
const findAppLegalAcceptanceStatusMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const userFindFirstMock = jest.fn<(args: unknown) => Promise<unknown>>();

jest.mock('@/auth', () => ({
  auth: authMock,
}));

jest.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  findAppLegalAcceptanceStatus: findAppLegalAcceptanceStatusMock,
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findFirst: userFindFirstMock,
    },
  },
}));

describe('app shell runtime', () => {
  beforeEach(() => {
    authMock.mockReset();
    redirectMock.mockReset();
    findAppLegalAcceptanceStatusMock.mockReset();
    userFindFirstMock.mockReset();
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
    userFindFirstMock.mockResolvedValue({
      profile: {
        displayName: 'Patriviz Admin',
        id: 'profile-1',
      },
      role: USER_ROLES.admin,
    });
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toEqual({
      email: 'admin@example.com',
      id: 'admin-user',
      isAdmin: true,
      name: 'Patriviz Admin',
      globalLegalAcceptanceMode: 'update',
      profileId: 'profile-1',
      requiresGlobalLegalAcceptance: false,
      role: USER_ROLES.admin,
    });
    expect(userFindFirstMock).toHaveBeenCalledWith({
      select: {
        profile: {
          select: {
            displayName: true,
            id: true,
          },
        },
        role: true,
      },
      where: {
        deletedAt: null,
        id: 'admin-user',
        profile: {
          deletedAt: null,
        },
      },
    });
    expect(findAppLegalAcceptanceStatusMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      userId: 'admin-user',
    });
  });

  it('marks protected shell users as requiring global legal acceptance when missing', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'user@example.com',
        id: 'user-id',
        name: 'Session Name',
      },
    });
    userFindFirstMock.mockResolvedValue({
      profile: {
        displayName: null,
        id: 'profile-1',
      },
      role: USER_ROLES.user,
    });
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: null,
      hasPriorAcceptance: false,
    });

    const { getAuthenticatedAppUser } = await import('./app-shell-runtime');

    await expect(getAuthenticatedAppUser()).resolves.toMatchObject({
      globalLegalAcceptanceMode: 'initial',
      name: 'Session Name',
      profileId: 'profile-1',
      requiresGlobalLegalAcceptance: true,
    });
  });

  it('redirects non-admin users from admin-only shell surfaces', async () => {
    authMock.mockResolvedValue({
      user: { email: 'owner@example.com', id: 'user-id', name: 'Owner' },
    });
    userFindFirstMock.mockResolvedValue({
      profile: {
        displayName: null,
        id: 'profile-1',
      },
      role: USER_ROLES.user,
    });
    findAppLegalAcceptanceStatusMock.mockResolvedValue({
      currentAcceptance: { acceptedAt: new Date() },
      hasPriorAcceptance: true,
    });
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
