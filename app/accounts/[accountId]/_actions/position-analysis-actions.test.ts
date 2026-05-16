/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type RequireCurrentProfileMock = () => Promise<{
  email: string;
  profile: { displayName: string | null; id: string };
  userId: string;
}>;

type FindPrismaPortfolioPositionByIdForProfileAndAccountMock = (
  profileId: string,
  accountId: string,
  positionId: string,
) => Promise<{ id: string } | null>;

type ListCalculationRowsByPositionMock = (input: {
  accountId: string;
  positionId: string;
  profileId: string;
}) => Promise<unknown[]>;

const requireCurrentProfileMock =
  jest.fn() as jest.MockedFunction<RequireCurrentProfileMock>;
const findPrismaPortfolioPositionByIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<FindPrismaPortfolioPositionByIdForProfileAndAccountMock>;
const listPrismaPortfolioCalculationTransactionsByPositionIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<ListCalculationRowsByPositionMock>;
const listPrismaPortfolioCalculationValuationSnapshotsByPositionIdForProfileAndAccountMock =
  jest.fn() as jest.MockedFunction<ListCalculationRowsByPositionMock>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/portfolio/portfolio-position-repository', () => ({
  findPrismaPortfolioPositionByIdForProfileAndAccount:
    findPrismaPortfolioPositionByIdForProfileAndAccountMock,
}));

jest.mock('@/lib/portfolio/portfolio-transaction-repository', () => ({
  listPrismaPortfolioCalculationTransactionsByPositionIdForProfileAndAccount:
    listPrismaPortfolioCalculationTransactionsByPositionIdForProfileAndAccountMock,
}));

jest.mock('@/lib/portfolio/portfolio-valuation-repository', () => ({
  listPrismaPortfolioCalculationValuationSnapshotsByPositionIdForProfileAndAccount:
    listPrismaPortfolioCalculationValuationSnapshotsByPositionIdForProfileAndAccountMock,
}));

describe('position analysis actions', () => {
  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockReset();
    listPrismaPortfolioCalculationTransactionsByPositionIdForProfileAndAccountMock.mockReset();
    listPrismaPortfolioCalculationValuationSnapshotsByPositionIdForProfileAndAccountMock.mockReset();

    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    findPrismaPortfolioPositionByIdForProfileAndAccountMock.mockResolvedValue({
      id: 'position-1',
    });
    listPrismaPortfolioCalculationTransactionsByPositionIdForProfileAndAccountMock.mockResolvedValue(
      [],
    );
    listPrismaPortfolioCalculationValuationSnapshotsByPositionIdForProfileAndAccountMock.mockResolvedValue(
      [],
    );
  });

  it('loads compact calculation rows for one accessible position', async () => {
    const { loadPortfolioPositionAnalysisAction } =
      await import('./position-analysis-actions');

    const result = await loadPortfolioPositionAnalysisAction({
      accountId: 'account-1',
      positionId: 'position-1',
    });

    expect(result).toEqual({
      rows: [],
      status: 'success',
      transactions: [],
      valuationSnapshots: [],
    });
    expect(
      listPrismaPortfolioCalculationTransactionsByPositionIdForProfileAndAccountMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      positionId: 'position-1',
      profileId: 'profile-1',
    });
    expect(
      listPrismaPortfolioCalculationValuationSnapshotsByPositionIdForProfileAndAccountMock,
    ).toHaveBeenCalledWith({
      accountId: 'account-1',
      positionId: 'position-1',
      profileId: 'profile-1',
    });
  });
});
