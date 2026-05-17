/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const requireCurrentProfileMock = jest.fn() as jest.MockedFunction<
  () => Promise<{
    email: string;
    profile: { displayName: string | null; id: string };
    userId: string;
  }>
>;
const findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock =
  jest.fn() as jest.MockedFunction<
    (profileId: string, accountId: string) => Promise<{ id: string } | null>
  >;
const listPrismaPortfolioTaxLotsByAccountIdForProfileMock =
  jest.fn() as jest.MockedFunction<
    (input: { accountId: string; profileId: string }) => Promise<unknown[]>
  >;

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-account-repository', () => ({
  findPrismaPortfolioAccountByIdForProfileIncludingArchived:
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock,
}));

jest.mock('@/lib/portfolio/tax/lots/portfolio-tax-lot-repository', () => ({
  listPrismaPortfolioTaxLotsByAccountIdForProfile:
    listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
}));

describe('account fiscal actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValue(
      { id: 'account-1' },
    );
    listPrismaPortfolioTaxLotsByAccountIdForProfileMock.mockResolvedValue([
      { id: 'tax-lot-1' },
    ]);
  });

  it('loads tax lots for an account owned by the current profile', async () => {
    const { loadAccountFiscalDataAction } =
      await import('./account-fiscal-actions');

    await expect(loadAccountFiscalDataAction('account-1')).resolves.toEqual({
      data: {
        taxLots: [{ id: 'tax-lot-1' }],
      },
      status: 'success',
    });
    expect(
      listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
    });
  });

  it('does not load tax lots for an inaccessible account', async () => {
    const { loadAccountFiscalDataAction } =
      await import('./account-fiscal-actions');
    findPrismaPortfolioAccountByIdForProfileIncludingArchivedMock.mockResolvedValueOnce(
      null,
    );

    await expect(loadAccountFiscalDataAction('other-account')).resolves.toEqual(
      {
        message: "Ce compte n'est plus accessible.",
        status: 'error',
      },
    );
    expect(
      listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
    ).not.toHaveBeenCalled();
  });
});
