import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));

const queryRawMock = jest.fn<(...input: unknown[]) => Promise<unknown[]>>();
const valuationSnapshotFindManyMock =
  jest.fn<(input: unknown) => Promise<unknown[]>>();
const valuationSnapshotCountMock =
  jest.fn<(input: unknown) => Promise<number>>();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $queryRaw: queryRawMock,
    portfolioValuationSnapshot: {
      count: valuationSnapshotCountMock,
      findMany: valuationSnapshotFindManyMock,
    },
  },
}));

describe('portfolio valuation repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    queryRawMock.mockResolvedValue([{ groupCount: BigInt(5) }]);
    valuationSnapshotCountMock.mockResolvedValue(12);
    valuationSnapshotFindManyMock
      .mockResolvedValueOnce([
        { valuedAt: new Date('2026-03-02T00:00:00.000Z') },
        { valuedAt: new Date('2026-03-01T00:00:00.000Z') },
      ])
      .mockResolvedValueOnce([]);
  });

  it('counts valuation date groups with a SQL distinct count', async () => {
    const {
      listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile,
    } = await import('./portfolio-valuation-repository');

    await expect(
      listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfile({
        accountId: 'account-1',
        currentPage: 1,
        filters: {
          endDate: '2026-03-31',
          positionId: 'position-1',
          query: 'cw8',
          startDate: '2026-03-01',
        },
        pageSize: 2,
        profileId: 'profile-1',
      }),
    ).resolves.toMatchObject({
      currentPage: 1,
      pageCount: 3,
      totalCount: 12,
    });

    expect(queryRawMock).toHaveBeenCalledTimes(1);
    const [sqlParts, accountId, profileId] = queryRawMock.mock.calls[0] ?? [];
    expect(String(sqlParts)).toContain('COUNT(DISTINCT snapshot."valuedAt")');
    expect(accountId).toBe('account-1');
    expect(profileId).toBe('profile-1');
    expect(JSON.stringify(queryRawMock.mock.calls[0])).toContain('position-1');
  });
});
