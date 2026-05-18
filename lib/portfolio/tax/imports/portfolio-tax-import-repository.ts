/**
 * @fileoverview Prisma-backed staging repository for fiscal import batches.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { PORTFOLIO_TAX_IMPORT_ROW_STATUSES } from '@/lib/constants/portfolio';
import type {
  PortfolioTaxImportKind,
  PortfolioTaxImportRowStatus,
  PortfolioTaxImportStatus,
} from '@/lib/types/portfolio';

import { getActivePortfolioAccountOwnershipFilter } from '../../portfolio-account-access-repository';
import { findPrismaPortfolioPositionByLabelForProfileAndAccountInTransaction } from '../../portfolio-position-repository';
import {
  createPrismaPortfolioTaxLotInTransaction,
  findPrismaDuplicatePortfolioTaxLotForProfileInTransaction,
  type PersistPortfolioTaxLotInput,
} from '../lots/portfolio-tax-lot-repository';

export type PortfolioTaxImportBatchSummary = {
  createdAt: Date;
  fileName: string | null;
  id: string;
  kind: PortfolioTaxImportKind;
  portfolioAccountId: string | null;
  profileId: string;
  rowCount: number;
  status: PortfolioTaxImportStatus;
  updatedAt: Date;
};

export type PortfolioTaxImportRowSummary = {
  errorMessage: string | null;
  id: string;
  normalizedData: Prisma.JsonValue | null;
  rawData: Prisma.JsonValue;
  rowIndex: number;
  status: PortfolioTaxImportRowStatus;
};

export type PortfolioTaxImportRowStatusCounts = Record<
  PortfolioTaxImportRowStatus,
  number
>;

export type PortfolioTaxImportBatchWithRows = PortfolioTaxImportBatchSummary & {
  rowStatusCounts?: PortfolioTaxImportRowStatusCounts;
  rows: PortfolioTaxImportRowSummary[];
  visibleRowCount?: number;
};

export type PortfolioTaxImportBatchPage = {
  currentPage: number;
  items: PortfolioTaxImportBatchWithRows[];
  pageCount: number;
  totalCount: number;
};

export type PortfolioTaxImportBatchPageInput = {
  accountId: string;
  currentPage: number;
  pageSize: number;
  profileId: string;
  rowPreviewSize: number;
};

/**
 * Deletes every tax import batch owned by one profile. Import rows cascade from
 * the batch, while tax lots are removed by the tax-lot repository first.
 *
 * @param transaction Prisma transaction client used by the caller's atomic
 * account-deletion workflow.
 * @param profileId Profile whose import batches should be removed.
 * @returns Prisma delete result for the removed import batches.
 */
export async function deletePrismaPortfolioTaxImportBatchesByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioTaxImportBatch.deleteMany({
    where: { profileId },
  });
}

export type ApplyPortfolioTaxImportBatchTransactionContext = {
  batch: PortfolioTaxImportBatchWithRows;
  createPortfolioTaxLot: (
    input: PersistPortfolioTaxLotInput,
  ) => ReturnType<typeof createPrismaPortfolioTaxLotInTransaction>;
  findDuplicatePortfolioTaxLot: (
    input: PersistPortfolioTaxLotInput,
  ) => ReturnType<
    typeof findPrismaDuplicatePortfolioTaxLotForProfileInTransaction
  >;
  findPortfolioPositionByLabel: (input: {
    accountId: string;
    label: string;
    profileId: string;
  }) => ReturnType<
    typeof findPrismaPortfolioPositionByLabelForProfileAndAccountInTransaction
  >;
  findTaxLotBySourceImportRowId: (
    sourceImportRowId: string,
  ) => Promise<{ id: string } | null>;
  updateBatchStatus: (status: PortfolioTaxImportStatus) => Promise<boolean>;
  updateRowsStatus: (input: {
    errorMessage?: string | null;
    rowIds: readonly string[];
    status: PortfolioTaxImportRowStatus;
  }) => Promise<number>;
};

export type PortfolioTaxImportRowInput = {
  errorMessage?: string | null;
  normalizedData?: Prisma.InputJsonValue | null;
  rawData: Prisma.InputJsonValue;
  rowIndex: number;
  status?: PortfolioTaxImportRowStatus;
};

export type CreatePortfolioTaxImportBatchInput = {
  fileName?: string | null;
  kind: PortfolioTaxImportKind;
  metadata?: Prisma.InputJsonValue | null;
  portfolioAccountId?: string | null;
  profileId: string;
  rows: readonly PortfolioTaxImportRowInput[];
  status?: PortfolioTaxImportStatus;
};

