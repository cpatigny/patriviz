import { describe, expect, it, jest } from '@jest/globals';

import {
  ACCESS_DENIED_REDIRECT,
  DEFAULT_ADMIN_ROLE,
  getPublicSignInResult,
  isBootstrapAdminEmail,
  syncBootstrapAdminRole,
  type UpdateUserRoleByEmail,
} from '@/lib/auth/sign-in-policy';

describe('getPublicSignInResult', () => {
  it('allows sign-in for any provider account with an email', () => {
    expect(getPublicSignInResult('Brother@Example.com ')).toBe(true);
    expect(getPublicSignInResult('outsider@example.com')).toBe(true);
  });

  it('denies sign-in when no email is provided', async () => {
    expect(getPublicSignInResult(null)).toBe(ACCESS_DENIED_REDIRECT);
  });
});

describe('bootstrap admin helpers', () => {
  it('matches bootstrap admin emails case-insensitively', () => {
    expect(
      isBootstrapAdminEmail('Owner@Example.com', 'owner@example.com'),
    ).toBe(true);
  });

  it('promotes a persisted bootstrap admin user to ADMIN', async () => {
    const updateUserRoleByEmail =
      jest.fn() as jest.MockedFunction<UpdateUserRoleByEmail>;
    updateUserRoleByEmail.mockResolvedValue(1);

    await expect(
      syncBootstrapAdminRole(
        updateUserRoleByEmail,
        'owner@example.com',
        'owner@example.com',
      ),
    ).resolves.toBe(true);
    expect(updateUserRoleByEmail).toHaveBeenCalledWith(
      'owner@example.com',
      DEFAULT_ADMIN_ROLE,
    );
  });
});
