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
type UpdateProfileDisplayNameMock = (input: {
  displayName: string | null;
  profileId: string;
}) => Promise<unknown>;
type FindSensitiveAuthReadinessMock = (input: {
  purpose: string;
  userId: string;
}) => Promise<{ expiresAt: Date; verifiedAt: Date } | null>;
type DeleteUserAccountMock = (input: {
  email: string;
  profileId: string;
  userId: string;
}) => Promise<
  | { ok: true }
  | { code: 'missing-user' | 'subscription-cancel-failed'; ok: false }
>;
type ConsumeSensitiveAuthMock = (input: {
  purpose: string;
  userId: string;
}) => Promise<boolean>;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const updateProfileTaxSettingsMock =
  jest.fn() as jest.MockedFunction<UpdateProfileTaxSettingsMock>;
const updateProfileDisplayNameMock =
  jest.fn() as jest.MockedFunction<UpdateProfileDisplayNameMock>;
const findSensitiveAuthReadinessMock =
  jest.fn() as jest.MockedFunction<FindSensitiveAuthReadinessMock>;
const deleteUserAccountMock =
  jest.fn() as jest.MockedFunction<DeleteUserAccountMock>;
const consumeSensitiveAuthMock =
  jest.fn() as jest.MockedFunction<ConsumeSensitiveAuthMock>;
const signInMock = jest.fn() as jest.MockedFunction<
  (
    provider: string,
    options: Record<string, unknown>,
    authorizationParams: Record<string, string>,
  ) => Promise<never>
>;
const cookieSetMock = jest.fn();
const cookiesMock = jest.fn(async () => ({
  set: cookieSetMock,
}));
const revalidatePathMock = jest.fn();
const invalidateDashboardCachesForProfileMock =
  jest.fn<(...args: unknown[]) => Promise<number>>();
const recomputePortfolioAnalyticsForProfileTaxSettingsChangeMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const listActivePortfolioAccountsByProfileIdMock =
  jest.fn<(profileId: string) => Promise<Array<{ id: string }>>>();

jest.mock('@/auth', () => ({
  signIn: signInMock,
}));

jest.mock('next/headers', () => ({
  cookies: cookiesMock,
}));

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

jest.mock('@/lib/cache/portfolio-cache-invalidation', () => ({
  invalidateDashboardCachesForProfile: invalidateDashboardCachesForProfileMock,
}));

jest.mock('@/lib/auth/account-deletion-repository', () => ({
  deleteUserAccount: deleteUserAccountMock,
}));

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  consumeSensitiveAuthByUserId: consumeSensitiveAuthMock,
  findSensitiveAuthReadinessByUserId: findSensitiveAuthReadinessMock,
  SENSITIVE_AUTH_PURPOSES: {
    accountDeletion: 'account-deletion',
    adminUserManagement: 'admin-user-management',
  },
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    AUTH_SECRET: 'test-secret',
  }),
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/profile-repository', () => ({
  updatePrismaProfileDisplayName: updateProfileDisplayNameMock,
  updatePrismaProfileTaxSettings: updateProfileTaxSettingsMock,
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-rebuild', () => ({
  recomputePortfolioAnalyticsForProfileTaxSettingsChange:
    recomputePortfolioAnalyticsForProfileTaxSettingsChangeMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  listPrismaActivePortfolioAccountsByProfileId:
    listActivePortfolioAccountsByProfileIdMock,
}));

describe('updateProfileDisplayNameAction', () => {
  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    revalidatePathMock.mockReset();
    updateProfileDisplayNameMock.mockReset();
    invalidateDashboardCachesForProfileMock.mockResolvedValue(0);
  });

  it('updates the current profile display name', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    const formData = new FormData();
    formData.set('displayName', '  Alice   Martin  ');

    const { updateProfileDisplayNameAction } = await import('./actions');

    await expect(
      updateProfileDisplayNameAction(
        { displayNameError: null, message: null, status: 'idle' },
        formData,
      ),
    ).resolves.toMatchObject({
      displayNameError: null,
      message: 'Nom dans Patriviz mis à jour.',
      status: 'success',
    });
    expect(updateProfileDisplayNameMock).toHaveBeenCalledWith({
      displayName: 'Alice Martin',
      profileId: 'profile-1',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/settings');
  });

  it('rejects invalid display names before writing', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    const formData = new FormData();
    formData.set('displayName', 'a'.repeat(81));

    const { updateProfileDisplayNameAction } = await import('./actions');

    await expect(
      updateProfileDisplayNameAction(
        { displayNameError: null, message: null, status: 'idle' },
        formData,
      ),
    ).resolves.toMatchObject({
      displayNameError:
        'Saisissez un nom de 80 caractères maximum, ou laissez vide.',
      status: 'error',
    });
    expect(updateProfileDisplayNameMock).not.toHaveBeenCalled();
  });
});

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
    consumeSensitiveAuthMock.mockReset();
    deleteUserAccountMock.mockReset();
    findSensitiveAuthReadinessMock.mockReset();
    requireCurrentProfileMock.mockReset();
    revalidatePathMock.mockReset();
    cookieSetMock.mockReset();
    cookiesMock.mockClear();
    signInMock.mockReset();
    updateProfileTaxSettingsMock.mockReset();
    updateProfileDisplayNameMock.mockReset();
    recomputePortfolioAnalyticsForProfileTaxSettingsChangeMock.mockResolvedValue(
      {
        accountsFailed: 0,
        accountsRebuilt: 1,
        ok: true,
        profileId: 'profile-1',
        profileStatus: 'FRESH',
      },
    );
    listActivePortfolioAccountsByProfileIdMock.mockResolvedValue([
      { id: 'account-1' },
      { id: 'account-2' },
    ]);
    invalidateDashboardCachesForProfileMock.mockResolvedValue(0);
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
    expect(
      recomputePortfolioAnalyticsForProfileTaxSettingsChangeMock,
    ).toHaveBeenCalledWith({
      profileId: 'profile-1',
    });
    expect(invalidateDashboardCachesForProfileMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'profile-1',
      }),
    );
    expect(listActivePortfolioAccountsByProfileIdMock).toHaveBeenCalledWith(
      'profile-1',
    );
    expect(revalidatePathMock).toHaveBeenCalledWith('/settings');
    expect(revalidatePathMock).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts/account-1');
    expect(revalidatePathMock).toHaveBeenCalledWith('/accounts/account-2');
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

