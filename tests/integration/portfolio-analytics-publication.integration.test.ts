/** @jest-environment node */
import '../../scripts/load-test-env.mjs';
import { afterAll, expect, it, jest } from '@jest/globals';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/lib/generated/prisma/client';

jest.mock('@/lib/prisma', () => ({
  prisma: new PrismaClient({
    adapter: new PrismaPg(process.env.DATABASE_URL!),
  }),
}));
import { prisma } from '@/lib/prisma';
import { beginAnalyticsRebuild } from '@/lib/portfolio/portfolio-analytics-publication-repository';
import {
  upsertFreshPrismaPortfolioProfileAnalyticsAggregate as publish,
  findUsablePrismaPortfolioProfileAnalyticsAggregate as read,
} from '@/lib/portfolio/portfolio-analytics-aggregate-repository';
import {
  listUsablePrismaPortfolioProfileTimelineAggregate as history,
  replaceFreshPrismaPortfolioProfileTimelineAggregate as replace,
} from '@/lib/portfolio/portfolio-analytics-timeline-aggregate-repository';

afterAll(async () => {
  await prisma.$disconnect();
});

it('rejects late publications and hides incomplete, malformed or erased timelines', async () => {
  const { id: profileId } = await prisma.profile.create({ data: {} });
  const scope = { profileId };
  const query = { profileId, kind: 'WEALTH', granularity: 'DAILY' } as const;
  const data = {
    cashBalance: '5.00',
    realizedGainLossTransactionCount: 0,
    realizedGainLossExcludedCount: 0,
  };
  try {
    const first = await beginAnalyticsRebuild(scope);
    const second = await beginAnalyticsRebuild(scope);
    if (!first || !second) throw Error('Expected live profile');
    await expect(
      publish({ ...scope, generation: first, data }),
    ).rejects.toThrow('superseded');
    const point = {
      periodKey: '2026-01-01',
      value: {
        accounts: [],
        totalValue: '5.00',
        valuedAt: '2026-01-01T00:00:00.000Z',
      },
    };
    await replace({ ...query, generation: second, points: [point] });
    expect(await history(query)).toEqual([]);
    await publish({ ...scope, generation: second, data });
    expect((await read(scope))?.cashBalance).toBe('5');
    expect(await history(query)).toMatchObject([point]);
    await prisma.portfolioProfileTimelineAggregate.updateMany({
      where: scope,
      data: { value: { invalid: true } },
    });
    expect(await history(query)).toEqual([]);
    const late = await beginAnalyticsRebuild(scope);
    if (!late) throw Error('Expected live profile');
    await prisma.profile.update({
      where: { id: profileId },
      data: { deletedAt: new Date() },
    });
    await expect(publish({ ...scope, generation: late, data })).rejects.toThrow(
      'no longer available',
    );
    expect(await beginAnalyticsRebuild(scope)).toBeNull();
  } finally {
    await prisma.profile.delete({ where: { id: profileId } });
  }
});
