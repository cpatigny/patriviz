/** @jest-environment node */
import '../../scripts/load-test-env.mjs';

import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { deleteUserAccount } from '@/lib/auth/account-deletion-repository';
import { findProfileDataExport } from '@/lib/auth/data-export-repository';
import { prisma } from '@/lib/prisma';
import {
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedUser,
} from '../support/test-auth-db';

jest.mock('server-only', () => ({}));

describe('profile data lifecycle', () => {
  beforeEach(resetTestAuthState);
  afterAll(async () => {
    if (globalThis.redisClient?.isOpen) await globalThis.redisClient.quit();
    globalThis.redisClient = undefined;
    globalThis.redisConnectionPromise = undefined;
    await prisma.$disconnect();
    await disconnectTestDb();
  });

  it('erases split history and profile aggregates while preserving another profile', async () => {
    const user = await seedUser({ email: 'delete@example.test' });
    const other = await seedUser({ email: 'keep@example.test' });
    const { id: portfolioAccountId } = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'PEA',
      kind: 'PEA',
    });
    const { id: portfolioPositionId } = await seedPortfolioPosition({
      accountId: portfolioAccountId,
      label: 'ETF',
      assetType: 'ETF',
    });
    await prisma.portfolioCorporateAction.create({
      data: {
        portfolioAccountId,
        portfolioPositionId,
        kind: 'SPLIT',
        effectiveAt: new Date('2026-03-10'),
        intradayOrder: 1,
        ratioNumerator: 2,
        ratioDenominator: 1,
        resultingQuantity: 4,
        resultingQuantitySource: 'REPORTED',
      },
    });
    for (const { profileId } of [user, other]) {
      await prisma.portfolioProfileAnalyticsAggregate.create({
        data: { profileId, version: 1, latestTotalValue: 1200 },
      });
      await prisma.portfolioProfileTimelineAggregate.create({
        data: {
          profileId,
          version: 1,
          periodKey: 'all',
          kind: 'WEALTH',
          granularity: 'DAILY',
          value: [1200],
        },
      });
    }
    await expect(
      deleteUserAccount({
        profileId: user.profileId,
        userId: user.id,
        email: user.email,
      }),
    ).resolves.toEqual({ ok: true });
    expect(
      await prisma.portfolioCorporateAction.count({
        where: { portfolioAccountId },
      }),
    ).toBe(0);
    for (const { profileId } of [user, other]) {
      const expected = profileId === user.profileId ? 0 : 1;
      expect(
        await prisma.portfolioProfileAnalyticsAggregate.count({
          where: { profileId },
        }),
      ).toBe(expected);
      expect(
        await prisma.portfolioProfileTimelineAggregate.count({
          where: { profileId },
        }),
      ).toBe(expected);
    }
  });

  it('exports tied pages exactly once, including contract, split and intraday order', async () => {
    const { profileId, id: userId } = await seedUser({
      email: 'audit-export@example.test',
    });
    const { id: portfolioAccountId } = await seedPortfolioAccount({
      profileId,
      name: 'PEA',
      kind: 'PEA',
    });
    const { id: portfolioPositionId } = await seedPortfolioPosition({
      accountId: portfolioAccountId,
      label: 'ETF',
      assetType: 'ETF',
    });
    const date = new Date('2026-03-10');
    const split = await prisma.portfolioCorporateAction.create({
      data: {
        portfolioAccountId,
        portfolioPositionId,
        kind: 'SPLIT',
        effectiveAt: date,
        intradayOrder: 1,
        ratioNumerator: 2,
        ratioDenominator: 1,
        resultingQuantity: 4,
        resultingQuantitySource: 'REPORTED',
      },
    });
    const rows = Array.from({ length: 1202 }, (_, i) => ({
      id: 'deposit-' + String(i).padStart(4, '0'),
      amount: 10,
      portfolioAccountId,
      kind: 'CASH_DEPOSIT' as const,
      createdAt: date,
      executedAt: date,
      intradayOrder: i === 0 ? 2 : 0,
      corporateActionId: i === 0 ? split.id : null,
    }));
    await prisma.portfolioTransaction.createMany({ data: rows });
    const term = await seedPortfolioAccount({
      profileId,
      name: 'CAT',
      kind: 'TERM_DEPOSIT',
    });
    await prisma.portfolioTermDepositContract.create({
      data: {
        portfolioAccountId: term.id,
        principalAmount: 1000,
        annualGrossRateBps: 275,
        maturityDate: date,
        interestPaymentFrequency: 'AT_MATURITY',
      },
    });
    const data = await findProfileDataExport({ profileId, userId });
    const accounts = data?.profile.portfolioAccounts;
    const pea = accounts?.find((a) => a.id === portfolioAccountId);
    expect(pea?.transactions.map((row) => row.id)).toEqual(
      [...rows.slice(1), rows[0]!].map((row) => row.id),
    );
    expect(pea?.transactions.at(-1)).toMatchObject({
      corporateActionId: split.id,
      intradayOrder: 2,
    });
    expect(pea?.corporateActions).toMatchObject([
      { id: split.id, ratioNumerator: 2 },
    ]);
    expect(
      accounts?.find((a) => a.id === term.id)?.termDepositContract
        ?.annualGrossRateBps,
    ).toBe(275);
  });
});
