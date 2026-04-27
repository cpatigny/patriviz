import { describe, expect, it, jest } from '@jest/globals';

import {
  ACCESS_DENIED_REDIRECT,
  DEFAULT_ADMIN_ROLE,
  type FindAllowedUserByEmail,
  getAllowlistedSignInResult,
  isBootstrapAdminEmail,
  syncBootstrapAdminRole,
  type UpdateUserRoleByEmail,
} from '@/lib/auth/allowlist';

describe('getAllowlistedSignInResult', () => {
  it('allows sign-in for an allowlisted email', async () => {
    const findAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<FindAllowedUserByEmail>;
    findAllowedUserByEmail.mockResolvedValue({ id: 'allowed-user-id' });

    await expect(
      getAllowlistedSignInResult(
        findAllowedUserByEmail,
        'Brother@Example.com ',
      ),
    ).resolves.toBe(true);
    expect(findAllowedUserByEmail).toHaveBeenCalledWith('brother@example.com');
  });

  it('allows the bootstrap admin email without consulting AllowedUser', async () => {
    const findAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<FindAllowedUserByEmail>;

    await expect(
      getAllowlistedSignInResult(
        findAllowedUserByEmail,
        'owner@example.com',
        'owner@example.com',
      ),
    ).resolves.toBe(true);
    expect(findAllowedUserByEmail).not.toHaveBeenCalled();
  });

  it('denies sign-in and performs no user write for a non-allowlisted email', async () => {
    const findAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<FindAllowedUserByEmail>;
    findAllowedUserByEmail.mockResolvedValue(null);

    await expect(
      getAllowlistedSignInResult(
        findAllowedUserByEmail,
        'outsider@example.com',
      ),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    expect(findAllowedUserByEmail).toHaveBeenCalledWith('outsider@example.com');
  });

  it('denies sign-in when no email is provided', async () => {
    const findAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<FindAllowedUserByEmail>;

    await expect(
      getAllowlistedSignInResult(findAllowedUserByEmail, null),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    expect(findAllowedUserByEmail).not.toHaveBeenCalled();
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
