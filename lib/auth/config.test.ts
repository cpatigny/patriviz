import { describe, expect, it } from '@jest/globals';

import { createAuthCallbacks } from './config';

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
