import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const userCountMock = jest.fn<() => Promise<number>>();
const userFindManyMock = jest.fn<(input: unknown) => Promise<unknown[]>>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      count: userCountMock,
      findMany: userFindManyMock,
    },
  },
}));

describe('listAdminAccountPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    userCountMock.mockResolvedValue(21);
    userFindManyMock.mockResolvedValue([
      createUserRecord('user-1', 'owner@example.com'),
      createUserRecord('user-2', 'viewer@example.com'),
    ]);
  });

  it('loads only the requested user page', async () => {
    const { listAdminAccountPage } =
      await import('./accounts-admin-repository');

    const result = await listAdminAccountPage({
      currentPage: 2,
      pageSize: 20,
    });

    expect(userFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
      }),
    );
    expect(result).toMatchObject({
      currentPage: 2,
      pageCount: 2,
      totalCount: 21,
    });
    expect(result.items).toEqual([
      expect.objectContaining({
        email: 'owner@example.com',
      }),
      expect.objectContaining({
        email: 'viewer@example.com',
      }),
    ]);
  });

  it('clamps requested pages past the end before querying', async () => {
    const { listAdminAccountPage } =
      await import('./accounts-admin-repository');

    await listAdminAccountPage({
      currentPage: 99,
      pageSize: 20,
    });

    expect(userFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
      }),
    );
  });
});

function createUserRecord(id: string, email: string) {
  return {
    email,
    id,
    name: 'Owner',
    profile: {
      displayName: 'Owner Profile',
      id: `${id}-profile`,
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwardTaxYear: null,
      taxCapitalLossCarryforwards: [],
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    },
    role: 'USER',
  };
}
