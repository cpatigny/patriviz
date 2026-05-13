import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const deleteManyMock = jest.fn<(input: unknown) => Promise<unknown>>();
const createCarryforwardMock = jest.fn<(input: unknown) => Promise<unknown>>();
const updateProfileMock = jest.fn<(input: unknown) => Promise<unknown>>();
const transactionMock = jest.fn<
  (
    callback: (transaction: {
      profile: { update: typeof updateProfileMock };
      profileCapitalLossCarryforward: {
        create: typeof createCarryforwardMock;
        deleteMany: typeof deleteManyMock;
      };
    }) => Promise<unknown>,
  ) => Promise<unknown>
>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: transactionMock,
  },
}));

describe('updatePrismaProfileTaxSettings', () => {
  beforeEach(() => {
    deleteManyMock.mockReset();
    createCarryforwardMock.mockReset();
    updateProfileMock.mockReset();
    transactionMock.mockReset();
    transactionMock.mockImplementation(async (callback) =>
      callback({
        profile: { update: updateProfileMock },
        profileCapitalLossCarryforward: {
          create: createCarryforwardMock,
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

  it('synchronizes the yearly carryforward table from the profile tax settings', async () => {
    const { updatePrismaProfileTaxSettings } =
      await import('./profile-repository');

    await updatePrismaProfileTaxSettings({
      profileId: 'profile-1',
      taxCapitalLossCarryforwardAmount: '300.00',
      taxCapitalLossCarryforwardTaxYear: 2025,
      taxHouseholdStatus: 'SINGLE',
      taxMarginalIncomeRate: 'RATE_30',
    });

    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { profileId: 'profile-1' },
    });
    expect(createCarryforwardMock).toHaveBeenCalledWith({
      data: {
        amount: '300.00',
        notes: 'Saisi depuis les paramètres fiscaux',
        profileId: 'profile-1',
        taxYear: 2025,
      },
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
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    });

    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { profileId: 'profile-1' },
    });
    expect(createCarryforwardMock).not.toHaveBeenCalled();
  });
});
