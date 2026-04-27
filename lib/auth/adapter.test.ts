import { describe, expect, it, jest } from '@jest/globals';
import type { AdapterUser } from '@auth/core/adapters';

import { createProfiledAuthAdapter } from '@/lib/auth/profiled-adapter';

describe('createProfiledAuthAdapter', () => {
  it('overrides createUser to persist a linked profile payload', async () => {
    const createUserSpy = jest.fn().mockResolvedValue({
      id: 'created-user-id',
      email: 'owner@example.com',
      emailVerified: null,
      name: 'Owner',
      image: null,
    });
    const baseAdapter = {
      deleteSession: jest.fn(),
    };
    const prisma = {
      user: {
        create: createUserSpy,
      },
    };
    const adapter = createProfiledAuthAdapter(baseAdapter, prisma);
    const authUser: AdapterUser = {
      id: 'google-user-id',
      email: 'owner@example.com',
      emailVerified: null,
      name: 'Owner',
      image: null,
    };

    const createdUser = await adapter.createUser!(authUser);

    expect(createUserSpy).toHaveBeenCalledWith({
      data: {
        email: 'owner@example.com',
        emailVerified: null,
        image: null,
        name: 'Owner',
        profile: {
          create: {
            displayName: 'Owner',
          },
        },
      },
    });
    expect(createdUser).toMatchObject({
      id: 'created-user-id',
      email: 'owner@example.com',
    });
    expect(adapter.deleteSession).toBe(baseAdapter.deleteSession);
  });
});
