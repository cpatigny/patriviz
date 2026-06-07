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

const PROFILE_DATA_EXPORT_TRANSACTION_SELECT = {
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
  const [user, profile] = await Promise.all([
    prisma.user.findFirst({
      where: {
        deletedAt: null,
        id: input.userId,
        profileId: input.profileId,
      },
      select: PROFILE_DATA_EXPORT_USER_SELECT,
    }),
    prisma.profile.findFirst({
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

  const portfolioAccounts = await findPortfolioAccountExports(input.profileId);

  return {
    exportedAt: new Date(),
    profile: {
      ...profile,
      portfolioAccounts,
    },
    schemaVersion: 1,
    user,
  };
}

async function findPortfolioAccountExports(profileId: string) {
  const accounts = await findPortfolioAccountsPage(profileId);

  return Promise.all(
    accounts.map(async (account) => {
      const [positions, taxImportBatches, taxLots, transactions] =
        await Promise.all([
          findPositionExports(account.id),
          findTaxImportBatchExports(account.id),
          findTaxLotsPage(account.id),
          findTransactionsPage(account.id),
        ]);

      return {
        ...account,
        positions,
        taxImportBatches,
        taxLots,
        transactions,
      };
    }),
  );
}

async function findPositionExports(portfolioAccountId: string) {
  const positions = await findPositionsPage(portfolioAccountId);

  return Promise.all(
    positions.map(async (position) => ({
      ...position,
      valuationSnapshots: await findValuationSnapshotsPage(position.id),
    })),
  );
}

async function findTaxImportBatchExports(portfolioAccountId: string) {
  const batches = await findTaxImportBatchesPage(portfolioAccountId);

  return Promise.all(
    batches.map(async (batch) => ({
      ...batch,
      rows: await findTaxImportRowsPage(batch.id),
    })),
  );
}

async function findPortfolioAccountsPage(profileId: string) {
  const records = [];
  let skip = 0;

  while (true) {
    const page = await prisma.portfolioAccount.findMany({
      orderBy: { createdAt: 'asc' },
      select: PROFILE_DATA_EXPORT_ACCOUNT_SELECT,
      skip,
      take: DATA_EXPORT_PAGE_SIZE,
      where: { profileId },
    });

    records.push(...page);

    if (page.length < DATA_EXPORT_PAGE_SIZE) {
      return records;
    }

    skip += DATA_EXPORT_PAGE_SIZE;
  }
}

async function findPositionsPage(portfolioAccountId: string) {
  const records = [];
  let skip = 0;

  while (true) {
    const page = await prisma.portfolioPosition.findMany({
      orderBy: { createdAt: 'asc' },
      select: PROFILE_DATA_EXPORT_POSITION_SELECT,
      skip,
      take: DATA_EXPORT_PAGE_SIZE,
      where: { portfolioAccountId },
    });

    records.push(...page);

    if (page.length < DATA_EXPORT_PAGE_SIZE) {
      return records;
    }

    skip += DATA_EXPORT_PAGE_SIZE;
  }
}

async function findValuationSnapshotsPage(portfolioPositionId: string) {
  const records = [];
  let skip = 0;

  while (true) {
    const page = await prisma.portfolioValuationSnapshot.findMany({
      orderBy: [{ valuedAt: 'asc' }, { createdAt: 'asc' }],
      select: PROFILE_DATA_EXPORT_VALUATION_SELECT,
      skip,
      take: DATA_EXPORT_PAGE_SIZE,
      where: { portfolioPositionId },
    });

    records.push(...page);

    if (page.length < DATA_EXPORT_PAGE_SIZE) {
      return records;
    }

    skip += DATA_EXPORT_PAGE_SIZE;
  }
}

async function findTaxImportBatchesPage(portfolioAccountId: string) {
  const records = [];
  let skip = 0;

  while (true) {
    const page = await prisma.portfolioTaxImportBatch.findMany({
      orderBy: { createdAt: 'asc' },
      select: PROFILE_DATA_EXPORT_TAX_IMPORT_BATCH_SELECT,
      skip,
      take: DATA_EXPORT_PAGE_SIZE,
      where: { portfolioAccountId },
    });

    records.push(...page);

    if (page.length < DATA_EXPORT_PAGE_SIZE) {
      return records;
    }

    skip += DATA_EXPORT_PAGE_SIZE;
  }
}

async function findTaxImportRowsPage(batchId: string) {
  const records = [];
  let skip = 0;

  while (true) {
    const page = await prisma.portfolioTaxImportRow.findMany({
      orderBy: { rowIndex: 'asc' },
      select: PROFILE_DATA_EXPORT_TAX_IMPORT_ROW_SELECT,
      skip,
      take: DATA_EXPORT_PAGE_SIZE,
      where: { batchId },
    });

    records.push(...page);

    if (page.length < DATA_EXPORT_PAGE_SIZE) {
      return records;
    }

    skip += DATA_EXPORT_PAGE_SIZE;
  }
}

async function findTaxLotsPage(portfolioAccountId: string) {
  const records = [];
  let skip = 0;

  while (true) {
    const page = await prisma.portfolioTaxLot.findMany({
      orderBy: [{ acquiredAt: 'asc' }, { createdAt: 'asc' }],
      select: PROFILE_DATA_EXPORT_TAX_LOT_SELECT,
      skip,
      take: DATA_EXPORT_PAGE_SIZE,
      where: { portfolioAccountId },
    });

    records.push(...page);

    if (page.length < DATA_EXPORT_PAGE_SIZE) {
      return records;
    }

    skip += DATA_EXPORT_PAGE_SIZE;
  }
}

async function findTransactionsPage(portfolioAccountId: string) {
  const records = [];
  let skip = 0;

  while (true) {
    const page = await prisma.portfolioTransaction.findMany({
      orderBy: [{ executedAt: 'asc' }, { createdAt: 'asc' }],
      select: PROFILE_DATA_EXPORT_TRANSACTION_SELECT,
      skip,
      take: DATA_EXPORT_PAGE_SIZE,
      where: { portfolioAccountId },
    });

    records.push(...page);

    if (page.length < DATA_EXPORT_PAGE_SIZE) {
      return records;
    }

    skip += DATA_EXPORT_PAGE_SIZE;
  }
}
