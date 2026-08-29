/**
 * @jest-environment node
 */

import '../../scripts/load-test-env.mjs';

import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { pool } from '../support/test-db-lifecycle';

jest.doMock('@/lib/prisma', () => {
  return {
    prisma: {
      $transaction: async (operations: Promise<unknown>[]) =>
        Promise.all(operations),
      billingSubscription: {
        async findUnique(input: { where: { profileId?: string } }) {
          const result = await pool.query(
            `SELECT "profileId", "plan", "subscriptionStatus", "stripeCustomerId", "stripeSubscriptionId", "priceId", "currentPeriodEnd", "cancelAtPeriodEnd", "lastStripeSyncAt"
             FROM "BillingSubscription"
             WHERE "profileId" = $1
             LIMIT 1`,
            [input.where.profileId],
          );

          return result.rows[0] ?? null;
        },
      },
      portfolioAccount: {
        async count(input: { where: { profileId: string } }) {
          const result = await pool.query(
            `SELECT COUNT(*)::int AS "count"
             FROM "PortfolioAccount"
             WHERE "profileId" = $1`,
            [input.where.profileId],
          );

          return Number(result.rows[0]?.count ?? 0);
        },
      },
      portfolioPosition: {
        async count(input: {
          where: { portfolioAccount: { profileId: string } };
        }) {
          const result = await pool.query(
            `SELECT COUNT(*)::int AS "count"
             FROM "PortfolioPosition"
             INNER JOIN "PortfolioAccount"
               ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
             WHERE "PortfolioAccount"."profileId" = $1`,
            [input.where.portfolioAccount.profileId],
          );

          return Number(result.rows[0]?.count ?? 0);
        },
      },
      portfolioCorporateAction: {
        async count(input: {
          where: { portfolioAccount: { profileId: string } };
        }) {
          const result = await pool.query(
            `SELECT COUNT(*)::int AS "count"
             FROM "PortfolioCorporateAction"
             INNER JOIN "PortfolioAccount"
               ON "PortfolioAccount"."id" = "PortfolioCorporateAction"."portfolioAccountId"
             WHERE "PortfolioAccount"."profileId" = $1`,
            [input.where.portfolioAccount.profileId],
          );

          return Number(result.rows[0]?.count ?? 0);
        },
      },
      portfolioTaxLot: {
        async count(input: {
          where: { portfolioAccount: { profileId: string } };
        }) {
          const result = await pool.query(
            `SELECT COUNT(*)::int AS "count"
             FROM "PortfolioTaxLot"
             INNER JOIN "PortfolioAccount"
               ON "PortfolioAccount"."id" = "PortfolioTaxLot"."portfolioAccountId"
             WHERE "PortfolioAccount"."profileId" = $1`,
            [input.where.portfolioAccount.profileId],
          );

          return Number(result.rows[0]?.count ?? 0);
        },
      },
      portfolioTransaction: {
        async count(input: {
          where: { portfolioAccount: { profileId: string } };
        }) {
          const result = await pool.query(
            `SELECT COUNT(*)::int AS "count"
             FROM "PortfolioTransaction"
             INNER JOIN "PortfolioAccount"
               ON "PortfolioAccount"."id" = "PortfolioTransaction"."portfolioAccountId"
             WHERE "PortfolioAccount"."profileId" = $1`,
            [input.where.portfolioAccount.profileId],
          );

          return Number(result.rows[0]?.count ?? 0);
        },
      },
      portfolioValuationSnapshot: {
        async count(input: {
          where: {
            portfolioPosition: { portfolioAccount: { profileId: string } };
          };
        }) {
          const result = await pool.query(
            `SELECT COUNT(*)::int AS "count"
             FROM "PortfolioValuationSnapshot"
             INNER JOIN "PortfolioPosition"
               ON "PortfolioPosition"."id" = "PortfolioValuationSnapshot"."portfolioPositionId"
             INNER JOIN "PortfolioAccount"
               ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
             WHERE "PortfolioAccount"."profileId" = $1`,
            [input.where.portfolioPosition.portfolioAccount.profileId],
          );

          return Number(result.rows[0]?.count ?? 0);
        },
      },
    },
  };
});

import {
  BILLING_QUOTA_ERROR_MESSAGES,
  BILLING_SAFETY_CAP_ERROR_MESSAGES,
} from '@/lib/billing/billing-quota-messages';
import { PORTFOLIO_SAFETY_CAPS } from '@/lib/billing/portfolio-safety-caps';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';