/**
 * Creates one fiscal import batch and its staged rows.
 *
 * @param input Profile-scoped batch metadata and staged rows.
 * @returns Created batch summary, or `null` when a scoped account is not owned
 * by the profile.
 */
export async function createPrismaPortfolioTaxImportBatch(
  input: CreatePortfolioTaxImportBatchInput,
): Promise<PortfolioTaxImportBatchSummary | null> {
  return prisma.$transaction(async (transaction) => {
    const portfolioAccountId = input.portfolioAccountId
      ? await getOwnedPortfolioAccountId({
          accountId: input.portfolioAccountId,
          profileId: input.profileId,
          transaction,
        })
      : null;

    if (input.portfolioAccountId && !portfolioAccountId) {
      return null;
    }

    const batch = await transaction.portfolioTaxImportBatch.create({
      data: {
        fileName: input.fileName ?? null,
        kind: input.kind,
        ...(input.metadata ? { metadata: input.metadata } : {}),
        portfolioAccountId,
        profileId: input.profileId,
        rowCount: input.rows.length,
        rows: {
          create: input.rows.map((row) => ({
            errorMessage: row.errorMessage ?? null,
            ...(row.normalizedData
              ? { normalizedData: row.normalizedData }
              : {}),
            rawData: row.rawData,
            rowIndex: row.rowIndex,
            status: row.status ?? 'PENDING',
          })),
        },
        status: input.status ?? 'STAGED',
      },
      select: portfolioTaxImportBatchSelect,
    });

    return batch;
  });
}

/**
 * Lists fiscal import batches created for one profile.
 *
 * @param profileId Profile whose import batches should be loaded.
 * @returns Recent import batches sorted newest first.
 */
export async function listPrismaPortfolioTaxImportBatchesByProfileId(
  profileId: string,
): Promise<PortfolioTaxImportBatchSummary[]> {
  return prisma.portfolioTaxImportBatch.findMany({
    orderBy: { createdAt: 'desc' },
    select: portfolioTaxImportBatchSelect,
    where: { profileId },
  });
}

/**
 * Lists fiscal import batches scoped to one active account owned by a profile.
 *
 * @param input Scoped profile and account identifiers.
 * @returns Recent account import batches sorted newest first.
 */
export async function listPrismaPortfolioTaxImportBatchesByAccountIdForProfile(input: {
  accountId: string;
  profileId: string;
}): Promise<PortfolioTaxImportBatchWithRows[]> {
  return prisma.portfolioTaxImportBatch.findMany({
    orderBy: { createdAt: 'desc' },
    select: portfolioTaxImportBatchWithRowsSelect,
    where: {
      portfolioAccountId: input.accountId,
      portfolioAccount: getActivePortfolioAccountOwnershipFilter(
        input.profileId,
      ),
      profileId: input.profileId,
    },
  });
}

/**
 * Lists one page of fiscal import batches for an active account, limiting the
 * preview rows loaded for each batch.
 *
 * @param input Account scope plus batch and row-preview pagination settings.
 * @returns Import batches and pagination metadata.
 */
export async function listPrismaPortfolioTaxImportBatchPageByAccountIdForProfile(
  input: PortfolioTaxImportBatchPageInput,
): Promise<PortfolioTaxImportBatchPage> {
  const where = {
    portfolioAccountId: input.accountId,
    portfolioAccount: getActivePortfolioAccountOwnershipFilter(input.profileId),
    profileId: input.profileId,
  };
  const totalCount = await prisma.portfolioTaxImportBatch.count({ where });
  const pageCount = Math.max(1, Math.ceil(totalCount / input.pageSize));
  const currentPage = Math.min(input.currentPage, pageCount);
  const batches = await prisma.portfolioTaxImportBatch.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      ...portfolioTaxImportBatchSelect,
      rows: {
        orderBy: { rowIndex: 'asc' },
        select: portfolioTaxImportRowSelect,
        take: input.rowPreviewSize,
      },
    },
    skip: (currentPage - 1) * input.pageSize,
    take: input.pageSize,
    where,
  });
  const rowStatusCountsByBatchId =
    await listPortfolioTaxImportRowStatusCountsByBatchId({
      batchIds: batches.map((batch) => batch.id),
      profileId: input.profileId,
    });

  return {
    currentPage,
    items: batches.map((batch) => ({
      ...batch,
      rowStatusCounts: getPortfolioTaxImportRowStatusCounts(
        rowStatusCountsByBatchId.get(batch.id),
      ),
      visibleRowCount: batch.rows.length,
    })),
    pageCount,
    totalCount,
  };
}

