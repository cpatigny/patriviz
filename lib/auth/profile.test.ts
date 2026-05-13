import { describe, expect, it, jest } from '@jest/globals';

import {
  type CurrentProfile,
  type FindCurrentProfileByEmail,
  resolveCurrentProfile,
} from './profile';

describe('resolveCurrentProfile', () => {
  it('returns null when the session email is missing', async () => {
    const findCurrentProfileByEmail =
      jest.fn() as jest.MockedFunction<FindCurrentProfileByEmail>;

    await expect(
      resolveCurrentProfile(findCurrentProfileByEmail, null),
    ).resolves.toBeNull();
    expect(findCurrentProfileByEmail).not.toHaveBeenCalled();
  });

  it('returns null when the persisted user is missing', async () => {
    const findCurrentProfileByEmail =
      jest.fn() as jest.MockedFunction<FindCurrentProfileByEmail>;
    findCurrentProfileByEmail.mockResolvedValue(null);

    await expect(
      resolveCurrentProfile(findCurrentProfileByEmail, 'owner@example.com'),
    ).resolves.toBeNull();
    expect(findCurrentProfileByEmail).toHaveBeenCalledWith('owner@example.com');
  });

  it('returns the linked persisted profile for a valid email', async () => {
    const currentProfile: CurrentProfile = {
      email: 'owner@example.com',
      userId: 'user-id',
      profile: {
        displayName: 'Owner',
        id: 'profile-id',
        taxCapitalLossCarryforwards: [],
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwardTaxYear: null,
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
    };
    const findCurrentProfileByEmail =
      jest.fn() as jest.MockedFunction<FindCurrentProfileByEmail>;
    findCurrentProfileByEmail.mockResolvedValue(currentProfile);

    await expect(
      resolveCurrentProfile(findCurrentProfileByEmail, ' Owner@Example.com '),
    ).resolves.toEqual(currentProfile);
    expect(findCurrentProfileByEmail).toHaveBeenCalledWith('owner@example.com');
  });
});
