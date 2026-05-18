import { describe, expect, it } from '@jest/globals';
import type { AdapterUser } from '@auth/core/adapters';

import { buildProfiledUserCreateData } from '@/lib/auth/profile-user';

describe('buildProfiledUserCreateData', () => {
  it('creates a nested profile with the current display name', () => {
    const data = buildProfiledUserCreateData({
      id: 'user-id',
      email: 'owner@example.com',
      emailVerified: null,
      name: 'Owner',
      image: 'https://example.com/avatar.png',
    });

    expect(data).toEqual({
      email: 'owner@example.com',
      emailVerified: null,
      image: 'https://example.com/avatar.png',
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
  });

  it('keeps optional auth fields omitted when undefined', () => {
    const data = buildProfiledUserCreateData({
      id: 'user-id',
      email: 'owner@example.com',
      emailVerified: null,
    } as AdapterUser);

    expect(data).toEqual({
      email: 'owner@example.com',
      emailVerified: null,
      profile: {
        create: {
          displayName: null,
          taxCapitalLossCarryforwardAmount: null,
          taxCapitalLossCarryforwardTaxYear: null,
          taxHouseholdStatus: null,
          taxMarginalIncomeRate: null,
        },
      },
    });
  });

  it('normalizes persisted auth emails before profile creation', () => {
    const data = buildProfiledUserCreateData({
      id: 'user-id',
      email: ' Owner@Example.COM ',
      emailVerified: null,
    } as AdapterUser);

    expect(data.email).toBe('owner@example.com');
  });

  it('rejects auth users without an email address', () => {
    expect(() =>
      buildProfiledUserCreateData({
        id: 'user-id',
        email: '',
        emailVerified: null,
      } as AdapterUser),
    ).toThrow('Auth user email is required.');
  });
});
