/**
 * @fileoverview Read-only repository for building a privacy-safe user data
 * export from profile-owned Patriviz records.
 */

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';

export type FindProfileDataExportInput = {
  profileId: string;
  userId: string;
};

const DATA_EXPORT_PAGE_SIZE = 500;

const PROFILE_DATA_EXPORT_USER_SELECT = {
  accounts: {
    select: {
      provider: true,
      providerAccountId: true,
      type: true,
    },
  },
  email: true,
  emailVerified: true,
  id: true,
  image: true,
  name: true,
  role: true,
} satisfies Prisma.UserSelect;

const PROFILE_DATA_EXPORT_PROFILE_SELECT = {
  createdAt: true,
  displayName: true,
  id: true,
  taxCapitalLossCarryforwardAmount: true,
  taxCapitalLossCarryforwards: {
    orderBy: { taxYear: 'asc' },
    select: {
      amount: true,
      createdAt: true,
      id: true,
      notes: true,
      taxYear: true,
      updatedAt: true,
    },
  },
  taxCapitalLossCarryforwardTaxYear: true,
  taxHouseholdStatus: true,
  taxMarginalIncomeRate: true,
  updatedAt: true,
} satisfies Prisma.ProfileSelect;

const PROFILE_DATA_EXPORT_ACCOUNT_SELECT = {
  createdAt: true,
  currency: true,
  id: true,
  institution: true,
  isArchived: true,
  kind: true,
  name: true,
  openedAt: true,
  perAnnuityStartAge: true,
  perAnnuityType: true,
  perContributionDeductibility: true,
  perDeductedContributionShareBps: true,
  taxExitMode: true,
  termDepositContract: {
    select: {
      id: true,
      principalAmount: true,
      annualGrossRateBps: true,
      maturityDate: true,
      interestPaymentFrequency: true,
      interestPaymentDetails: true,
      earlyWithdrawalTerms: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  updatedAt: true,
} satisfies Prisma.PortfolioAccountSelect;

const PROFILE_DATA_EXPORT_POSITION_SELECT = {
  assetType: true,
  bondCouponRate: true,
  bondIssuer: true,
  bondMaturityDate: true,
  bondNominalValue: true,
  createdAt: true,
  cryptoCustody: true,
  cryptoNetwork: true,
  fundProvider: true,
  fundShareClass: true,
  id: true,
  isArchived: true,
  isin: true,
  label: true,
  scpiSharePrice: true,
  scpiWithdrawalPrice: true,
  symbol: true,
  updatedAt: true,
} satisfies Prisma.PortfolioPositionSelect;

const PROFILE_DATA_EXPORT_VALUATION_SELECT = {
  portfolioPositionId: true,
  createdAt: true,
  id: true,
  source: true,
  updatedAt: true,
  value: true,
  valuedAt: true,
} satisfies Prisma.PortfolioValuationSnapshotSelect;

const PROFILE_DATA_EXPORT_TAX_IMPORT_BATCH_SELECT = {
  createdAt: true,
  fileName: true,
  id: true,
  kind: true,
  metadata: true,
  rowCount: true,
  status: true,
  updatedAt: true,
} satisfies Prisma.PortfolioTaxImportBatchSelect;

const PROFILE_DATA_EXPORT_TAX_IMPORT_ROW_SELECT = {
  batchId: true,
  createdAt: true,
  errorMessage: true,
  id: true,
  normalizedData: true,
  rawData: true,
  rowIndex: true,
  status: true,
  updatedAt: true,
} satisfies Prisma.PortfolioTaxImportRowSelect;

const PROFILE_DATA_EXPORT_TAX_LOT_SELECT = {
  acquiredAt: true,
  amount: true,
  availableAt: true,
  costBasisAmount: true,
  createdAt: true,
  currency: true,
  disposedAt: true,
  feeAmount: true,
  id: true,
  kind: true,
  metadata: true,
  notes: true,
  portfolioPositionId: true,
  productType: true,
  quantity: true,
  socialContributionsPaidAmount: true,
  sourceImportRowId: true,
  sourceTransactionId: true,
  taxableProductAmount: true,
  taxRegime: true,
  unitPrice: true,
  updatedAt: true,
} satisfies Prisma.PortfolioTaxLotSelect;

const PROFILE_DATA_EXPORT_CORPORATE_ACTION_SELECT = {
  id: true,
  portfolioPositionId: true,
  kind: true,
  effectiveAt: true,
  intradayOrder: true,
  ratioNumerator: true,
  ratioDenominator: true,
  quantityBefore: true,
  theoreticalQuantity: true,
  resultingQuantity: true,
  resultingQuantitySource: true,
  cashInLieuAmount: true,
  source: true,
  description: true,
  externalId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PortfolioCorporateActionSelect;

const PROFILE_DATA_EXPORT_TRANSACTION_SELECT = {
  importExternalId: true,
  corporateActionId: true,
  intradayOrder: true,
  amount: true,
  assetIsin: true,
  assetLabel: true,
  assetSymbol: true,
  assetType: true,
  createdAt: true,
  currency: true,
  description: true,
  executedAt: true,
  feeAmount: true,
  id: true,
  kind: true,
  portfolioPositionId: true,
  quantity: true,
  transactionGroupId: true,
  unitPrice: true,
  updatedAt: true,
} satisfies Prisma.PortfolioTransactionSelect;

/**
 * Loads the current user's exportable Patriviz data without session tokens or
 * provider secrets. Large portfolio child collections are fetched in bounded
 * pages instead of one deep nested query.
 *
 * @param input Current profile and user identifiers.
 * @returns User identity, profile settings, portfolio records, and import data.
 */
export async function findProfileDataExport(input: FindProfileDataExportInput) {
  // A unique sort breaks ties within each page. Repeatable read also prevents
  // concurrent inserts and deletes from moving rows between pages.
  return prisma.$transaction((tx) => readExportSnapshot(tx, input), {
    isolationLevel: 'RepeatableRead',
    timeout: 60_000,
  });
}

/** Read the entire export from the same authorized database snapshot. */
async function readExportSnapshot(
  tx: Prisma.TransactionClient,
  input: FindProfileDataExportInput,
) {
  const [user, profile] = await Promise.all([
    tx.user.findFirst({
      where: {
        deletedAt: null,
        id: input.userId,
        profileId: input.profileId,
      },
      select: PROFILE_DATA_EXPORT_USER_SELECT,
    }),
    tx.profile.findFirst({
      where: {
        deletedAt: null,
        id: input.profileId,
      },
      select: PROFILE_DATA_EXPORT_PROFILE_SELECT,
    }),
  ]);

  if (!user || !profile) {
    return null;
  }

  const portfolioAccounts = await findPortfolioAccountExports(
    tx,
    input.profileId,
  );

  return {
    exportedAt: new Date(),
    profile: {
      ...profile,
      portfolioAccounts,
    },
    schemaVersion: 2,
    user,
  };
}

/** Bound individual result sets without making a query per position or batch. */
async function readPages<T>(
  load: (pagination: { skip: number; take: number }) => Promise<T[]>,
) {
  const records: T[] = [];
  while (true) {
    const page = await load({
      skip: records.length,
      take: DATA_EXPORT_PAGE_SIZE,
    });
    records.push(...page);
    if (page.length < DATA_EXPORT_PAGE_SIZE) return records;
  }
}

/** Collect child rows without changing the order supplied by PostgreSQL. */
function groupRows<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    const group = groups.get(id);
    if (group) group.push(row);
    else groups.set(id, [row]);
  }
  return groups;
}

/** Limit fan-out within the single transaction to one account at a time. */
async function findPortfolioAccountExports(
  tx: Prisma.TransactionClient,
  profileId: string,
) {
  const accounts = await readPages((page) =>
    tx.portfolioAccount.findMany({
      ...page,
      where: { profileId },
      select: PROFILE_DATA_EXPORT_ACCOUNT_SELECT,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    }),
  );
  const result = [];
  for (const account of accounts) {
    const where = { portfolioAccountId: account.id };
    const positions = await readPages((page) =>
      tx.portfolioPosition.findMany({
        ...page,
        where,
        select: PROFILE_DATA_EXPORT_POSITION_SELECT,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
    const snapshots = await readPages((page) =>
      tx.portfolioValuationSnapshot.findMany({
        ...page,
        where: { portfolioPosition: where },
        select: PROFILE_DATA_EXPORT_VALUATION_SELECT,
        orderBy: [{ valuedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
    const byPosition = groupRows(snapshots, (row) => row.portfolioPositionId);
    const batches = await readPages((page) =>
      tx.portfolioTaxImportBatch.findMany({
        ...page,
        where,
        select: PROFILE_DATA_EXPORT_TAX_IMPORT_BATCH_SELECT,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
    const rows = await readPages((page) =>
      tx.portfolioTaxImportRow.findMany({
        ...page,
        where: { batch: where },
        select: PROFILE_DATA_EXPORT_TAX_IMPORT_ROW_SELECT,
        orderBy: [{ rowIndex: 'asc' }, { id: 'asc' }],
      }),
    );
    const byBatch = groupRows(rows, (row) => row.batchId);
    const taxLots = await readPages((page) =>
      tx.portfolioTaxLot.findMany({
        ...page,
        where,
        select: PROFILE_DATA_EXPORT_TAX_LOT_SELECT,
        orderBy: [{ acquiredAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
    const transactions = await readPages((page) =>
      tx.portfolioTransaction.findMany({
        ...page,
        where,
        select: PROFILE_DATA_EXPORT_TRANSACTION_SELECT,
        orderBy: [
          { executedAt: 'asc' },
          { intradayOrder: 'asc' },
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
      }),
    );
    const corporateActions = await readPages((page) =>
      tx.portfolioCorporateAction.findMany({
        ...page,
        where,
        select: PROFILE_DATA_EXPORT_CORPORATE_ACTION_SELECT,
        orderBy: [
          { effectiveAt: 'asc' },
          { intradayOrder: 'asc' },
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
      }),
    );
    result.push({
      ...account,
      corporateActions,
      positions: positions.map((position) => ({
        ...position,
        valuationSnapshots: byPosition.get(position.id) ?? [],
      })),
      taxImportBatches: batches.map((batch) => ({
        ...batch,
        rows: byBatch.get(batch.id) ?? [],
      })),
      taxLots,
      transactions,
    });
  }
  return result;
}
