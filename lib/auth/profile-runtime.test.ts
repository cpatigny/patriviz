import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const authMock =
  jest.fn<() => Promise<{ user?: { id?: string | null } } | null>>();
const userFindFirstMock = jest.fn<(args: unknown) => Promise<unknown>>();
const findCurrentAppLegalAcceptanceMock =
  jest.fn<(input: unknown) => Promise<unknown>>();

jest.mock('@/auth', () => ({
  auth: authMock,
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findFirst: userFindFirstMock,
    },
  },
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  findCurrentAppLegalAcceptance: findCurrentAppLegalAcceptanceMock,
}));

describe('profile runtime legal guard', () => {
  beforeEach(() => {
    authMock.mockReset();
    userFindFirstMock.mockReset();
    findCurrentAppLegalAcceptanceMock.mockReset();
    authMock.mockResolvedValue({ user: { id: 'user-1' } });
    userFindFirstMock.mockResolvedValue({
      email: 'owner@example.com',
      id: 'user-1',
      profile: {
        displayName: 'Owner',
        id: 'profile-1',
        taxCapitalLossCarryforwards: [],
        taxCapitalLossCarryforwardAmount: null,
        taxCapitalLossCarryforwardTaxYear: null,
        taxHouseholdStatus: null,
        taxMarginalIncomeRate: null,
      },
    });
  });

  it('does not enforce legal acceptance for default profile reads', async () => {
    const { requireCurrentProfile } = await import('./profile-runtime');

    await expect(requireCurrentProfile()).resolves.toMatchObject({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    expect(findCurrentAppLegalAcceptanceMock).not.toHaveBeenCalled();
  });

  it('rejects guarded runtime access when current documents are missing', async () => {
    const { LegalAcceptanceRequiredError, requireCurrentProfile } =
      await import('./profile-runtime');

    findCurrentAppLegalAcceptanceMock.mockResolvedValue(null);

    await expect(
      requireCurrentProfile({ enforceGlobalLegalAcceptance: true }),
    ).rejects.toBeInstanceOf(LegalAcceptanceRequiredError);
    expect(findCurrentAppLegalAcceptanceMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      userId: 'user-1',
    });
  });

  it('allows guarded runtime access after accepting current documents', async () => {
    const { requireCurrentProfile } = await import('./profile-runtime');

    findCurrentAppLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date('2026-05-29T10:00:00.000Z'),
    });

    await expect(
      requireCurrentProfile({ enforceGlobalLegalAcceptance: true }),
    ).resolves.toMatchObject({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
  });
});
