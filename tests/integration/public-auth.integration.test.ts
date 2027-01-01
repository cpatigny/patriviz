/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  DEFAULT_OWNER_ROLE,
  DEFAULT_USER_ROLE,
  getPublicSignInResult,
  syncBootstrapAdminRole,
} from '@/lib/auth/sign-in-policy';
import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';
import { resolveAllowedGoogleEmail } from '@/lib/auth/allowed-google-email';
import { USER_STATUSES } from '@/lib/constants/auth';

import {
  createAuthPolicyTestDb,
  disconnectTestDb,
  getUserProfileLinkByEmail,
  getUserRoleByEmail,
  pool,
  resetTestAuthState,
  seedUser,
} from '../support/test-auth-db';

describe('public auth integration', () => {
  const adminEmail = 'owner@example.com';
  const authPolicyTestDb = createAuthPolicyTestDb();
  const callbacks = createAuthCallbacks({
    ...authPolicyTestDb,
    isAllowedGoogleEmail: (email: string) =>
      resolveAllowedGoogleEmail(email, adminEmail, async (normalized) =>
        Boolean(
          (
            await pool.query(
              'SELECT 1 FROM "AllowedGoogleEmail" WHERE "email" = $1',
              [normalized],
            )
          ).rowCount,
        ),
      ),
  });
  const events = createAuthEvents(createAuthPolicyTestDb(), { adminEmail });

  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('allows any Google account that provides an email', () => {
    expect(getPublicSignInResult('Brother@example.com')).toBe(true);
    expect(getPublicSignInResult('outsider@example.com')).toBe(true);
  });

  it('allows the bootstrap admin email and promotes its User role to OWNER when no owner exists', async () => {
    expect(getPublicSignInResult(adminEmail)).toBe(true);

    await seedUser({
      email: adminEmail,
      name: 'Owner',
    });

    await expect(
      syncBootstrapAdminRole(
        createAuthPolicyTestDb().updateUserRoleByEmail,
        adminEmail,
        adminEmail,
      ),
    ).resolves.toBe(true);
    await expect(getUserRoleByEmail(adminEmail)).resolves.toBe(
      DEFAULT_OWNER_ROLE,
    );
  });

  it('auth config signIn callback allows the owner and only invited emails', async () => {
    await pool.query(
      'INSERT INTO "AllowedGoogleEmail" ("id", "email", "createdByUserId", "updatedByUserId", "createdAt", "updatedAt") VALUES (gen_random_uuid(), $1, $2, $2, NOW(), NOW())',
      ['brother@example.com', 'owner-test'],
    );
    await expect(
      callbacks.signIn(googleIdentity('brother@example.com')),
    ).resolves.toBe(true);
    await expect(
      callbacks.signIn(googleIdentity('outsider@example.com')),
    ).resolves.toBe('/?error=AccessDenied');
    await expect(callbacks.signIn(googleIdentity(adminEmail))).resolves.toBe(
      true,
    );
  });

  it('auth config signIn callback rejects banned users', async () => {
    await pool.query(
      'INSERT INTO "AllowedGoogleEmail" ("id", "email", "createdByUserId", "updatedByUserId", "createdAt", "updatedAt") VALUES (gen_random_uuid(), $1, $2, $2, NOW(), NOW())',
      ['banned@example.com', 'owner-test'],
    );
    await seedUser({
      email: 'banned@example.com',
      name: 'Banned',
      status: USER_STATUSES.banned,
    });

    await expect(
      callbacks.signIn(googleIdentity('banned@example.com')),
    ).resolves.toBe('/auth/error?error=AccountBanned');
  });

  it('auth config events.signIn promotes the first bootstrap admin to OWNER', async () => {
    await seedUser({ email: adminEmail, name: 'Owner' });

    await events.signIn({
      user: { email: adminEmail },
    });

    await expect(getUserRoleByEmail(adminEmail)).resolves.toBe(
      DEFAULT_OWNER_ROLE,
    );
  });

  it('auth config events.signIn keeps the existing bootstrap owner as OWNER on later logins', async () => {
    await seedUser({
      email: adminEmail,
      name: 'Owner',
      role: DEFAULT_OWNER_ROLE,
    });

    await events.signIn({
      user: { email: adminEmail },
    });

    await expect(getUserRoleByEmail(adminEmail)).resolves.toBe(
      DEFAULT_OWNER_ROLE,
    );
  });

  it('auth config events.signIn promotes configured owner despite a historical owner', async () => {
    await seedUser({
      email: 'existing-owner@example.com',
      name: 'Owner',
      role: DEFAULT_OWNER_ROLE,
    });
    await seedUser({ email: adminEmail, name: 'New Admin' });

    await events.signIn({
      user: { email: adminEmail },
    });

    await expect(getUserRoleByEmail(adminEmail)).resolves.toBe(
      DEFAULT_OWNER_ROLE,
    );
  });

  it('auth config events.signIn keeps regular non-admin users as USER', async () => {
    const email = 'brother@example.com';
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
});

/** Build the raw identity callback shape supplied by the Google provider. */
function googleIdentity(email: string) {
  return {
    user: { email },
    account: { provider: 'google', providerAccountId: 'google-id' },
    profile: { email, email_verified: true, sub: 'google-id' },
  };
}