import {
  disconnectTestDb,
  resetTestAuthState,
  seedActiveBillingSubscription,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTaxLot,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  seedUser,
} from '../support/test-auth-db';

describe('billing usage integration', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('counts real profile usage across all quota dimensions', async () => {
    const user = await seedUser({
      email: 'billing-usage@example.com',
      name: 'Billing Usage',
    });
    const otherUser = await seedUser({
      email: 'other-billing-usage@example.com',
      name: 'Other Billing Usage',
    });

    const activeAccount = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'PEA actif',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
    const archivedAccount = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'PEA archivé',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
      isArchived: true,
    });
    const otherAccount = await seedPortfolioAccount({
      profileId: otherUser.profileId,
      name: 'PEA autre profil',
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });

    const activePosition = await seedPortfolioPosition({
      accountId: activeAccount.id,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      label: 'ETF actif',
    });
    const archivedPosition = await seedPortfolioPosition({
      accountId: activeAccount.id,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      isArchived: true,
      label: 'Action archivée',
    });
    const archivedAccountPosition = await seedPortfolioPosition({
      accountId: archivedAccount.id,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      label: 'ETF compte archivé',
    });
    await seedPortfolioPosition({
      accountId: otherAccount.id,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      label: 'ETF autre profil',
    });

    await seedPortfolioTransaction({
      accountId: activeAccount.id,
      amount: '100.00',
      executedAt: new Date('2026-01-03T00:00:00.000Z'),
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    });
    await seedPortfolioTransaction({
      accountId: archivedAccount.id,
      amount: '200.00',
      executedAt: new Date('2026-01-04T00:00:00.000Z'),
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    });
    await seedPortfolioTransaction({
      accountId: otherAccount.id,
      amount: '300.00',
      executedAt: new Date('2026-01-05T00:00:00.000Z'),
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    });

    await seedPortfolioTaxLot({
      accountId: activeAccount.id,
      acquiredAt: new Date('2026-02-01T00:00:00.000Z'),
      amount: '100.00',
      kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
    });
    await seedPortfolioTaxLot({
      accountId: archivedAccount.id,
      acquiredAt: new Date('2026-02-02T00:00:00.000Z'),
      amount: '200.00',
      kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
    });
    await seedPortfolioTaxLot({
      accountId: otherAccount.id,
      acquiredAt: new Date('2026-02-03T00:00:00.000Z'),
      amount: '300.00',
      kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
    });

    await seedPortfolioValuationSnapshot({
      positionId: activePosition.id,
      valuedAt: new Date('2026-03-01T00:00:00.000Z'),
      value: '1000.00',
    });
    await seedPortfolioValuationSnapshot({
      positionId: archivedPosition.id,
      valuedAt: new Date('2026-03-02T00:00:00.000Z'),
      value: '2000.00',
    });
    await seedPortfolioValuationSnapshot({
      positionId: archivedAccountPosition.id,
      valuedAt: new Date('2026-03-03T00:00:00.000Z'),
      value: '3000.00',
    });

    const { countBillingQuotaUsage } = await importBillingUsageModules();

    await expect(countBillingQuotaUsage(user.profileId)).resolves.toEqual({
      portfolioAccountCount: 2,
      portfolioPositionCount: 3,
      portfolioTransactionCount: 2,
      taxHistoryEntryCount: 2,
      valuationCount: 3,
    });
  });

  it('enforces free quota decisions from real DB counters', async () => {
    const user = await seedUser({
      email: 'free-billing-usage@example.com',
      name: 'Free Billing Usage',
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'Compte gratuit',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    });

    const positions = [];
    for (let index = 0; index < 10; index += 1) {
      positions.push(
        await seedPortfolioPosition({
          accountId: account.id,
          assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
          label: `Crypto ${index + 1}`,
        }),
      );
    }

    for (let index = 0; index < 50; index += 1) {
      await seedPortfolioTransaction({
        accountId: account.id,
        amount: '10.00',
        executedAt: new Date(
          `2026-01-${String((index % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
        ),
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
      });
    }

    for (let index = 0; index < 100; index += 1) {
      await seedPortfolioTaxLot({
        accountId: account.id,
        acquiredAt: new Date(
          `2026-02-${String((index % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
        ),
        amount: '10.00',
        kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
      });
    }

    for (let index = 0; index < 10; index += 1) {
      await seedPortfolioValuationSnapshot({
        positionId: positions[index]!.id,
        valuedAt: new Date('2026-03-01T00:00:00.000Z'),
        value: '100.00',
      });
    }

    const {
      assertCanCreatePortfolioPositions,
      assertCanCreatePortfolioTransactions,
      assertCanCreateTaxHistoryEntries,
      assertCanCreateValuations,
    } = await importBillingUsageModules();

    await expect(
      assertCanCreatePortfolioPositions(user.profileId, 1),
    ).resolves.toEqual({
      message: BILLING_QUOTA_ERROR_MESSAGES.positions,
      ok: false,
    });
    await expect(
      assertCanCreatePortfolioTransactions(user.profileId, 1),
    ).resolves.toEqual({
      message: BILLING_QUOTA_ERROR_MESSAGES.transactions,
      ok: false,
    });
    await expect(
      assertCanCreateTaxHistoryEntries(user.profileId, 1),
    ).resolves.toEqual({
      message: BILLING_QUOTA_ERROR_MESSAGES.taxHistoryEntries,
      ok: false,
    });
    await expect(assertCanCreateValuations(user.profileId, 1)).resolves.toEqual(
      {
        message: BILLING_QUOTA_ERROR_MESSAGES.valuations,
        ok: false,
      },
    );
  });

  it('keeps paid plans within high technical caps for free-only counters', async () => {
    const user = await seedUser({
      email: 'essential-billing-usage@example.com',
      name: 'Essential Billing Usage',
    });
    await seedActiveBillingSubscription({
      plan: 'ESSENTIAL',
      profileId: user.profileId,
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'Compte essentiel',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    });

    for (let index = 0; index < 11; index += 1) {
      await seedPortfolioPosition({
        accountId: account.id,
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
        label: `Crypto essentielle ${index + 1}`,
      });
    }

    const {
      assertCanCreatePortfolioPositions,
      assertCanCreatePortfolioTransactions,
      assertCanCreateTaxHistoryEntries,
      getProfileBillingUsage,
    } = await importBillingUsageModules();
    const usage = await getProfileBillingUsage(user.profileId);

    expect(usage.entitlements.accessPlan).toBe('ESSENTIAL');
    await expect(
      assertCanCreatePortfolioPositions(user.profileId, 100),
    ).resolves.toEqual({ ok: true });
    await expect(
      assertCanCreatePortfolioTransactions(user.profileId, 100),
    ).resolves.toEqual({ ok: true });
    await expect(
      assertCanCreateTaxHistoryEntries(user.profileId, 100),
    ).resolves.toEqual({ ok: true });
  });

  it('blocks paid users at technical safety caps with non-upgrade messages', async () => {
    const user = await seedUser({
      email: 'pro-safety-cap@example.com',
      name: 'Pro Safety Cap',
    });
    await seedActiveBillingSubscription({
      plan: 'PRO',
      profileId: user.profileId,
    });
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: 'Compte pro',
      kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    });

    await seedPortfolioPosition({
      accountId: account.id,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
      label: 'Crypto plafonnée',
    });

    const {
      assertCanCreatePortfolioPositions,
      assertCanCreatePortfolioTransactions,
      assertCanCreateTaxHistoryEntries,
      assertCanCreateValuations,
    } = await importBillingUsageModules();

    await expect(
      assertCanCreatePortfolioPositions(
        user.profileId,
        PORTFOLIO_SAFETY_CAPS.positions,
      ),
    ).resolves.toEqual({
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.positions,
      ok: false,
    });
    await expect(
      assertCanCreatePortfolioTransactions(
        user.profileId,
        PORTFOLIO_SAFETY_CAPS.transactions + 1,
      ),
    ).resolves.toEqual({
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.transactions,
      ok: false,
    });
    await expect(
      assertCanCreateTaxHistoryEntries(
        user.profileId,
        PORTFOLIO_SAFETY_CAPS.taxHistoryEntries + 1,
      ),
    ).resolves.toEqual({
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.taxHistoryEntries,
      ok: false,
    });
    await expect(
      assertCanCreateValuations(
        user.profileId,
        PORTFOLIO_SAFETY_CAPS.valuations + 1,
      ),
    ).resolves.toEqual({
      message: BILLING_SAFETY_CAP_ERROR_MESSAGES.valuations,
      ok: false,
    });
  });
});

async function importBillingUsageModules() {
  const [repository, usage] = await Promise.all([
    import('@/lib/billing/billing-repository'),
    import('@/lib/billing/billing-usage'),
  ]);

  return {
    ...repository,
    ...usage,
  };
}
