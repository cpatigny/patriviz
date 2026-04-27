import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { type CurrentProfile, resolveCurrentProfile } from './profile';

const findUniqueMock = jest.fn();

describe('resolveCurrentProfile', () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
  });

  it('returns null when the session email is missing', async () => {
    const db = {
      user: {
        findUnique: findUniqueMock,
      },
    };

    await expect(resolveCurrentProfile(db, null)).resolves.toBeNull();
    expect(findUniqueMock).not.toHaveBeenCalled();
  });

  it('returns null when the persisted user is missing', async () => {
    findUniqueMock.mockResolvedValue(null);
    const db = {
      user: {
        findUnique: findUniqueMock,
      },
    };

    await expect(
      resolveCurrentProfile(db, 'owner@example.com'),
    ).resolves.toBeNull();
    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { email: 'owner@example.com' },
      select: {
        email: true,
        id: true,
        profile: {
          select: {
            displayName: true,
            id: true,
          },
        },
      },
    });
  });

  it('returns the linked persisted profile for a valid email', async () => {
    findUniqueMock.mockResolvedValue({
      email: 'owner@example.com',
      id: 'user-id',
      profile: {
        displayName: 'Owner',
        id: 'profile-id',
      },
    });
    const db = {
      user: {
        findUnique: findUniqueMock,
      },
    };

    await expect(
      resolveCurrentProfile(db, ' Owner@Example.com '),
    ).resolves.toEqual<CurrentProfile>({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-id',
      },
      userId: 'user-id',
    });
  });
});
