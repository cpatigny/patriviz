import { describe, expect, it } from '@jest/globals';

import { createAuthCallbacks, createAuthEvents } from './config';

describe('consented signup lifecycle hook', () => {
  it('records only actual newly persisted users, never returning sign-ins', async () => {
    const recorded: string[] = [];
    const events = createAuthEvents({
      recordNewUserSignup: async (id: string) => {
        recorded.push(id);
      },
    });
    await events.signIn({ user: { id: 'returning' }, isNewUser: false });
    await events.signIn({ user: { id: 'new' }, isNewUser: true });
    expect(recorded).toEqual(['new']);
  });
  it('does not fail sign-in when optional analytics persistence fails', async () => {
    const events = createAuthEvents({
      recordNewUserSignup: async () => {
        throw new Error('Unavailable');
      },
    });
    await expect(
      events.signIn({ user: { id: 'new' }, isNewUser: true }),
    ).resolves.toBeUndefined();
  });
});

describe('auth callbacks', () => {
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
