import { describe, expect, it, vi } from 'vitest';

import {
  ACCESS_DENIED_REDIRECT,
  getAllowlistedSignInResult,
} from '@/lib/auth/allowlist';

describe('getAllowlistedSignInResult', () => {
  it('allows sign-in for an allowlisted email', async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: 'allowed-user-id' });
    const userCreate = vi.fn();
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

  it('denies sign-in and performs no user write for a non-allowlisted email', async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const userCreate = vi.fn();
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
    const findUnique = vi.fn();
    const db = {
      allowedUser: { findUnique },
    };

    await expect(getAllowlistedSignInResult(db, null)).resolves.toBe(
      ACCESS_DENIED_REDIRECT,
    );
    expect(findUnique).not.toHaveBeenCalled();
  });
});
