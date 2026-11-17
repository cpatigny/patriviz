import { describe, expect, it, jest } from '@jest/globals';
import type { Adapter, AdapterAccount, AdapterUser } from '@auth/core/adapters';

import { createProfiledAuthAdapter } from '@/lib/auth/profiled-adapter';

describe('createProfiledAuthAdapter', () => {
  it('treats an orphaned session without a user as unauthenticated', async () => {
    const isAllowed = jest.fn(async () => true);
    const adapter = createProfiledAuthAdapter(
      {
        getSessionAndUser: jest.fn(
          async () => ({ session: {}, user: null }) as never,
        ),
      },
      jest.fn() as never,
      isAllowed,
    );

    await expect(adapter.getSessionAndUser!('token')).resolves.toBeNull();
    expect(isAllowed).not.toHaveBeenCalled();
  });

  it('hides a persisted session as soon as its email loses invitation access', async () => {
    const getSessionAndUser = jest.fn(async () => ({
      session: {
        expires: new Date('2027-01-01'),
        id: 'session-1',
        sessionToken: 'token',
        userId: 'user-1',
      },
      user: {
        email: 'removed@example.com',
        emailVerified: null,
        id: 'user-1',
      },
    }));
    const isAllowed = jest.fn(async (email: string | null | undefined) => {
      void email;
      return false;
    });
    const adapter = createProfiledAuthAdapter(
      { getSessionAndUser },
      jest.fn() as never,
      isAllowed,
    );

    await expect(adapter.getSessionAndUser!('token')).resolves.toBeNull();
    expect(isAllowed).toHaveBeenCalledWith('removed@example.com');
  });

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

  it('strips OAuth bearer tokens before linking provider accounts', async () => {
    const createUserSpy = jest.fn() as jest.MockedFunction<
      Parameters<typeof createProfiledAuthAdapter>[1]
    >;
    const linkAccount = jest.fn(
      async (linkedAccount: AdapterAccount) => linkedAccount,
    );
    const baseAdapter: Adapter = {
      linkAccount,
    };
    const adapter = createProfiledAuthAdapter(baseAdapter, createUserSpy);
    const account: AdapterAccount = {
      access_token: 'access-token',
      expires_at: 1_800_000_000,
      id_token: 'id-token',
      provider: 'google',
      providerAccountId: 'google-owner-id',
      refresh_token: 'refresh-token',
      scope: 'openid email profile',
      token_type: 'bearer',
      type: 'oauth',
      userId: 'user-id',
    };

    await adapter.linkAccount!(account);

    expect(linkAccount).toHaveBeenCalledTimes(1);
    expect(linkAccount.mock.calls[0]?.[0]).toEqual({
      expires_at: 1_800_000_000,
      provider: 'google',
      providerAccountId: 'google-owner-id',
      scope: 'openid email profile',
      token_type: 'bearer',
      type: 'oauth',
      userId: 'user-id',
    });
  });
});
