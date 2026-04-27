import { describe, expect, it, jest } from '@jest/globals';

import {
  CREATE_ALLOWLIST_ENTRY_ERRORS,
  createAllowlistEntry,
  isValidAllowlistEmail,
  normalizeAllowlistEmail,
  normalizeAllowlistNote,
} from './allowlist-admin';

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
    const findAllowlistEntryByEmail = jest.fn();
    const createAllowlistEntrySpy = jest.fn();

    await expect(
      createAllowlistEntry(
        {
          createAllowlistEntry: createAllowlistEntrySpy,
          deleteAllowlistEntryById: jest.fn(),
          findAllowlistEntryByEmail,
          findAllowlistEntryById: jest.fn(),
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
    const createAllowlistEntrySpy = jest.fn();

    await expect(
      createAllowlistEntry(
        {
          createAllowlistEntry: createAllowlistEntrySpy,
          deleteAllowlistEntryById: jest.fn(),
          findAllowlistEntryByEmail: jest
            .fn()
            .mockResolvedValue({ id: 'existing' }),
          findAllowlistEntryById: jest.fn(),
        },
        { email: 'owner@example.com' },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.duplicate,
    });

    expect(createAllowlistEntrySpy).not.toHaveBeenCalled();
  });
});
