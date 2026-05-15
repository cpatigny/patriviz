/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  ACCESS_DENIED_REDIRECT,
  DEFAULT_ADMIN_ROLE,
  DEFAULT_USER_ROLE,
  getAllowlistedSignInResult,
  syncBootstrapAdminRole,
} from '@/lib/auth/allowlist';
import {
  CREATE_ALLOWLIST_ENTRY_ERRORS,
  createAllowlistEntry,
  REMOVE_ALLOWLIST_ENTRY_ERRORS,
  removeAllowlistEntry,
} from '@/lib/auth/allowlist-admin';
import { createAllowlistAdminDb } from '@/tests/support/test-auth-db';
import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';

import {
  countUsersByEmail,
  countAllowedUsersByEmail,
  createAllowlistReader,
  disconnectTestDb,
  getAllowedUserNoteByEmail,
  getUserProfileLinkByEmail,
  getUserRoleByEmail,
  resetTestAuthState,
  seedAllowedUser,
  seedAuthenticatedSession,
  seedUser,
} from '../support/test-auth-db';

describe('allowlist auth integration', () => {
  const adminEmail = 'owner@example.com';
  const callbacks = createAuthCallbacks(createAllowlistReader(), {
    adminEmail,
  });
  const events = createAuthEvents(createAllowlistReader(), { adminEmail });

  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('allows an email present in AllowedUser', async () => {
    await seedAllowedUser('brother@example.com', 'Family access');

    await expect(
      getAllowlistedSignInResult(
        createAllowlistReader().findAllowedUserByEmail,
        createAllowlistReader().findAuthUserByEmail,
        'Brother@example.com',
      ),
    ).resolves.toBe(true);
  });

  it('denies a non-allowlisted email without creating a user row', async () => {
    await expect(
      getAllowlistedSignInResult(
        createAllowlistReader().findAllowedUserByEmail,
        createAllowlistReader().findAuthUserByEmail,
        'outsider@example.com',
      ),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    await expect(countUsersByEmail('outsider@example.com')).resolves.toBe(0);
  });

  it('allows the bootstrap admin email and promotes its User role to ADMIN', async () => {
    await expect(
      getAllowlistedSignInResult(
        createAllowlistReader().findAllowedUserByEmail,
        createAllowlistReader().findAuthUserByEmail,
        adminEmail,
        adminEmail,
      ),
    ).resolves.toBe(true);

    await seedAuthenticatedSession({
      email: adminEmail,
      name: 'Owner',
    });

    await expect(
      syncBootstrapAdminRole(
        createAllowlistReader().updateUserRoleByEmail,
        createAllowlistReader().upsertAllowedUserByEmail,
        adminEmail,
        adminEmail,
      ),
    ).resolves.toBe(true);
    await expect(getUserRoleByEmail(adminEmail)).resolves.toBe(
      DEFAULT_ADMIN_ROLE,
    );
    await expect(countAllowedUsersByEmail(adminEmail)).resolves.toBe(1);
  });

  it('denies the bootstrap admin email when its user already exists outside the allowlist', async () => {
    await seedUser({ email: adminEmail, name: 'Owner' });

    await expect(
      getAllowlistedSignInResult(
        createAllowlistReader().findAllowedUserByEmail,
        createAllowlistReader().findAuthUserByEmail,
        adminEmail,
        adminEmail,
      ),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
  });

  it('auth config signIn callback allows an allowlisted email', async () => {
    await seedAllowedUser('brother@example.com', 'Family access');

    await expect(
      callbacks.signIn({
        user: { email: 'brother@example.com' },
      }),
    ).resolves.toBe(true);
  });

  it('auth config signIn callback denies a non-allowlisted email', async () => {
    await expect(
      callbacks.signIn({
        user: { email: 'outsider@example.com' },
      }),
    ).resolves.toBe(ACCESS_DENIED_REDIRECT);
    await expect(countUsersByEmail('outsider@example.com')).resolves.toBe(0);
  });

  it('auth config events.signIn promotes the bootstrap admin to ADMIN', async () => {
    await seedUser({ email: adminEmail, name: 'Owner' });

    await events.signIn({
      user: { email: adminEmail },
    });

    await expect(getUserRoleByEmail(adminEmail)).resolves.toBe(
      DEFAULT_ADMIN_ROLE,
    );
  });

  it('auth config events.signIn keeps allowlisted non-admin users as USER', async () => {
    const email = 'brother@example.com';
    await seedAllowedUser(email, 'Family access');
    await seedUser({ email, name: 'Brother' });

    await events.signIn({
      user: { email },
    });

    await expect(getUserRoleByEmail(email)).resolves.toBe(DEFAULT_USER_ROLE);
  });

  it('stores persisted auth users with a required linked profile row', async () => {
    await seedUser({
      email: 'owner@example.com',
      name: 'Owner',
    });

    await expect(
      getUserProfileLinkByEmail('owner@example.com'),
    ).resolves.toEqual({
      userId: expect.any(String),
      profileDisplayName: 'Owner',
      profileId: expect.any(String),
    });
  });

  it('creates a normalized allowlist entry from admin form data', async () => {
    await expect(
      createAllowlistEntry(createAllowlistAdminDb(), {
        email: ' Brother@Example.com ',
        note: '  Famille  ',
      }),
    ).resolves.toMatchObject({
      ok: true,
      entry: {
        email: 'brother@example.com',
        note: 'Famille',
      },
    });

    await expect(countAllowedUsersByEmail('brother@example.com')).resolves.toBe(
      1,
    );
    await expect(
      getAllowedUserNoteByEmail('brother@example.com'),
    ).resolves.toBe('Famille');
  });

  it('rejects duplicate allowlist entries', async () => {
    await seedAllowedUser('brother@example.com', 'Famille');

    await expect(
      createAllowlistEntry(createAllowlistAdminDb(), {
        email: 'Brother@example.com',
      }),
    ).resolves.toEqual({
      ok: false,
      code: CREATE_ALLOWLIST_ENTRY_ERRORS.duplicate,
    });

    await expect(countAllowedUsersByEmail('brother@example.com')).resolves.toBe(
      1,
    );
  });

  it('removes an existing allowlist entry by id', async () => {
    const seededEntry = await seedAllowedUser('brother@example.com', 'Famille');

    await expect(
      removeAllowlistEntry(createAllowlistAdminDb(), {
        id: seededEntry.id,
      }),
    ).resolves.toEqual({
      ok: true,
      entry: {
        id: seededEntry.id,
        email: 'brother@example.com',
      },
    });

    await expect(countAllowedUsersByEmail('brother@example.com')).resolves.toBe(
      0,
    );
  });

  it('keeps the current admin allowlist entry during removal', async () => {
    const seededEntry = await seedAllowedUser(adminEmail, 'Owner access');

    await expect(
      removeAllowlistEntry(createAllowlistAdminDb(), {
        currentAdminEmail: ' Owner@Example.com ',
        id: seededEntry.id,
      }),
    ).resolves.toEqual({
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_ERRORS.selfRemoval,
    });

    await expect(countAllowedUsersByEmail(adminEmail)).resolves.toBe(1);
  });

  it('reports when an allowlist entry is already missing during removal', async () => {
    await expect(
      removeAllowlistEntry(createAllowlistAdminDb(), {
        id: 'missing-entry',
      }),
    ).resolves.toEqual({
      ok: false,
      code: REMOVE_ALLOWLIST_ENTRY_ERRORS.notFound,
    });
  });
});
