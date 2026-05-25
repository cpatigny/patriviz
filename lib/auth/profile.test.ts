import { describe, expect, it, jest } from '@jest/globals';

import {
  type CurrentProfile,
  type FindCurrentProfileByUserId,
  resolveCurrentProfile,
} from './profile';

describe('resolveCurrentProfile', () => {
  it('returns null when the session user id is missing', async () => {
    const findCurrentProfileByUserId =
      jest.fn() as jest.MockedFunction<FindCurrentProfileByUserId>;

    await expect(
      resolveCurrentProfile(findCurrentProfileByUserId, null),
    ).resolves.toBeNull();
    expect(findCurrentProfileByUserId).not.toHaveBeenCalled();
  });

  it('returns null when the persisted user is missing', async () => {
    const findCurrentProfileByUserId =
      jest.fn() as jest.MockedFunction<FindCurrentProfileByUserId>;
    findCurrentProfileByUserId.mockResolvedValue(null);

    await expect(
      resolveCurrentProfile(findCurrentProfileByUserId, 'user-id'),
    ).resolves.toBeNull();
    expect(findCurrentProfileByUserId).toHaveBeenCalledWith('user-id');
  });

  it('returns the linked persisted profile for a valid user id', async () => {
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
    const findCurrentProfileByUserId =
      jest.fn() as jest.MockedFunction<FindCurrentProfileByUserId>;
    findCurrentProfileByUserId.mockResolvedValue(currentProfile);

    await expect(
      resolveCurrentProfile(findCurrentProfileByUserId, ' user-id '),
    ).resolves.toEqual(currentProfile);
    expect(findCurrentProfileByUserId).toHaveBeenCalledWith('user-id');
  });
});
