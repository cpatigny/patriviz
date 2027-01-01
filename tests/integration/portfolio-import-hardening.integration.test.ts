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
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/lib/generated/prisma/client';

jest.mock('@/lib/prisma', () => ({
  prisma: new PrismaClient({
    adapter: new PrismaPg(process.env.DATABASE_URL!),
  }),
}));
import { prisma } from '@/lib/prisma';
import {
  withBillingQuotaLock,
  assertCanCreatePortfolioTransactions,
} from '@/lib/billing/billing-usage';
import {
  applyPortfolioTransactionsImportBatch,
  stagePortfolioTransactionsCsv,
} from '@/lib/portfolio/imports/portfolio-transaction-imports';
import {
  applyPortfolioValuationsImportBatch,
  stagePortfolioValuationsCsv,
} from '@/lib/portfolio/imports/portfolio-valuation-imports';
import { updatePrismaPortfolioImportBatchStatus } from '@/lib/portfolio/imports/portfolio-import-repository';
import {
  disconnectTestDb,
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioCorporateAction,
  seedPortfolioTransaction,
  seedPortfolioPosition,
  seedUser,
} from '../support/test-auth-db';

const header =
  'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id';

async function setup() {
  const { profileId } = await seedUser({
    email: 'csv@example.test',
    name: 'CSV',
  });
  const { id: portfolioAccountId } = await seedPortfolioAccount({
    profileId,
    name: 'PEA',
    kind: 'PEA',
    openedAt: new Date('2020-01-01'),
  });
  const scope = { profileId, portfolioAccountId };
  async function stage(
    rows = ['2025-01-01;VERSEMENT;;;;;;100;;EUR;Apport;one'],
  ) {
    const batch = await stagePortfolioTransactionsCsv({
      ...scope,
      text: [header, ...rows].join('\n'),
    });
    if (!batch) throw new Error('Failed to stage test rows');
    return { ...scope, batchId: batch.id };
  }
  return { scope, stage };
}

