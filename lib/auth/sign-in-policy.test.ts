import { describe, expect, it, jest } from '@jest/globals';

import {
  ACCESS_DENIED_REDIRECT,
  DEFAULT_ADMIN_ROLE,
  DEFAULT_OWNER_ROLE,
  getPublicSignInResult,
  isBootstrapAdminEmail,
  resolvePublicSignInResult,
  syncBootstrapAdminRole,
  type HasActiveOwner,
  type IsUserBannedByEmail,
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

describe('resolvePublicSignInResult', () => {
  it('redirects banned users to the account-banned auth error page', async () => {
    const isUserBannedByEmail =
      jest.fn() as jest.MockedFunction<IsUserBannedByEmail>;
    isUserBannedByEmail.mockResolvedValue(true);

    await expect(
      resolvePublicSignInResult(isUserBannedByEmail, 'viewer@example.com'),
    ).resolves.toBe('/auth/error?error=AccountBanned');
  });

  it('adds the public ban reason when the lookup returns one', async () => {
    const isUserBannedByEmail =
      jest.fn() as jest.MockedFunction<IsUserBannedByEmail>;
    isUserBannedByEmail.mockResolvedValue({
      banned: true,
      reason: 'SECURITY_RISK',
    });

    await expect(
      resolvePublicSignInResult(isUserBannedByEmail, 'viewer@example.com'),
    ).resolves.toBe('/auth/error?error=AccountBanned&reason=SECURITY_RISK');
  });

  it('does not query ban state when the provider email is missing', async () => {
    const isUserBannedByEmail =
      jest.fn() as jest.MockedFunction<IsUserBannedByEmail>;

    await expect(
      resolvePublicSignInResult(isUserBannedByEmail, null),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    expect(isUserBannedByEmail).not.toHaveBeenCalled();
  });
});

describe('bootstrap admin helpers', () => {
  it('matches bootstrap admin emails case-insensitively', () => {
    expect(
      isBootstrapAdminEmail('Owner@Example.com', 'owner@example.com'),
    ).toBe(true);
  });

  it('promotes the first persisted bootstrap admin user to OWNER', async () => {
    const updateUserRoleByEmail =
      jest.fn() as jest.MockedFunction<UpdateUserRoleByEmail>;
    const hasActiveOwner = jest.fn<HasActiveOwner>(async () => false);
    updateUserRoleByEmail.mockResolvedValue(1);

    await expect(
      syncBootstrapAdminRole(
        updateUserRoleByEmail,
        'owner@example.com',
        'owner@example.com',
        hasActiveOwner,
      ),
    ).resolves.toBe(true);
    expect(updateUserRoleByEmail).toHaveBeenCalledWith(
      'owner@example.com',
      DEFAULT_OWNER_ROLE,
    );
    expect(hasActiveOwner).toHaveBeenCalledWith('owner@example.com');
  });

  it('keeps the existing bootstrap owner as OWNER on later sign-ins', async () => {
    const updateUserRoleByEmail =
      jest.fn() as jest.MockedFunction<UpdateUserRoleByEmail>;
    const hasActiveOwner = jest.fn<HasActiveOwner>(async () => false);
    updateUserRoleByEmail.mockResolvedValue(1);

    await expect(
      syncBootstrapAdminRole(
        updateUserRoleByEmail,
        'Owner@Example.com',
        'owner@example.com',
        hasActiveOwner,
      ),
    ).resolves.toBe(true);

    expect(hasActiveOwner).toHaveBeenCalledWith('owner@example.com');
    expect(updateUserRoleByEmail).toHaveBeenCalledWith(
      'owner@example.com',
      DEFAULT_OWNER_ROLE,
    );
  });

  it('keeps later bootstrap admin matches as ADMIN when an owner exists', async () => {
    const updateUserRoleByEmail =
      jest.fn() as jest.MockedFunction<UpdateUserRoleByEmail>;
    const hasActiveOwner = jest.fn<HasActiveOwner>(async () => true);
    updateUserRoleByEmail.mockResolvedValue(1);

    await expect(
      syncBootstrapAdminRole(
        updateUserRoleByEmail,
        'new-owner@example.com',
        'new-owner@example.com',
        hasActiveOwner,
      ),
    ).resolves.toBe(true);
    expect(updateUserRoleByEmail).toHaveBeenCalledWith(
      'new-owner@example.com',
      DEFAULT_ADMIN_ROLE,
    );
  });
});
