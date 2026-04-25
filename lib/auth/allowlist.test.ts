import { describe, expect, it, jest } from '@jest/globals';

import {
  ACCESS_DENIED_REDIRECT,
  DEFAULT_ADMIN_ROLE,
  getAllowlistedSignInResult,
  isBootstrapAdminEmail,
  syncBootstrapAdminRole,
} from '@/lib/auth/allowlist';

describe('getAllowlistedSignInResult', () => {
  it('allows sign-in for an allowlisted email', async () => {
    const findUnique = jest.fn().mockResolvedValue({ id: 'allowed-user-id' });
    const userCreate = jest.fn();
    const db = {
      allowedUser: { findUnique },
      user: { create: userCreate },
    };

    await expect(
      getAllowlistedSignInResult(db, 'Brother@Example.com '),
    ).resolves.toBe(true);
    expect(findUnique).toHaveBeenCalledWith({
      where: { email: 'brother@example.com' },
      select: { id: true },
    });
    expect(userCreate).not.toHaveBeenCalled();
  });

  it('allows the bootstrap admin email without consulting AllowedUser', async () => {
    const findUnique = jest.fn();
    const db = {
      allowedUser: { findUnique },
    };

    await expect(
      getAllowlistedSignInResult(db, 'owner@example.com', 'owner@example.com'),
    ).resolves.toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('denies sign-in and performs no user write for a non-allowlisted email', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const userCreate = jest.fn();
    const db = {
      allowedUser: { findUnique },
      user: { create: userCreate },
    };

    await expect(
      getAllowlistedSignInResult(db, 'outsider@example.com'),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    expect(findUnique).toHaveBeenCalledWith({
      where: { email: 'outsider@example.com' },
      select: { id: true },
    });
    expect(userCreate).not.toHaveBeenCalled();
  });

  it('denies sign-in when no email is provided', async () => {
    const findUnique = jest.fn();
    const db = {
      allowedUser: { findUnique },
    };

    await expect(getAllowlistedSignInResult(db, null)).resolves.toBe(
      ACCESS_DENIED_REDIRECT,
    );
    expect(findUnique).not.toHaveBeenCalled();
  });
});

describe('bootstrap admin helpers', () => {
  it('matches bootstrap admin emails case-insensitively', () => {
    expect(
      isBootstrapAdminEmail('Owner@Example.com', 'owner@example.com'),
    ).toBe(true);
  });

  it('promotes a persisted bootstrap admin user to ADMIN', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const db = {
      allowedUser: { findUnique: jest.fn() },
      user: { updateMany },
    };

    await expect(
      syncBootstrapAdminRole(db, 'owner@example.com', 'owner@example.com'),
    ).resolves.toBe(true);
    expect(updateMany).toHaveBeenCalledWith({
      where: { email: 'owner@example.com' },
      data: { role: DEFAULT_ADMIN_ROLE },
    });
  });
});
