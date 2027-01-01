import { describe, expect, it } from '@jest/globals';

import { createAuthCallbacks, createAuthEvents } from './config';

describe('sign-in lifecycle hook', () => {
  it('does not create product analytics records on sign-in', async () => {
    const events = createAuthEvents({});
    await expect(
      events.signIn({ user: { id: 'new', email: 'guest@example.com' } }),
    ).resolves.toBeUndefined();
  });
});

describe('auth callbacks', () => {
  it('rejects a Google account that was not invited before persistence', async () => {
    const callbacks = createAuthCallbacks({
      isAllowedGoogleEmail: async (email: string) =>
        email === 'owner@example.com',
    });

    await expect(
      callbacks.signIn(googleIdentity('outsider@example.com')),
    ).resolves.toBe('/?error=AccessDenied');
    await expect(
      callbacks.signIn(googleIdentity('owner@example.com')),
    ).resolves.toBe(true);
  });

  it('binds the persisted address to verified claims and the provider identity', async () => {
    const callbacks = createAuthCallbacks({
      isAllowedGoogleEmail: async () => true,
    });
    const valid = googleIdentity('owner@example.com');
    for (const context of [
      { user: valid.user },
      { ...valid, profile: { ...valid.profile, email_verified: false } },
      { ...valid, profile: { ...valid.profile, email: 'renamed@example.com' } },
      { ...valid, profile: { ...valid.profile, sub: 'different-account' } },
      { ...valid, account: { ...valid.account, provider: 'other' } },
    ]) {
      await expect(callbacks.signIn(context)).resolves.toBe(
        '/?error=AccessDenied',
      );
    }
    await expect(
      callbacks.signIn({
        ...valid,
        profile: { ...valid.profile, email: 'OWNER@EXAMPLE.COM' },
      }),
    ).resolves.toBe(true);
  });

  it('copies the persisted user id into the database session', async () => {
    const callbacks = createAuthCallbacks();

    await expect(
      callbacks.session({
        session: {
          expires: '2026-01-01T00:00:00.000Z',
          user: {
            email: 'user@example.test',
            name: 'User',
          },
        },
        user: {
          id: 'user-id',
        },
      }),
    ).resolves.toMatchObject({
      user: {
        email: 'user@example.test',
        id: 'user-id',
      },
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
