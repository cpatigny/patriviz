import { describe, expect, it, jest } from '@jest/globals';

import {
  ACCESS_DENIED_REDIRECT,
  DEFAULT_ADMIN_ROLE,
  type FindAllowedUserByEmail,
  type FindAuthUserByEmail,
  getAllowlistedSignInResult,
  isBootstrapAdminEmail,
  syncBootstrapAdminRole,
  type UpsertAllowedUserByEmail,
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
        async () => null,
        'Brother@Example.com ',
      ),
    ).resolves.toBe(true);
    expect(findAllowedUserByEmail).toHaveBeenCalledWith('brother@example.com');
  });

  it('allows the bootstrap admin email once before a user exists', async () => {
    const findAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<FindAllowedUserByEmail>;
    const findAuthUserByEmail =
      jest.fn() as jest.MockedFunction<FindAuthUserByEmail>;
    findAuthUserByEmail.mockResolvedValue(null);

    await expect(
      getAllowlistedSignInResult(
        findAllowedUserByEmail,
        findAuthUserByEmail,
        'owner@example.com',
        'owner@example.com',
      ),
    ).resolves.toBe(true);
    expect(findAllowedUserByEmail).not.toHaveBeenCalled();
    expect(findAuthUserByEmail).toHaveBeenCalledWith('owner@example.com');
  });

  it('denies the bootstrap admin email after its user exists without allowlist access', async () => {
    const findAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<FindAllowedUserByEmail>;
    const findAuthUserByEmail =
      jest.fn() as jest.MockedFunction<FindAuthUserByEmail>;
    findAllowedUserByEmail.mockResolvedValue(null);
    findAuthUserByEmail.mockResolvedValue({ id: 'persisted-user-id' });

    await expect(
      getAllowlistedSignInResult(
        findAllowedUserByEmail,
        findAuthUserByEmail,
        'owner@example.com',
        'owner@example.com',
      ),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    expect(findAllowedUserByEmail).toHaveBeenCalledWith('owner@example.com');
  });

  it('denies sign-in and performs no user write for a non-allowlisted email', async () => {
    const findAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<FindAllowedUserByEmail>;
    findAllowedUserByEmail.mockResolvedValue(null);

    await expect(
      getAllowlistedSignInResult(
        findAllowedUserByEmail,
        async () => null,
        'outsider@example.com',
      ),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    expect(findAllowedUserByEmail).toHaveBeenCalledWith('outsider@example.com');
  });

  it('denies sign-in when no email is provided', async () => {
    const findAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<FindAllowedUserByEmail>;

    await expect(
      getAllowlistedSignInResult(
        findAllowedUserByEmail,
        async () => null,
        null,
      ),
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
    const upsertAllowedUserByEmail =
      jest.fn() as jest.MockedFunction<UpsertAllowedUserByEmail>;
    updateUserRoleByEmail.mockResolvedValue(1);
    upsertAllowedUserByEmail.mockResolvedValue(undefined);

    await expect(
      syncBootstrapAdminRole(
        updateUserRoleByEmail,
        upsertAllowedUserByEmail,
        'owner@example.com',
        'owner@example.com',
      ),
    ).resolves.toBe(true);
    expect(updateUserRoleByEmail).toHaveBeenCalledWith(
      'owner@example.com',
      DEFAULT_ADMIN_ROLE,
    );
    expect(upsertAllowedUserByEmail).toHaveBeenCalledWith(
      'owner@example.com',
      'Administrateur initial',
    );
  });
});
