/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type {
  TaxHouseholdStatus,
  TaxMarginalIncomeRate,
} from '@/lib/auth/profile-tax-settings';

import type { ProfileTaxSettingsFormState } from './actions';

type RequireCurrentProfileMock = () => Promise<{
  email: string;
  profile: {
    displayName: string | null;
    id: string;
    taxCapitalLossCarryforwards: {
      amount: string;
      notes: string | null;
      taxYear: number;
    }[];
    taxCapitalLossCarryforwardAmount: string | null;
    taxCapitalLossCarryforwardTaxYear: number | null;
    taxHouseholdStatus: TaxHouseholdStatus | null;
    taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
  };
  userId: string;
}>;
type UpdateProfileTaxSettingsMock = (input: {
  profileId: string;
  taxCapitalLossCarryforwardAmount: string | null;
  taxCapitalLossCarryforwards: {
    amount: string;
    taxYear: number;
  }[];
  taxCapitalLossCarryforwardTaxYear: number | null;
  taxHouseholdStatus: TaxHouseholdStatus | null;
  taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
}) => Promise<unknown>;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const updateProfileTaxSettingsMock =
  jest.fn() as jest.MockedFunction<UpdateProfileTaxSettingsMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/profile-repository', () => ({
  updatePrismaProfileTaxSettings: updateProfileTaxSettingsMock,
}));

describe('updateProfileTaxSettingsAction', () => {
  const initialState: ProfileTaxSettingsFormState = {
    message: null,
    status: 'idle',
    taxCapitalLossCarryforwardAmountError: null,
    taxCapitalLossCarryforwardTaxYearError: null,
    taxHouseholdStatusError: null,
    taxMarginalIncomeRateError: null,
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    updateProfileTaxSettingsMock.mockReset();
  });

  it('updates the current profile tax settings', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    const formData = new FormData();
    formData.set('taxHouseholdStatus', 'COUPLE');
    formData.set('taxMarginalIncomeRate', 'RATE_30');
    formData.set('taxCapitalLossCarryforwardAmount', '1234,50');
    formData.set('taxCapitalLossCarryforwardTaxYear', '2025');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      message: 'Paramètres fiscaux mis à jour.',
      status: 'success',
      taxCapitalLossCarryforwardAmountError: null,
      taxCapitalLossCarryforwardTaxYearError: null,
      taxHouseholdStatusError: null,
      taxMarginalIncomeRateError: null,
    });
    expect(updateProfileTaxSettingsMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      taxCapitalLossCarryforwardAmount: '1234.50',
      taxCapitalLossCarryforwards: [{ amount: '1234.50', taxYear: 2025 }],
      taxCapitalLossCarryforwardTaxYear: 2025,
      taxHouseholdStatus: 'COUPLE',
      taxMarginalIncomeRate: 'RATE_30',
    });
  });

  it('rejects invalid household statuses before writing', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    const formData = new FormData();
    formData.set('taxHouseholdStatus', 'FAMILY');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      status: 'error',
      taxCapitalLossCarryforwardAmountError: null,
      taxCapitalLossCarryforwardTaxYearError: null,
      taxHouseholdStatusError: 'Sélectionnez une option valide.',
      taxMarginalIncomeRateError: null,
    });
    expect(updateProfileTaxSettingsMock).not.toHaveBeenCalled();
  });

  it('rejects invalid marginal income tax rates before writing', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    const formData = new FormData();
    formData.set('taxMarginalIncomeRate', 'RATE_99');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      status: 'error',
      taxCapitalLossCarryforwardAmountError: null,
      taxCapitalLossCarryforwardTaxYearError: null,
      taxHouseholdStatusError: null,
      taxMarginalIncomeRateError: 'Sélectionnez une option valide.',
    });
    expect(updateProfileTaxSettingsMock).not.toHaveBeenCalled();
  });

  it('rejects invalid capital loss carryforwards before writing', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    const formData = new FormData();
    formData.set('taxCapitalLossCarryforwardAmount', '12.345');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      status: 'error',
      taxCapitalLossCarryforwardAmountError:
        'Saisissez un montant positif avec deux décimales au maximum.',
      taxCapitalLossCarryforwardTaxYearError: null,
      taxHouseholdStatusError: null,
      taxMarginalIncomeRateError: null,
    });
    expect(updateProfileTaxSettingsMock).not.toHaveBeenCalled();
  });

  it('rejects missing capital loss carryforward tax years before writing', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    const formData = new FormData();
    formData.set('taxCapitalLossCarryforwardAmount', '300.00');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      status: 'error',
      taxCapitalLossCarryforwardAmountError: null,
      taxCapitalLossCarryforwardTaxYearError:
        'Renseignez une année valide pour appliquer cette moins-value.',
      taxHouseholdStatusError: null,
      taxMarginalIncomeRateError: null,
    });
    expect(updateProfileTaxSettingsMock).not.toHaveBeenCalled();
  });
});

function createCurrentProfileMock(): Awaited<
  ReturnType<RequireCurrentProfileMock>
> {
  return {
    email: 'owner@example.com',
    profile: {
      displayName: 'Owner',
      id: 'profile-1',
      taxCapitalLossCarryforwards: [],
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    },
    userId: 'user-1',
  };
}
