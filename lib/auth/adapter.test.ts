import { describe, expect, it, jest } from '@jest/globals';
import type { Adapter, AdapterUser } from '@auth/core/adapters';

import { createProfiledAuthAdapter } from '@/lib/auth/profiled-adapter';

describe('createProfiledAuthAdapter', () => {
  it('overrides createUser to persist a linked profile payload', async () => {
    type PersistProfiledUser = Parameters<typeof createProfiledAuthAdapter>[1];
    const createUserSpy = jest.fn() as jest.MockedFunction<PersistProfiledUser>;
    createUserSpy.mockResolvedValue({
      id: 'created-user-id',
      email: 'owner@example.com',
      emailVerified: null,
      name: 'Owner',
      image: null,
    });
    const deleteSession: NonNullable<Adapter['deleteSession']> = jest.fn(
      async () => null,
    );
    const baseAdapter: Adapter = {
      deleteSession,
    };
    const adapter = createProfiledAuthAdapter(baseAdapter, createUserSpy);
    const authUser: AdapterUser = {
      id: 'google-user-id',
      email: 'owner@example.com',
      emailVerified: null,
      name: 'Owner',
      image: null,
    };

    const createdUser = await adapter.createUser!(authUser);

    expect(createUserSpy).toHaveBeenCalledWith({
      email: 'owner@example.com',
      emailVerified: null,
      image: null,
      name: 'Owner',
      profile: {
        create: {
          displayName: 'Owner',
          taxCapitalLossCarryforwardAmount: null,
          taxCapitalLossCarryforwardTaxYear: null,
          taxHouseholdStatus: null,
          taxMarginalIncomeRate: null,
        },
      },
    });
    expect(createdUser).toMatchObject({
      id: 'created-user-id',
      email: 'owner@example.com',
    });
    expect(adapter.deleteSession).toBe(deleteSession);
  });
});
