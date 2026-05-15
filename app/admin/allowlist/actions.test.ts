/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { UserRole } from '@/lib/types/auth';

import type {
  AddAllowlistEntryState,
  RemoveAllowlistEntryState,
} from './actions';

type AuthSession = { user?: { email?: string | null } } | null;
type AuthMock = () => Promise<AuthSession>;
type RequireAdminAccessMock = (email?: string | null) => Promise<UserRole>;
type CreateAllowlistRepositoryResult =
  | { ok: false; code: string }
  | { ok: true; entry: { email: string } };
type CreatePrismaAllowlistEntryMock = (input: {
  email?: string | null;
  note?: string | null;
}) => Promise<CreateAllowlistRepositoryResult>;
type RemoveAllowlistRepositoryResult =
  | { ok: false; code: string }
  | { ok: true; entry: { email: string } };
type RemovePrismaAllowlistEntryMock = (input: {
  currentAdminEmail?: string | null;
  id?: string | null;
}) => Promise<RemoveAllowlistRepositoryResult>;

const authMock = jest.fn() as jest.MockedFunction<AuthMock>;
const requireAdminAccessMock =
  jest.fn() as jest.MockedFunction<RequireAdminAccessMock>;
const createPrismaAllowlistEntryMock =
  jest.fn() as jest.MockedFunction<CreatePrismaAllowlistEntryMock>;
const removePrismaAllowlistEntryMock =
  jest.fn() as jest.MockedFunction<RemovePrismaAllowlistEntryMock>;

jest.mock('@/auth', () => ({
  auth: authMock,
}));

jest.mock('@/lib/auth/admin-runtime', () => ({
  requireAdminAccess: requireAdminAccessMock,
}));

jest.mock('@/lib/auth/allowlist-admin', () => ({
  CREATE_ALLOWLIST_ENTRY_ERRORS: {
    duplicate: 'duplicate',
    invalidEmail: 'invalid_email',
  },
  REMOVE_ALLOWLIST_ENTRY_ERRORS: {
    notFound: 'not_found',
    selfRemoval: 'self_removal',
  },
}));

jest.mock('@/lib/auth/allowlist-admin-repository', () => ({
  createPrismaAllowlistEntry: createPrismaAllowlistEntryMock,
  removePrismaAllowlistEntry: removePrismaAllowlistEntryMock,
}));

