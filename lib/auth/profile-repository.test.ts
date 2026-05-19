import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const deleteManyMock = jest.fn<(input: unknown) => Promise<unknown>>();
const createManyCarryforwardsMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const updateProfileMock = jest.fn<(input: unknown) => Promise<unknown>>();
const transactionMock = jest.fn<
  (
    callback: (transaction: {
      profile: { update: typeof updateProfileMock };
      profileCapitalLossCarryforward: {
        createMany: typeof createManyCarryforwardsMock;
        deleteMany: typeof deleteManyMock;
      };
    }) => Promise<unknown>,
  ) => Promise<unknown>
>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: transactionMock,
    profile: {
      update: updateProfileMock,
    },
  },
}));

describe('updatePrismaProfileTaxSettings', () => {
  beforeEach(() => {
    deleteManyMock.mockReset();
    createManyCarryforwardsMock.mockReset();
    updateProfileMock.mockReset();
    transactionMock.mockReset();
    transactionMock.mockImplementation(async (callback) =>
      callback({
        profile: { update: updateProfileMock },
        profileCapitalLossCarryforward: {
          createMany: createManyCarryforwardsMock,
          deleteMany: deleteManyMock,
        },
      }),
    );
    updateProfileMock.mockResolvedValue({
      id: 'profile-1',
      taxCapitalLossCarryforwards: [],
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    });
  });

  it('synchronizes the yearly carryforward table from profile tax settings', async () => {
    const { updatePrismaProfileTaxSettings } =
      await import('./profile-repository');

    await updatePrismaProfileTaxSettings({
      profileId: 'profile-1',
      taxCapitalLossCarryforwardAmount: '300.00',
      taxCapitalLossCarryforwards: [
        { amount: '100.00', taxYear: 2024 },
        { amount: '300.00', taxYear: 2025 },
      ],
      taxCapitalLossCarryforwardTaxYear: 2025,
      taxHouseholdStatus: 'SINGLE',
      taxMarginalIncomeRate: 'RATE_30',
    });

    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { profileId: 'profile-1' },
    });
    expect(createManyCarryforwardsMock).toHaveBeenCalledWith({
      data: [
        {
          amount: '100.00',
          notes: 'Saisi depuis les paramètres fiscaux',
          profileId: 'profile-1',
          taxYear: 2024,
        },
        {
          amount: '300.00',
          notes: 'Saisi depuis les paramètres fiscaux',
          profileId: 'profile-1',
          taxYear: 2025,
        },
      ],
    });
    expect(updateProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          taxCapitalLossCarryforwardAmount: '300.00',
          taxCapitalLossCarryforwardTaxYear: 2025,
          taxHouseholdStatus: 'SINGLE',
          taxMarginalIncomeRate: 'RATE_30',
        }),
        where: { id: 'profile-1' },
      }),
    );
  });

  it('clears yearly carryforward rows when the profile setting is empty', async () => {
    const { updatePrismaProfileTaxSettings } =
      await import('./profile-repository');

    await updatePrismaProfileTaxSettings({
      profileId: 'profile-1',
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwards: [],
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    });

    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { profileId: 'profile-1' },
    });
    expect(createManyCarryforwardsMock).not.toHaveBeenCalled();
  });
});

describe('updatePrismaProfileDisplayName', () => {
  beforeEach(() => {
    updateProfileMock.mockReset();
    updateProfileMock.mockResolvedValue({
      displayName: 'Alice Martin',
      id: 'profile-1',
    });
  });

  it('updates the profile display name', async () => {
    const { updatePrismaProfileDisplayName } =
      await import('./profile-repository');

    await updatePrismaProfileDisplayName({
      displayName: 'Alice Martin',
      profileId: 'profile-1',
    });

    expect(updateProfileMock).toHaveBeenCalledWith({
      data: { displayName: 'Alice Martin' },
      select: { displayName: true, id: true },
      where: { id: 'profile-1' },
    });
  });
});
