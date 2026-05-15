import { describe, expect, it, jest } from '@jest/globals';

import {
  CREATE_ALLOWLIST_ENTRY_ERRORS,
  REMOVE_ALLOWLIST_ENTRY_ERRORS,
  createAllowlistEntry,
  isValidAllowlistEmail,
  normalizeAllowlistEmail,
  normalizeAllowlistNote,
  removeAllowlistEntry,
} from './allowlist-admin';

type AllowlistRepository = Parameters<typeof createAllowlistEntry>[0];

describe('allowlist admin helpers', () => {
  it('normalizes admin emails before storing them', () => {
    expect(normalizeAllowlistEmail(' Owner@Example.com ')).toBe(
      'owner@example.com',
    );
  });

  it('normalizes empty notes to null', () => {
    expect(normalizeAllowlistNote('   ')).toBeNull();
  });

  it('validates expected e-mail formats', () => {
    expect(isValidAllowlistEmail('owner@example.com')).toBe(true);
    expect(isValidAllowlistEmail('owner@example')).toBe(false);
  });

  it('rejects invalid emails before touching the database', async () => {
    const findAllowlistEntryByEmail = jest.fn() as jest.MockedFunction<
      AllowlistRepository['findAllowlistEntryByEmail']
    >;
    const createAllowlistEntrySpy = jest.fn() as jest.MockedFunction<
      AllowlistRepository['createAllowlistEntry']
    >;
    const deleteAllowlistEntryById = jest.fn() as jest.MockedFunction<
      AllowlistRepository['deleteAllowlistEntryById']
    >;
    const findAllowlistEntryById = jest.fn() as jest.MockedFunction<
      AllowlistRepository['findAllowlistEntryById']
    >;

    await expect(
      createAllowlistEntry(
        {
          createAllowlistEntry: createAllowlistEntrySpy,
          deleteAllowlistEntryById,
          findAllowlistEntryByEmail,
          findAllowlistEntryById,
        },
        { email: 'not-an-email' },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.invalidEmail,
    });

    expect(findAllowlistEntryByEmail).not.toHaveBeenCalled();
    expect(createAllowlistEntrySpy).not.toHaveBeenCalled();
  });

  it('rejects duplicate emails before creating a new row', async () => {
    const createAllowlistEntrySpy = jest.fn() as jest.MockedFunction<
      AllowlistRepository['createAllowlistEntry']
    >;
    const findAllowlistEntryByEmail = jest.fn() as jest.MockedFunction<
      AllowlistRepository['findAllowlistEntryByEmail']
    >;
    const deleteAllowlistEntryById = jest.fn() as jest.MockedFunction<
      AllowlistRepository['deleteAllowlistEntryById']
    >;
    const findAllowlistEntryById = jest.fn() as jest.MockedFunction<
      AllowlistRepository['findAllowlistEntryById']
    >;
    findAllowlistEntryByEmail.mockResolvedValue({ id: 'existing' });

    await expect(
      createAllowlistEntry(
        {
          createAllowlistEntry: createAllowlistEntrySpy,
          deleteAllowlistEntryById,
          findAllowlistEntryByEmail,
          findAllowlistEntryById,
        },
        { email: 'owner@example.com' },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.duplicate,
    });

    expect(createAllowlistEntrySpy).not.toHaveBeenCalled();
  });

  it('rejects removing the current admin allowlist entry', async () => {
    const createAllowlistEntrySpy = jest.fn() as jest.MockedFunction<
      AllowlistRepository['createAllowlistEntry']
    >;
    const findAllowlistEntryByEmail = jest.fn() as jest.MockedFunction<
      AllowlistRepository['findAllowlistEntryByEmail']
    >;
    const deleteAllowlistEntryById = jest.fn() as jest.MockedFunction<
      AllowlistRepository['deleteAllowlistEntryById']
    >;
    const findAllowlistEntryById = jest.fn() as jest.MockedFunction<
      AllowlistRepository['findAllowlistEntryById']
    >;
    findAllowlistEntryById.mockResolvedValue({
      email: 'owner@example.com',
      id: 'owner-entry',
    });

    await expect(
      removeAllowlistEntry(
        {
          createAllowlistEntry: createAllowlistEntrySpy,
          deleteAllowlistEntryById,
          findAllowlistEntryByEmail,
          findAllowlistEntryById,
        },
        {
          currentAdminEmail: ' Owner@Example.com ',
          id: 'owner-entry',
        },
      ),
    ).resolves.toEqual({
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_ERRORS.selfRemoval,
    });

    expect(deleteAllowlistEntryById).not.toHaveBeenCalled();
  });
});