describe('deleteCurrentAccountAction', () => {
  const initialState = {
    confirmationError: null,
    message: null,
    status: 'idle' as const,
  };

  beforeEach(() => {
    consumeSensitiveAuthMock.mockReset();
    deleteUserAccountMock.mockReset();
    findSensitiveAuthReadinessMock.mockReset();
    requireCurrentProfileMock.mockReset();
    revalidatePathMock.mockReset();
    cookieSetMock.mockReset();
    cookiesMock.mockClear();
    signInMock.mockReset();
    updateProfileTaxSettingsMock.mockReset();
    updateProfileDisplayNameMock.mockReset();
  });

  it('starts Google reauthentication with a one-time deletion challenge', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    signInMock.mockImplementation(async () => undefined as never);
    const formData = new FormData();

    const { requestAccountDeletionReauthAction } = await import('./actions');

    await requestAccountDeletionReauthAction(formData);

    expect(cookieSetMock).toHaveBeenCalledWith(
      'patriviz.account-deletion-reauth',
      expect.any(String),
      expect.objectContaining({
        httpOnly: true,
        maxAge: 300,
        path: '/settings',
        sameSite: 'lax',
      }),
    );
    const challenge = cookieSetMock.mock.calls[0]?.[1] as string;
    expect(challenge).toMatch(/^v1\./);
    const redirectTo = signInMock.mock.calls[0]?.[1]?.redirectTo;
    const token = new URL(`http://localhost${redirectTo}`).searchParams.get(
      'token',
    );
    expect(token).toEqual(expect.any(String));
    expect(signInMock).toHaveBeenCalledWith(
      'google',
      {
        redirectTo: `/settings/account-deletion/verified?token=${token}`,
      },
      {
        login_hint: 'owner@example.com',
        prompt: 'login',
      },
    );
  });

  it('keeps the requested deletion dialog return marker through reauthentication', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    signInMock.mockImplementation(async () => undefined as never);
    const formData = new FormData();
    formData.set('sensitiveAction', 'settings:delete-account');

    const { requestAccountDeletionReauthAction } = await import('./actions');

    await requestAccountDeletionReauthAction(formData);

    const redirectTo = signInMock.mock.calls[0]?.[1]?.redirectTo;
    const callbackUrl = new URL(`http://localhost${redirectTo}`);

    expect(callbackUrl.searchParams.get('sensitiveAction')).toBe(
      'settings:delete-account',
    );
  });

  it('rejects deletion without the exact typed confirmation', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    const formData = new FormData();
    formData.set('confirmation', 'supprimer');

    const { deleteCurrentAccountAction } = await import('./actions');

    await expect(
      deleteCurrentAccountAction(initialState, formData),
    ).resolves.toMatchObject({
      confirmationError: 'Saisissez SUPPRIMER pour confirmer.',
      status: 'error',
    });
    expect(deleteUserAccountMock).not.toHaveBeenCalled();
  });

  it('requires a recent sensitive authentication before deletion', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    findSensitiveAuthReadinessMock.mockResolvedValue(null);
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');

    const { deleteCurrentAccountAction } = await import('./actions');

    await expect(
      deleteCurrentAccountAction(initialState, formData),
    ).resolves.toMatchObject({
      message:
        'Confirmez d’abord votre identité avec Google avant de supprimer le compte.',
      status: 'error',
    });
    expect(deleteUserAccountMock).not.toHaveBeenCalled();
  });

  it('consumes recent sensitive auth before deleting the account', async () => {
    requireCurrentProfileMock.mockResolvedValue(createCurrentProfileMock());
    findSensitiveAuthReadinessMock.mockResolvedValue({
      expiresAt: new Date(Date.now() + 300_000),
      verifiedAt: new Date(),
    });
    consumeSensitiveAuthMock.mockResolvedValue(true);
    deleteUserAccountMock.mockResolvedValue({ ok: true });
    const formData = new FormData();
    formData.set('confirmation', 'SUPPRIMER');

    const { deleteCurrentAccountAction } = await import('./actions');

    await expect(
      deleteCurrentAccountAction(initialState, formData),
    ).rejects.toThrow();
    expect(consumeSensitiveAuthMock).toHaveBeenCalledWith({
      purpose: 'account-deletion',
      userId: 'user-1',
    });
    expect(deleteUserAccountMock).toHaveBeenCalledWith({
      email: 'owner@example.com',
      profileId: 'profile-1',
      userId: 'user-1',
    });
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
