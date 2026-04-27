import { describe, expect, it, jest } from '@jest/globals';

import { type CurrentProfile, resolveCurrentProfile } from './profile';

describe('resolveCurrentProfile', () => {
  it('returns null when the session email is missing', async () => {
    const findCurrentProfileByEmail = jest.fn();

    await expect(
      resolveCurrentProfile(findCurrentProfileByEmail, null),
    ).resolves.toBeNull();
    expect(findCurrentProfileByEmail).not.toHaveBeenCalled();
  });

  it('returns null when the persisted user is missing', async () => {
    const findCurrentProfileByEmail = jest.fn().mockResolvedValue(null);

    await expect(
      resolveCurrentProfile(findCurrentProfileByEmail, 'owner@example.com'),
    ).resolves.toBeNull();
    expect(findCurrentProfileByEmail).toHaveBeenCalledWith('owner@example.com');
  });

  it('returns the linked persisted profile for a valid email', async () => {
    const findCurrentProfileByEmail = jest.fn().mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-id',
      profile: {
        displayName: 'Owner',
        id: 'profile-id',
      },
    });

    await expect(
      resolveCurrentProfile(findCurrentProfileByEmail, ' Owner@Example.com '),
    ).resolves.toEqual<CurrentProfile>({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-id',
      },
      userId: 'user-id',
    });
    expect(findCurrentProfileByEmail).toHaveBeenCalledWith('owner@example.com');
  });
});
