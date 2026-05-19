import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const userFindFirstMock = jest.fn<(input: unknown) => Promise<unknown>>();
const profileFindFirstMock = jest.fn<(input: unknown) => Promise<unknown>>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    profile: {
      findFirst: profileFindFirstMock,
    },
    user: {
      findFirst: userFindFirstMock,
    },
  },
}));

describe('findProfileDataExport', () => {
  beforeEach(() => {
    userFindFirstMock.mockReset();
    profileFindFirstMock.mockReset();
  });

  it('loads export data only through the current user and profile ownership filters', async () => {
    userFindFirstMock.mockResolvedValue({
      accounts: [
        {
          provider: 'google',
          providerAccountId: 'google-owner-id',
          type: 'oauth',
        },
      ],
      email: 'owner@example.com',
      emailVerified: null,
      id: 'user-1',
      image: null,
      name: 'Owner',
      role: 'USER',
    });
    profileFindFirstMock.mockResolvedValue({
      displayName: 'Owner',
      id: 'profile-1',
      portfolioAccounts: [
        {
          id: 'account-1',
          name: 'Owner PEA',
          positions: [{ id: 'position-1', label: 'Owner CW8' }],
          transactions: [{ id: 'transaction-1', description: 'Owner deposit' }],
        },
      ],
    });

    const { findProfileDataExport } = await import('./data-export-repository');

    await expect(
      findProfileDataExport({
        profileId: 'profile-1',
        userId: 'user-1',
      }),
    ).resolves.toMatchObject({
      profile: {
        id: 'profile-1',
        portfolioAccounts: [
          {
            id: 'account-1',
            name: 'Owner PEA',
          },
        ],
      },
      schemaVersion: 1,
      user: {
        email: 'owner@example.com',
        id: 'user-1',
      },
    });

    expect(userFindFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deletedAt: null,
          id: 'user-1',
          profileId: 'profile-1',
        },
      }),
    );
    expect(profileFindFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deletedAt: null,
          id: 'profile-1',
        },
      }),
    );
  });

  it('returns null when the requested user is not linked to the requested profile', async () => {
    userFindFirstMock.mockResolvedValue(null);
    profileFindFirstMock.mockResolvedValue({
      displayName: 'Owner',
      id: 'profile-1',
      portfolioAccounts: [],
    });

    const { findProfileDataExport } = await import('./data-export-repository');

    await expect(
      findProfileDataExport({
        profileId: 'profile-1',
        userId: 'other-user',
      }),
    ).resolves.toBeNull();
  });
});
