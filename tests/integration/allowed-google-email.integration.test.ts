/** @jest-environment node */

import '../../scripts/load-test-env.mjs';

import { afterAll, beforeEach, describe, expect, it } from '@jest/globals';

import {
  addAllowedGoogleEmail,
  listAllowedGoogleEmails,
  removeAllowedGoogleEmail,
  updateAllowedGoogleEmail,
} from '@/lib/auth/allowed-google-email-repository';
import { prisma } from '@/lib/prisma';
import {
  disconnectTestDb,
  pool,
  resetTestAuthState,
  seedAuthenticatedSession,
  seedUser,
} from '../support/test-auth-db';

jest.mock('server-only', () => ({}));

describe('allowed Google emails', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await disconnectTestDb();
  });

  it('starts with only the protected configured owner', async () => {
    await seedUser({ email: 'old@example.com' });
    await expect(listAllowedGoogleEmails('owner@example.com')).resolves.toEqual(
      [expect.objectContaining({ email: 'owner@example.com', isOwner: true })],
    );
  });

  it('normalizes invitations and rejects a duplicate address', async () => {
    const owner = await seedUser({ email: 'owner@example.com', role: 'OWNER' });
    await addAllowedGoogleEmail(' FRIEND@EXAMPLE.COM ', owner.id);
    await expect(
      addAllowedGoogleEmail('friend@example.com', owner.id),
    ).rejects.toThrow();
    const entries = await listAllowedGoogleEmails('owner@example.com');
    expect(
      entries.filter((entry) => entry.email === 'friend@example.com'),
    ).toHaveLength(1);
  });

  it('revokes a signed-in email when its invitation is removed', async () => {
    const owner = await seedUser({ email: 'owner@example.com', role: 'OWNER' });
    const guest = await seedAuthenticatedSession({
      email: 'guest@example.com',
      skipInvitation: true,
    });
    const record = await addAllowedGoogleEmail('guest@example.com', owner.id);

    expect(record.email).toBe('guest@example.com');
    await removeAllowedGoogleEmail(record.id);
    const sessions = await pool.query(
      'SELECT "id" FROM "Session" WHERE "userId" = $1',
      [guest.user.id],
    );
    expect(sessions.rowCount).toBe(0);
  });

  it('revokes the old address on correction', async () => {
    const owner = await seedUser({ email: 'owner@example.com', role: 'OWNER' });
    const guest = await seedAuthenticatedSession({
      email: 'old@example.com',
      skipInvitation: true,
    });
    const record = await addAllowedGoogleEmail('old@example.com', owner.id);

    await updateAllowedGoogleEmail(record.id, 'new@example.com', owner.id);
    const sessions = await pool.query(
      'SELECT "id" FROM "Session" WHERE "userId" = $1',
      [guest.user.id],
    );
    expect(sessions.rowCount).toBe(0);
    await expect(listAllowedGoogleEmails('owner@example.com')).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ email: 'new@example.com' }),
      ]),
    );
  });
});
