/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  DEFAULT_ADMIN_ROLE,
  DEFAULT_OWNER_ROLE,
  DEFAULT_USER_ROLE,
  getPublicSignInResult,
  syncBootstrapAdminRole,
} from '@/lib/auth/sign-in-policy';
import { createAuthCallbacks, createAuthEvents } from '@/lib/auth/config';
import { USER_STATUSES } from '@/lib/constants/auth';

import {
  createAuthPolicyTestDb,
  disconnectTestDb,
  getUserProfileLinkByEmail,
  getUserRoleByEmail,
  resetTestAuthState,
  seedAuthenticatedSession,
  seedUser,
} from '../support/test-auth-db';

describe('public auth integration', () => {
  const adminEmail = 'owner@example.com';
  const authPolicyTestDb = createAuthPolicyTestDb();
  const callbacks = createAuthCallbacks(authPolicyTestDb);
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

    await seedAuthenticatedSession({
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

  it('auth config signIn callback allows any email', async () => {
    await expect(
      callbacks.signIn({
        user: { email: 'brother@example.com' },
      }),
    ).resolves.toBe(true);
    await expect(
      callbacks.signIn({
        user: { email: 'outsider@example.com' },
      }),
    ).resolves.toBe(true);
  });

  it('auth config signIn callback rejects banned users', async () => {
    await seedUser({
      email: 'banned@example.com',
      name: 'Banned',
      status: USER_STATUSES.banned,
    });

    await expect(
      callbacks.signIn({
        user: { email: 'banned@example.com' },
      }),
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

  it('auth config events.signIn does not create a second owner when ADMIN_EMAIL changes', async () => {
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
      DEFAULT_ADMIN_ROLE,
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