describe('allowlist admin actions', () => {
  const initialAddState: AddAllowlistEntryState = {
    emailError: null,
    focusField: null,
    message: null,
    status: 'idle',
  };

  const initialRemoveState: RemoveAllowlistEntryState = {
    message: null,
    status: 'idle',
  };

  beforeEach(() => {
    authMock.mockReset();
    requireAdminAccessMock.mockReset();
    createPrismaAllowlistEntryMock.mockReset();
    removePrismaAllowlistEntryMock.mockReset();
  });

  it('blocks direct add submissions from non-admin sessions before any write', async () => {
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
      addAllowlistEntryAction(initialAddState, formData),
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(requireAdminAccessMock).toHaveBeenCalledWith('brother@example.com');
    expect(createPrismaAllowlistEntryMock).not.toHaveBeenCalled();
  });

  it('returns an email-focused duplicate error state', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'owner@example.com',
      },
    });
    requireAdminAccessMock.mockResolvedValue('ADMIN');
    createPrismaAllowlistEntryMock.mockResolvedValue({
      ok: false,
      code: 'duplicate',
    });

    const { addAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('email', 'owner@example.com');

    await expect(
      addAllowlistEntryAction(initialAddState, formData),
    ).resolves.toEqual({
      emailError: 'Cette adresse est déjà présente dans la liste',
      focusField: 'email',
      message: 'Cette adresse existe déjà dans les accès autorisés',
      status: 'error',
    });
  });

  it('returns a schema validation error when the note is too long', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'owner@example.com',
      },
    });
    requireAdminAccessMock.mockResolvedValue('ADMIN');

    const { addAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('email', 'owner@example.com');
    formData.set('note', 'a'.repeat(501));

    await expect(
      addAllowlistEntryAction(initialAddState, formData),
    ).resolves.toEqual({
      emailError: null,
      focusField: null,
      message: 'La note dépasse 500 caractères',
      status: 'error',
    });

    expect(createPrismaAllowlistEntryMock).not.toHaveBeenCalled();
  });

  it('returns a success state after creating an allowlist entry', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'owner@example.com',
      },
    });
    requireAdminAccessMock.mockResolvedValue('ADMIN');
    createPrismaAllowlistEntryMock.mockResolvedValue({
      ok: true,
      entry: {
        email: 'brother@example.com',
      },
    });

    const { addAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('email', 'Brother@example.com');
    formData.set('note', 'Famille');

    await expect(
      addAllowlistEntryAction(initialAddState, formData),
    ).resolves.toEqual({
      emailError: null,
      focusField: null,
      message: 'Adresse ajoutée : brother@example.com.',
      status: 'success',
    });
    expect(createPrismaAllowlistEntryMock).toHaveBeenCalledWith({
      email: 'Brother@example.com',
      note: 'Famille',
    });
  });

  it('blocks direct remove submissions from non-admin sessions before any delete', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'brother@example.com',
      },
    });
    requireAdminAccessMock.mockRejectedValue(new Error('NEXT_REDIRECT'));

    const { removeAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('entryId', 'entry-1');

    await expect(
      removeAllowlistEntryAction(initialRemoveState, formData),
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(requireAdminAccessMock).toHaveBeenCalledWith('brother@example.com');
    expect(removePrismaAllowlistEntryMock).not.toHaveBeenCalled();
  });

  it('returns a remove error state when the entry no longer exists', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'owner@example.com',
      },
    });
    requireAdminAccessMock.mockResolvedValue('ADMIN');
    removePrismaAllowlistEntryMock.mockResolvedValue({
      ok: false,
      code: 'not_found',
    });

    const { removeAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('entryId', 'missing-entry');

    await expect(
      removeAllowlistEntryAction(initialRemoveState, formData),
    ).resolves.toEqual({
      message: 'Cette adresse n’est plus présente dans les accès autorisés',
      status: 'error',
    });
  });

  it('returns a dedicated error when an admin tries to remove their own allowlist entry', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'owner@example.com',
      },
    });
    requireAdminAccessMock.mockResolvedValue('ADMIN');
    removePrismaAllowlistEntryMock.mockResolvedValue({
      ok: false,
      code: 'self_removal',
    });

    const { removeAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('entryId', 'owner-entry');

    await expect(
      removeAllowlistEntryAction(initialRemoveState, formData),
    ).resolves.toEqual({
      message: 'Vous ne pouvez pas retirer votre propre accès autorisé',
      status: 'error',
    });
    expect(removePrismaAllowlistEntryMock).toHaveBeenCalledWith({
      currentAdminEmail: 'owner@example.com',
      id: 'owner-entry',
    });
  });

  it('returns a success state after removing an allowlist entry', async () => {
    authMock.mockResolvedValue({
      user: {
        email: 'owner@example.com',
      },
    });
    requireAdminAccessMock.mockResolvedValue('ADMIN');
    removePrismaAllowlistEntryMock.mockResolvedValue({
      ok: true,
      entry: {
        email: 'brother@example.com',
      },
    });

    const { removeAllowlistEntryAction } = await import('./actions');
    const formData = new FormData();
    formData.set('entryId', 'entry-1');

    await expect(
      removeAllowlistEntryAction(initialRemoveState, formData),
    ).resolves.toEqual({
      message: 'Adresse retirée : brother@example.com.',
      status: 'success',
    });
    expect(removePrismaAllowlistEntryMock).toHaveBeenCalledWith({
      currentAdminEmail: 'owner@example.com',
      id: 'entry-1',
    });
  });
});
