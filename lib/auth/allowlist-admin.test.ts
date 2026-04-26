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
    const findUnique = jest.fn();
    const create = jest.fn();

    await expect(
      createAllowlistEntry(
        {
          allowedUser: {
            findUnique,
            create,
          },
        },
        { email: 'not-an-email' },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.invalidEmail,
    });

    expect(findUnique).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects duplicate emails before creating a new row', async () => {
    const create = jest.fn();

    await expect(
      createAllowlistEntry(
        {
          allowedUser: {
            findUnique: jest.fn().mockResolvedValue({ id: 'existing' }),
            create,
          },
        },
        { email: 'owner@example.com' },
      ),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.duplicate,
    });

    expect(create).not.toHaveBeenCalled();
  });
});