/**
 * Loads one import batch and its staged rows for the owning profile.
 *
 * @param input Scoped profile and batch identifiers.
 * @returns Batch with rows, or `null` when inaccessible.
 */
export async function getPrismaPortfolioTaxImportBatchWithRowsForProfile(input: {
  batchId: string;
  profileId: string;
}): Promise<PortfolioTaxImportBatchWithRows | null> {
  return prisma.portfolioTaxImportBatch.findFirst({
    select: portfolioTaxImportBatchWithRowsSelect,
    where: {
      id: input.batchId,
      profileId: input.profileId,
    },
  });
}

/**
 * Applies changes to one import batch inside a single transaction. The batch is
 * locked first, then rows are locked before the callback runs, which serializes
 * concurrent apply attempts for the same batch and makes the row statuses plus
 * created tax lots commit together.
 *
 * @param input Scoped profile and batch identifiers.
 * @param applyBatch Callback that validates rows and writes transaction-scoped
 * tax lots/statuses through the provided context methods.
 * @returns The callback result, or `null` when the batch is inaccessible.
 */
export async function applyPrismaPortfolioTaxImportBatchTransaction<T>(
  input: {
    batchId: string;
    profileId: string;
  },
  applyBatch: (
    context: ApplyPortfolioTaxImportBatchTransactionContext,
  ) => Promise<T>,
): Promise<T | null> {
  return prisma.$transaction(async (transaction) => {
    const [batchLock] = await transaction.$queryRaw<
      Array<{ id: string; portfolioAccountId: string | null }>
    >`
      SELECT "id", "portfolioAccountId"
      FROM "PortfolioTaxImportBatch"
      WHERE "id" = ${input.batchId}
        AND "profileId" = ${input.profileId}
      FOR UPDATE
    `;

    if (!batchLock) {
      return null;
    }

    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "PortfolioTaxImportRow"
      WHERE "batchId" = ${input.batchId}
      FOR UPDATE
    `;

    const batch = await transaction.portfolioTaxImportBatch.findFirst({
      select: portfolioTaxImportBatchWithRowsSelect,
      where: {
        id: input.batchId,
        profileId: input.profileId,
      },
    });

    if (!batch) {
      return null;
    }

    return applyBatch({
      batch,
      createPortfolioTaxLot(taxLotInput) {
        return createPrismaPortfolioTaxLotInTransaction(
          transaction,
          taxLotInput,
        );
      },
      findDuplicatePortfolioTaxLot(taxLotInput) {
        return findPrismaDuplicatePortfolioTaxLotForProfileInTransaction(
          transaction,
          taxLotInput,
        );
      },
      findPortfolioPositionByLabel(positionInput) {
        return findPrismaPortfolioPositionByLabelForProfileAndAccountInTransaction(
          transaction,
          positionInput,
        );
      },
      findTaxLotBySourceImportRowId(sourceImportRowId) {
        return transaction.portfolioTaxLot.findUnique({
          select: { id: true },
          where: { sourceImportRowId },
        });
      },
      updateBatchStatus(status) {
        return updatePrismaPortfolioTaxImportBatchStatusInTransaction(
          transaction,
          {
            batchId: input.batchId,
            profileId: input.profileId,
            status,
          },
        );
      },
      updateRowsStatus(rowInput) {
        return updatePrismaPortfolioTaxImportRowsStatusInTransaction(
          transaction,
          {
            ...rowInput,
            batchId: input.batchId,
            profileId: input.profileId,
          },
        );
      },
    });
  });
}

/**
 * Marks import rows with the same status and optionally records an error.
 *
 * @param input Scoped batch, row ids, and next row status.
 * @returns Number of rows updated.
 */
export async function updatePrismaPortfolioTaxImportRowsStatus(input: {
  batchId: string;
  errorMessage?: string | null;
  profileId: string;
  rowIds: readonly string[];
  status: PortfolioTaxImportRowStatus;
}): Promise<number> {
  if (input.rowIds.length === 0) {
    return 0;
  }

  const result = await prisma.portfolioTaxImportRow.updateMany({
    data: {
      errorMessage: input.errorMessage ?? null,
      status: input.status,
    },
    where: {
      batch: {
        profileId: input.profileId,
      },
      batchId: input.batchId,
      id: { in: [...input.rowIds] },
    },
  });

  return result.count;
}

async function updatePrismaPortfolioTaxImportRowsStatusInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    batchId: string;
    errorMessage?: string | null;
    profileId: string;
    rowIds: readonly string[];
    status: PortfolioTaxImportRowStatus;
  },
): Promise<number> {
  if (input.rowIds.length === 0) {
    return 0;
  }

  const result = await transaction.portfolioTaxImportRow.updateMany({
    data: {
      errorMessage: input.errorMessage ?? null,
      status: input.status,
    },
    where: {
      batch: {
        profileId: input.profileId,
      },
      batchId: input.batchId,
      id: { in: [...input.rowIds] },
    },
  });

  return result.count;
}

/**
 * Updates a profile-owned import batch status.
 *
 * @param input Scoped batch id and next status.
 * @returns True when a batch was updated.
 */
export async function updatePrismaPortfolioTaxImportBatchStatus(input: {
  batchId: string;
  profileId: string;
  status: PortfolioTaxImportStatus;
}): Promise<boolean> {
  const result = await prisma.portfolioTaxImportBatch.updateMany({
    data: { status: input.status },
    where: {
      id: input.batchId,
      profileId: input.profileId,
    },
  });

  return result.count > 0;
}

async function updatePrismaPortfolioTaxImportBatchStatusInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    batchId: string;
    profileId: string;
    status: PortfolioTaxImportStatus;
  },
): Promise<boolean> {
  const result = await transaction.portfolioTaxImportBatch.updateMany({
    data: { status: input.status },
    where: {
      id: input.batchId,
      profileId: input.profileId,
    },
  });

  return result.count > 0;
}

async function getOwnedPortfolioAccountId({
  accountId,
  profileId,
  transaction,
}: {
  accountId: string;
  profileId: string;
  transaction: Pick<Prisma.TransactionClient, 'portfolioAccount'>;
}) {
  const account = await transaction.portfolioAccount.findFirst({
    select: { id: true },
    where: {
      id: accountId,
      ...getActivePortfolioAccountOwnershipFilter(profileId),
    },
  });

  return account?.id ?? null;
}

async function listPortfolioTaxImportRowStatusCountsByBatchId(input: {
  batchIds: readonly string[];
  profileId: string;
}) {
  const countsByBatchId = new Map<
    string,
    Partial<PortfolioTaxImportRowStatusCounts>
  >();

  if (input.batchIds.length === 0) {
    return countsByBatchId;
  }

  const rows = await prisma.portfolioTaxImportRow.groupBy({
    _count: { _all: true },
    by: ['batchId', 'status'],
    where: {
      batch: {
        profileId: input.profileId,
      },
      batchId: { in: [...input.batchIds] },
    },
  });

  for (const row of rows) {
    const counts = countsByBatchId.get(row.batchId) ?? {};
    counts[row.status] = row._count._all;
    countsByBatchId.set(row.batchId, counts);
  }

  return countsByBatchId;
}

function getPortfolioTaxImportRowStatusCounts(
  counts?: Partial<PortfolioTaxImportRowStatusCounts>,
): PortfolioTaxImportRowStatusCounts {
  return {
    [PORTFOLIO_TAX_IMPORT_ROW_STATUSES.applied]:
      counts?.[PORTFOLIO_TAX_IMPORT_ROW_STATUSES.applied] ?? 0,
    [PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error]:
      counts?.[PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error] ?? 0,
    [PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ignored]:
      counts?.[PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ignored] ?? 0,
    [PORTFOLIO_TAX_IMPORT_ROW_STATUSES.pending]:
      counts?.[PORTFOLIO_TAX_IMPORT_ROW_STATUSES.pending] ?? 0,
    [PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready]:
      counts?.[PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready] ?? 0,
  };
}

const portfolioTaxImportBatchSelect = {
  createdAt: true,
  fileName: true,
  id: true,
  kind: true,
  portfolioAccountId: true,
  profileId: true,
  rowCount: true,
  status: true,
  updatedAt: true,
} as const;

const portfolioTaxImportRowSelect = {
  errorMessage: true,
  id: true,
  normalizedData: true,
  rawData: true,
  rowIndex: true,
  status: true,
} as const;

const portfolioTaxImportBatchWithRowsSelect = {
  ...portfolioTaxImportBatchSelect,
  rows: {
    orderBy: { rowIndex: 'asc' },
    select: portfolioTaxImportRowSelect,
  },
} as const;
