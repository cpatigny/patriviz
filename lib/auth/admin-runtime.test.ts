import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { USER_ROLES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';

const redirectMock = jest.fn<(href: string) => never>();
const getPersistedUserRoleMock =
  jest.fn<
    (email: string) => Promise<(typeof USER_ROLES)[keyof typeof USER_ROLES]>
  >();

jest.mock('next/navigation', () => ({
  redirect: redirectMock,
}));

jest.mock('./user-role', () => ({
  getPersistedUserRole: getPersistedUserRoleMock,
}));

describe('requireAdminAccess', () => {
  beforeEach(() => {
    redirectMock.mockReset();
    getPersistedUserRoleMock.mockReset();
  });

  it('returns the persisted role for admin users', async () => {
    getPersistedUserRoleMock.mockResolvedValue(USER_ROLES.admin);

    const { requireAdminAccess } = await import('./admin-runtime');

    await expect(requireAdminAccess('admin@example.com')).resolves.toBe(
      USER_ROLES.admin,
    );
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it('redirects non-admin users to the dashboard', async () => {
    getPersistedUserRoleMock.mockResolvedValue(USER_ROLES.user);
    redirectMock.mockImplementation(() => {
      throw new Error('REDIRECT');
    });

    const { requireAdminAccess } = await import('./admin-runtime');

    await expect(requireAdminAccess('owner@example.com')).rejects.toThrow(
      'REDIRECT',
    );
    expect(redirectMock).toHaveBeenCalledWith(APP_ROUTES.dashboard);
  });
});
