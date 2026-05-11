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
    taxHouseholdStatus: TaxHouseholdStatus | null;
    taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
  };
  userId: string;
}>;
type UpdateProfileTaxSettingsMock = (input: {
  profileId: string;
  taxHouseholdStatus: TaxHouseholdStatus | null;
  taxMarginalIncomeRate: TaxMarginalIncomeRate | null;
}) => Promise<unknown>;
type RevalidatePathMock = (path: string) => void;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const updateProfileTaxSettingsMock =
  jest.fn() as jest.MockedFunction<UpdateProfileTaxSettingsMock>;
const revalidatePathMock = jest.fn() as jest.MockedFunction<RevalidatePathMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/profile-repository', () => ({
  updatePrismaProfileTaxSettings: updateProfileTaxSettingsMock,
}));

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

describe('updateProfileTaxSettingsAction', () => {
  const initialState: ProfileTaxSettingsFormState = {
    message: null,
    status: 'idle',
    taxHouseholdStatusError: null,
    taxMarginalIncomeRateError: null,
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    updateProfileTaxSettingsMock.mockReset();
    revalidatePathMock.mockReset();
  });

  it('updates the current profile tax settings', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
      userId: 'user-1',
    });
    const formData = new FormData();
    formData.set('taxHouseholdStatus', 'COUPLE');
    formData.set('taxMarginalIncomeRate', 'RATE_30');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      message: 'Paramètres fiscaux mis à jour.',
      status: 'success',
      taxHouseholdStatusError: null,
      taxMarginalIncomeRateError: null,
    });
    expect(updateProfileTaxSettingsMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      taxHouseholdStatus: 'COUPLE',
      taxMarginalIncomeRate: 'RATE_30',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/settings');
    expect(revalidatePathMock).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts');
  });

  it('rejects invalid household statuses before writing', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
      userId: 'user-1',
    });
    const formData = new FormData();
    formData.set('taxHouseholdStatus', 'FAMILY');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      status: 'error',
      taxHouseholdStatusError: 'Sélectionnez une option valide.',
      taxMarginalIncomeRateError: null,
    });
    expect(updateProfileTaxSettingsMock).not.toHaveBeenCalled();
  });

  it('rejects invalid marginal income tax rates before writing', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
      userId: 'user-1',
    });
    const formData = new FormData();
    formData.set('taxMarginalIncomeRate', 'RATE_99');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      status: 'error',
      taxHouseholdStatusError: null,
      taxMarginalIncomeRateError: 'Sélectionnez une option valide.',
    });
    expect(updateProfileTaxSettingsMock).not.toHaveBeenCalled();
  });
});
