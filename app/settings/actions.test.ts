/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { TaxHouseholdStatus } from '@/lib/auth/profile-tax-settings';

import type { ProfileTaxSettingsFormState } from './actions';

type RequireCurrentProfileMock = () => Promise<{
  email: string;
  profile: {
    displayName: string | null;
    id: string;
    taxHouseholdStatus: TaxHouseholdStatus | null;
  };
  userId: string;
}>;
type UpdateProfileTaxSettingsMock = (input: {
  profileId: string;
  taxHouseholdStatus: TaxHouseholdStatus | null;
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
  };

  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    updateProfileTaxSettingsMock.mockReset();
    revalidatePathMock.mockReset();
  });

  it('updates the current profile tax household status', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
        taxHouseholdStatus: null,
      },
      userId: 'user-1',
    });
    const formData = new FormData();
    formData.set('taxHouseholdStatus', 'COUPLE');

    const { updateProfileTaxSettingsAction } = await import('./actions');

    await expect(
      updateProfileTaxSettingsAction(initialState, formData),
    ).resolves.toMatchObject({
      message: 'Paramètres fiscaux mis à jour.',
      status: 'success',
      taxHouseholdStatusError: null,
    });
    expect(updateProfileTaxSettingsMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      taxHouseholdStatus: 'COUPLE',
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
    });
    expect(updateProfileTaxSettingsMock).not.toHaveBeenCalled();
  });
});