describe('portfolio import invariants', () => {
  beforeEach(async () => {
    await resetTestAuthState();
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await disconnectTestDb();
  });
  it('serializes competing batches, rejects terminal states and retains broker IDs after preview cleanup', async () => {
    const { stage } = await setup();
    const rejected = await stage();
    await updatePrismaPortfolioImportBatchStatus({
      ...rejected,
      status: 'REJECTED',
    });
    await expect(
      applyPortfolioTransactionsImportBatch(rejected),
    ).resolves.toMatchObject({ ok: false });
    const first = await stage();
    const second = await stage();
    const results = await Promise.all(
      [first, second].map(applyPortfolioTransactionsImportBatch),
    );
    expect(results.map((r) => (r.ok ? r.appliedRows : null)).sort()).toEqual([
      0, 1,
    ]);
    await expect(
      applyPortfolioTransactionsImportBatch(first),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      updatePrismaPortfolioImportBatchStatus({ ...first, status: 'REJECTED' }),
    ).resolves.toBe(false);
    await prisma.portfolioImportBatch.deleteMany({
      where: { profileId: first.profileId },
    });
    const changed = await stage([
      '2025-02-01;VERSEMENT;;;;;;200;;EUR;Revised;one',
    ]);
    await expect(
      applyPortfolioTransactionsImportBatch(changed),
    ).resolves.toMatchObject({ appliedRows: 0, failedRows: 1 });
    expect(await prisma.portfolioTransaction.count()).toBe(1);
  });
  it('refreshes an existing split after a backdated sale within one batch', async () => {
    const { scope, stage } = await setup();
    const accountId = scope.portfolioAccountId;
    const position = await seedPortfolioPosition({
      accountId,
      label: 'ETF World',
      assetType: 'ETF',
      symbol: 'CW8',
    });
    await seedPortfolioTransaction({
      accountId,
      portfolioPositionId: position.id,
      kind: 'POSITION_OPENING',
      amount: '100.00',
      quantity: '10',
      unitPrice: '10.00',
      executedAt: new Date('2025-01-01'),
    });
    await seedPortfolioCorporateAction({
      accountId,
      positionId: position.id,
      kind: 'SPLIT',
      effectiveAt: new Date('2025-02-01'),
      ratioNumerator: 2,
      ratioDenominator: 1,
      resultingQuantity: '20',
    });
    const batch = await stage([
      '2025-01-15;VENTE;ETF World;;CW8;5;;50;;EUR;Earlier;earlier',
      '2025-02-02;VENTE;ETF World;;CW8;20;;100;;EUR;Exit;exit',
      '2025-02-03;VENTE;ETF World;;CW8;1;;5;;EUR;Oversell;oversell',
    ]);
    await expect(
      applyPortfolioTransactionsImportBatch(batch),
    ).resolves.toMatchObject({ appliedRows: 2, failedRows: 1 });
    expect(
      await prisma.portfolioTransaction.count({
        where: { portfolioAccountId: accountId, importExternalId: 'exit' },
      }),
    ).toBe(1);
  });
  it('flushes trades before a split and validates subsequent same-day sales against the new quantity', async () => {
    const { scope } = await setup();
    await seedPortfolioPosition({
      accountId: scope.portfolioAccountId,
      label: 'ETF World',
      assetType: 'ETF',
      symbol: 'CW8',
    });
    const batch = await stagePortfolioTransactionsCsv({
      ...scope,
      text: [
        header +
          ';ratio_numerator;ratio_denominator;resulting_quantity;intraday_order',
        '2025-01-01;VERSEMENT;;;;;;100;;EUR;Apport;deposit;;;;',
        '2025-01-01;ACHAT;ETF World;;CW8;2;;100;;EUR;Buy;buy;;;;',
        '2025-01-01;SPLIT;ETF World;;CW8;;;;;;Split;split;2;1;;',
        '2025-01-01;VENTE;ETF World;;CW8;4;;120;;EUR;Sell;sell;;;;',
        '2025-01-01;VENTE;ETF World;;CW8;1;;30;;EUR;Oversell;oversell;;;;',
      ].join('\n'),
    });
    await expect(
      applyPortfolioTransactionsImportBatch({ ...scope, batchId: batch!.id }),
    ).resolves.toMatchObject({ appliedRows: 4, failedRows: 1 });
    expect(await prisma.portfolioCorporateAction.count()).toBe(1);
    expect(await prisma.portfolioTransaction.count()).toBe(3);
  });
  it('revalidates dates against the locked account, including changes made after preview', async () => {
    const { stage } = await setup();
    const input = await stage();
    await prisma.portfolioAccount.update({
      where: { id: input.portfolioAccountId },
      data: { openedAt: new Date('2025-03-01') },
    });
    await expect(
      applyPortfolioTransactionsImportBatch(input),
    ).resolves.toMatchObject({ appliedRows: 0, failedRows: 1 });
    expect(await prisma.portfolioTransaction.count()).toBe(0);
  });
  it('rolls back both batch status and writes when a quota-locked operation fails', async () => {
    const { stage } = await setup();
    const input = await stage();
    await expect(
      withBillingQuotaLock(input.profileId, async () => {
        expect(
          await assertCanCreatePortfolioTransactions(input.profileId, 1),
        ).toEqual({ ok: true });
        expect(
          await applyPortfolioTransactionsImportBatch(input),
        ).toMatchObject({ appliedRows: 1 });
        throw new Error('synthetic rollback');
      }),
    ).rejects.toThrow('synthetic rollback');
    expect(await prisma.portfolioTransaction.count()).toBe(0);
    expect(
      await prisma.portfolioImportBatch.findUnique({
        where: { id: input.batchId },
      }),
    ).toMatchObject({ status: 'STAGED' });
  });
  it.each([100, 500, 2000])(
    'applies %i otherwise identical deposits with distinct broker identities',
    async (count) => {
      const { stage } = await setup();
      const input = await stage(
        Array.from(
          { length: count },
          (_, index) =>
            '2025-01-01;VERSEMENT;;;;;;100;;EUR;Apport;broker-' + index,
        ),
      );
      await expect(
        withBillingQuotaLock(input.profileId, () =>
          applyPortfolioTransactionsImportBatch(input),
        ),
      ).resolves.toMatchObject({ appliedRows: count, failedRows: 0 });
      expect(await prisma.portfolioTransaction.count()).toBe(count);
      expect(
        await prisma.portfolioTransaction.findFirst({
          orderBy: { intradayOrder: 'desc' },
        }),
      ).toMatchObject({ intradayOrder: count - 1 });
    },
    30000,
  );
  it('rejects pre-opening rows and all conflicting valuations while preserving valid dates', async () => {
    const { scope, stage } = await setup();
    await seedPortfolioPosition({
      accountId: scope.portfolioAccountId,
      label: 'ETF',
      assetType: 'ETF',
    });
    const movements = await stage([
      '2019-01-01;VERSEMENT;;;;;;100;;EUR;Apport;one',
    ]);
    await expect(
      applyPortfolioTransactionsImportBatch(movements),
    ).resolves.toMatchObject({ appliedRows: 0, failedRows: 1 });
    const values = await stagePortfolioValuationsCsv({
      ...scope,
      text: [
        'date;position_label;isin;symbol;value;currency',
        '2019-01-01;ETF;;;200;EUR',
        '2025-01-01;ETF;;;500;EUR',
        '2025-01-01;ETF;;;600;EUR',
        '2025-01-02;ETF;;;700;EUR',
      ].join('\n'),
    });
    await expect(
      applyPortfolioValuationsImportBatch({ ...scope, batchId: values!.id }),
    ).resolves.toMatchObject({ appliedRows: 1, failedRows: 3 });
    expect(await prisma.portfolioValuationSnapshot.count()).toBe(1);
  });
});
