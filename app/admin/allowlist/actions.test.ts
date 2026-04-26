/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { AddAllowlistEntryState } from './actions';

const authMock = jest.fn();
const requireAdminAccessMock = jest.fn();
const createAllowlistEntryMock = jest.fn();
const refreshMock = jest.fn();

jest.mock('@/auth', () => ({
  auth: authMock,
}));

jest.mock('@/lib/auth/admin', () => ({
  requireAdminAccess: requireAdminAccessMock,
}));

jest.mock('@/lib/auth/allowlist-admin', () => ({
  CREATE_ALLOWLIST_ENTRY_ERRORS: {
    duplicate: 'duplicate',
    invalidEmail: 'invalid_email',
  },
  createAllowlistEntry: createAllowlistEntryMock,
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {},
}));

jest.mock('next/cache', () => ({
  refresh: refreshMock,
}));

describe('addAllowlistEntryAction', () => {
  const initialState: AddAllowlistEntryState = {
    emailError: null,
    focusField: null,
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    authMock.mockReset();
    requireAdminAccessMock.mockReset();
    createAllowlistEntryMock.mockReset();
    refreshMock.mockReset();
  });

  it('blocks direct submissions from non-admin sessions before any write', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'brother@example.com',
      },
    });
    requireAdminAccessMock.mockRejectedValue(new Error('NEXT_REDIRECT'));

    const { addAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('email', 'owner@example.com');
    formData.set('note', 'Should not be created');

    await expect(
      addAllowlistEntryAction(initialState, formData),
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(requireAdminAccessMock).toHaveBeenCalledWith('brother@example.com');
    expect(createAllowlistEntryMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('returns an email-focused duplicate error state', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'owner@example.com',
      },
    });
    requireAdminAccessMock.mockResolvedValue('ADMIN');
    createAllowlistEntryMock.mockResolvedValue({
      ok: false,
      code: 'duplicate',
    });

    const { addAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('email', 'owner@example.com');

    await expect(
      addAllowlistEntryAction(initialState, formData),
    ).resolves.toEqual({
      emailError: 'Cette adresse est déjà présente dans la liste.',
      focusField: 'email',
      message: 'L’adresse existe déjà dans les accès autorisés.',
      status: 'error',
    });
    expect(refreshMock).not.toHaveBeenCalled();
  });
});
