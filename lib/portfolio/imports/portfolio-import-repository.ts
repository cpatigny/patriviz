/**
 * @fileoverview Prisma-backed repository for staged portfolio CSV imports.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import {
  getQuotaTransaction,
  runQuotaWrite,
} from '@/lib/billing/quota-transaction';
import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_IMPORT_ROW_STATUSES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioImportKind,
  PortfolioImportRowStatus,
  PortfolioImportStatus,
} from '@/lib/types/portfolio';

import { getActivePortfolioAccountOwnershipFilter } from '../portfolio-account-access-repository';

export type PortfolioImportBatchSummary = {
  createdAt: Date;
  fileName: string | null;
  id: string;
  kind: PortfolioImportKind;
  portfolioAccountId: string;
  profileId: string;
  rowCount: number;
  status: PortfolioImportStatus;
  updatedAt: Date;
};

export type PortfolioImportRowSummary = {
  errorMessage: string | null;
  externalId: string | null;
  id: string;
  normalizedData: Prisma.JsonValue | null;
  rawData: Prisma.JsonValue;
  rowHash: string | null;
  rowIndex: number;
  status: PortfolioImportRowStatus;
};

export type PortfolioImportRowStatusCounts = Record<
  PortfolioImportRowStatus,
  number
>;

export type PortfolioImportBatchWithRows = PortfolioImportBatchSummary & {
  rowStatusCounts?: PortfolioImportRowStatusCounts;
  rows: PortfolioImportRowSummary[];
  visibleRowCount?: number;
};

export type PortfolioImportBatchPage = {
  currentPage: number;
  items: PortfolioImportBatchWithRows[];
  pageCount: number;
  totalCount: number;
};

export type PortfolioImportBatchPageInput = {
  accountId: string;
  currentPage: number;
  pageSize: number;
  profileId: string;
  rowPreviewSize: number;
};

export type CleanupExpiredPortfolioImportBatchesInput = {
  now: Date;
  take: number;
};

export type CleanupExpiredPortfolioImportBatchesResult = {
  deletedBatches: number;
  deletedRows: number;
};

export type PortfolioAppliedImportRowKeys = {
  externalIds: Set<string>;
  externallyIdentifiedTransactions?: Set<string>;
  rowHashes: Set<string>;
};

const STAGED_IMPORT_RETENTION_MS = 24 * 60 * 60 * 1000;
const REJECTED_IMPORT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const FAILED_IMPORT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const APPLIED_IMPORT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export type PortfolioImportRowInput = {
  errorMessage?: string | null;
  externalId?: string | null;
  normalizedData?: Prisma.InputJsonValue | null;
  rawData: Prisma.InputJsonValue;
  rowHash?: string | null;
  rowIndex: number;
  status: PortfolioImportRowStatus;
};

export type CreatePortfolioImportBatchInput = {
  fileName?: string | null;
  kind: PortfolioImportKind;
  metadata?: Prisma.InputJsonValue | null;
  portfolioAccountId: string;
  profileId: string;
  rows: readonly PortfolioImportRowInput[];
  status?: PortfolioImportStatus;
};

export type ApplyPortfolioImportBatchTransactionContext = {
  batch: PortfolioImportBatchWithRows;
  openedAt: Date;
  currency: string;
  updateBatchStatus: (status: PortfolioImportStatus) => Promise<boolean>;
  updateRowsStatus: (input: {
    errorMessage?: string | null;
    rowIds: readonly string[];
    status: PortfolioImportRowStatus;
  }) => Promise<number>;
};

/**
 * Deletes every staged portfolio import batch owned by one profile. Import rows
 * cascade from their batch.
 *
 * @param transaction Prisma transaction client used by the caller's atomic
 * account-deletion workflow.
 * @param profileId Profile whose import batches should be removed.
 * @returns Prisma delete result for the removed import batches.
 */
export async function deletePrismaPortfolioImportBatchesByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioImportBatch.deleteMany({
    where: { profileId },
  });
}

/**
 * Creates one profile/account-scoped portfolio import batch and staged rows.
 *
 * @param input Batch metadata and normalized row staging data.
 * @returns Created batch summary, or null when the account is inaccessible.
 */
export async function createPrismaPortfolioImportBatch(
  input: CreatePortfolioImportBatchInput,
): Promise<PortfolioImportBatchSummary | null> {
  return prisma.$transaction(async (transaction) => {
    const account = await transaction.portfolioAccount.findFirst({
      select: { id: true },
      where: {
        id: input.portfolioAccountId,
        ...getActivePortfolioAccountOwnershipFilter(input.profileId),
      },
    });

    if (!account) {
      return null;
    }

    return transaction.portfolioImportBatch.create({
      data: {
        fileName: input.fileName ?? null,
        kind: input.kind,
        ...(input.metadata ? { metadata: input.metadata } : {}),
        portfolioAccountId: account.id,
        profileId: input.profileId,
        rowCount: input.rows.length,
        rows: {
          createMany: {
            data: input.rows.map((row) => ({
              errorMessage: row.errorMessage ?? null,
              externalId: row.externalId ?? null,
              ...(row.normalizedData
                ? { normalizedData: row.normalizedData }
                : {}),
              rawData: row.rawData,
              rowHash: row.rowHash ?? null,
              rowIndex: row.rowIndex,
              status: row.status,
            })),
          },
        },
        status: input.status ?? 'STAGED',
      },
      select: portfolioImportBatchSelect,
    });
  });
}

/**
 * Deletes expired staged portfolio import batches in a bounded transaction.
 *
 * Rows cascade from their batches; row count is measured before deletion for
 * operational logs.
 *
 * @param input Current clock and maximum number of batches to delete.
 * @returns Deleted batch and row counts.
 */
export async function cleanupExpiredPrismaPortfolioImportBatches(
  input: CleanupExpiredPortfolioImportBatchesInput,
): Promise<CleanupExpiredPortfolioImportBatchesResult> {
  const take = Math.max(1, input.take);
  const cutoffs = getPortfolioImportCleanupCutoffs(input.now);

  return prisma.$transaction(async (transaction) => {
    const expiredBatches = await transaction.portfolioImportBatch.findMany({
      orderBy: { updatedAt: 'asc' },
      select: { id: true },
      take,
      where: {
        OR: [
          { status: 'STAGED', updatedAt: { lt: cutoffs.staged } },
          { status: 'REJECTED', updatedAt: { lt: cutoffs.rejected } },
          { status: 'FAILED', updatedAt: { lt: cutoffs.failed } },
          { status: 'APPLIED', updatedAt: { lt: cutoffs.applied } },
        ],
      },
    });
    const batchIds = expiredBatches.map((batch) => batch.id);

    if (batchIds.length === 0) {
      return { deletedBatches: 0, deletedRows: 0 };
    }

    const deletedRows = await transaction.portfolioImportRow.deleteMany({
      where: { batchId: { in: batchIds } },
    });
    const deletedBatches = await transaction.portfolioImportBatch.deleteMany({
      where: { id: { in: batchIds } },
    });

    return {
      deletedBatches: deletedBatches.count,
      deletedRows: deletedRows.count,
    };
  });
}

/**
 * Lists one page of account-scoped import batches with limited row previews.
 *
 * @param input Account scope and pagination settings.
 * @returns Import batches plus pagination metadata.
 */
export async function listPrismaPortfolioImportBatchPageByAccountIdForProfile(
  input: PortfolioImportBatchPageInput,
): Promise<PortfolioImportBatchPage> {
  const where = {
    portfolioAccountId: input.accountId,
    portfolioAccount: getActivePortfolioAccountOwnershipFilter(input.profileId),
    profileId: input.profileId,
  };
  const totalCount = await prisma.portfolioImportBatch.count({ where });
  const pageCount = Math.max(1, Math.ceil(totalCount / input.pageSize));
  const currentPage = Math.min(input.currentPage, pageCount);
  const batches = await prisma.portfolioImportBatch.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      ...portfolioImportBatchSelect,
      rows: {
        orderBy: { rowIndex: 'asc' },
        select: portfolioImportRowSelect,
        take: input.rowPreviewSize,
      },
    },
    skip: (currentPage - 1) * input.pageSize,
    take: input.pageSize,
    where,
  });
  const rowStatusCountsByBatchId =
    await listPortfolioImportRowStatusCountsByBatchId({
      batchIds: batches.map((batch) => batch.id),
      profileId: input.profileId,
    });

  return {
    currentPage,
    items: batches.map((batch) => ({
      ...batch,
      rowStatusCounts: getPortfolioImportRowStatusCounts(
        rowStatusCountsByBatchId.get(batch.id),
      ),
      visibleRowCount: batch.rows.length,
    })),
    pageCount,
    totalCount,
  };
}

/**
 * Loads one import batch and all rows for the owning profile.
 *
 * @param input Scoped profile and batch identifiers.
 * @returns Batch with rows, or null when inaccessible.
 */
export async function getPrismaPortfolioImportBatchWithRowsForProfile(input: {
  batchId: string;
  profileId: string;
}): Promise<PortfolioImportBatchWithRows | null> {
  return (getQuotaTransaction() ?? prisma).portfolioImportBatch.findFirst({
    select: portfolioImportBatchWithRowsSelect,
    where: {
      id: input.batchId,
      profileId: input.profileId,
    },
  });
}

/**
 * Lists external ids and deterministic row hashes that were already applied
 * for one account/import kind.
 *
 * @param input Profile/account/kind scope for duplicate detection.
 * @returns Sets of previously applied row keys.
 */
export async function listPrismaAppliedPortfolioImportRowKeys(input: {
  kind: PortfolioImportKind;
  portfolioAccountId: string;
  profileId: string;
}): Promise<PortfolioAppliedImportRowKeys> {
  const db = getQuotaTransaction() ?? prisma;
  const rows = await db.portfolioImportRow.findMany({
    select: {
      externalId: true,
      rowHash: true,
    },
    where: {
      status: PORTFOLIO_IMPORT_ROW_STATUSES.applied,
      batch: {
        kind: input.kind,
        portfolioAccountId: input.portfolioAccountId,
        profileId: input.profileId,
      },
    },
  });

  const externallyIdentifiedTransactions = new Set<string>();
  const persistedIds: (string | null)[] = [];
  if (input.kind === PORTFOLIO_IMPORT_KINDS.transactionsCsv) {
    const where = {
      portfolioAccountId: input.portfolioAccountId,
      portfolioAccount: { profileId: input.profileId },
    };
    const transactions = await db.portfolioTransaction.findMany({
      where: { ...where, importExternalId: { not: null } },
      select: { id: true, importExternalId: true },
    });
    const actions = await db.portfolioCorporateAction.findMany({
      where: { ...where, source: 'IMPORT', externalId: { not: null } },
      select: { externalId: true },
    });
    for (const row of transactions) {
      persistedIds.push(row.importExternalId);
      externallyIdentifiedTransactions.add(row.id);
    }
    for (const row of actions) persistedIds.push(row.externalId);
  }
  return {
    externallyIdentifiedTransactions,
    externalIds: new Set(
      rows
        .map((row) => row.externalId)
        .concat(persistedIds)
        .filter((value): value is string => Boolean(value)),
    ),
    rowHashes: new Set(
      rows
        .map((row) => row.rowHash)
        .filter((value): value is string => Boolean(value)),
    ),
  };
}

/**
 * Applies changes for one import batch inside a single locked transaction.
 *
 * @param input Scoped profile and batch identifiers.
 * @param applyBatch Callback that performs import-kind-specific writes.
 * @returns Callback result, or null when the batch is inaccessible.
 */
export async function applyPrismaPortfolioImportBatchTransaction<T>(
  input: {
    batchId: string;
    profileId: string;
  },
  applyBatch: (
    context: ApplyPortfolioImportBatchTransactionContext,
    transaction: Prisma.TransactionClient,
  ) => Promise<T>,
): Promise<T | null> {
  return runQuotaWrite(async (transaction) => {
    const [batchLock] = await transaction.$queryRaw<
      Array<{ id: string; openedAt: Date; currency: string }>
    >`
      SELECT b."id", a."openedAt", a."currency"
      FROM "PortfolioImportBatch" b
      JOIN "PortfolioAccount" a ON a."id" = b."portfolioAccountId"
      WHERE b."id" = ${input.batchId}
        AND b."profileId" = ${input.profileId}
        AND a."profileId" = ${input.profileId}
        AND a."isArchived" = false AND b."status" = 'STAGED'
      FOR UPDATE OF a, b
    `;

    if (!batchLock) {
      return null;
    }

    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "PortfolioImportRow"
      WHERE "batchId" = ${input.batchId}
      FOR UPDATE
    `;

    const batch = await transaction.portfolioImportBatch.findFirst({
      select: portfolioImportBatchWithRowsSelect,
      where: {
        id: input.batchId,
        profileId: input.profileId,
      },
    });

    if (!batch || batch.status !== 'STAGED') {
      return null;
    }

    return applyBatch(
      {
        batch,
        openedAt: batchLock.openedAt,
        currency: batchLock.currency,
        updateBatchStatus(status) {
          return updatePrismaPortfolioImportBatchStatusInTransaction(
            transaction,
            {
              batchId: input.batchId,
              profileId: input.profileId,
              status,
            },
          );
        },
        updateRowsStatus(rowInput) {
          return updatePrismaPortfolioImportRowsStatusInTransaction(
            transaction,
            {
              ...rowInput,
              batchId: input.batchId,
              profileId: input.profileId,
            },
          );
        },
      },
      transaction,
    );
  });
}

/**
 * Updates portfolio import rows within profile ownership scope.
 *
 * @param input Scoped batch, row ids, next status, and optional error message.
 * @returns Number of updated rows.
 */
export async function updatePrismaPortfolioImportRowsStatus(input: {
  batchId: string;
  errorMessage?: string | null;
  profileId: string;
  rowIds: readonly string[];
  status: PortfolioImportRowStatus;
}) {
  if (input.rowIds.length === 0) {
    return 0;
  }

  const result = await prisma.portfolioImportRow.updateMany({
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
 * Updates one profile-owned portfolio import batch status.
 *
 * @param input Scoped batch id and next status.
 * @returns True when a batch was updated.
 */
export async function updatePrismaPortfolioImportBatchStatus(input: {
  batchId: string;
  profileId: string;
  status: PortfolioImportStatus;
}) {
  const result = await prisma.portfolioImportBatch.updateMany({
    data: { status: input.status },
    where: {
      status: 'STAGED',
      id: input.batchId,
      profileId: input.profileId,
    },
  });

  return result.count > 0;
}

async function updatePrismaPortfolioImportRowsStatusInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    batchId: string;
    errorMessage?: string | null;
    profileId: string;
    rowIds: readonly string[];
    status: PortfolioImportRowStatus;
  },
) {
  if (input.rowIds.length === 0) {
    return 0;
  }

  const result = await transaction.portfolioImportRow.updateMany({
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

async function updatePrismaPortfolioImportBatchStatusInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    batchId: string;
    profileId: string;
    status: PortfolioImportStatus;
  },
) {
  const result = await transaction.portfolioImportBatch.updateMany({
    data: { status: input.status },
    where: {
      status: 'STAGED',
      id: input.batchId,
      profileId: input.profileId,
    },
  });

  return result.count > 0;
}

async function listPortfolioImportRowStatusCountsByBatchId(input: {
  batchIds: readonly string[];
  profileId: string;
}) {
  const countsByBatchId = new Map<
    string,
    Partial<PortfolioImportRowStatusCounts>
  >();

  if (input.batchIds.length === 0) {
    return countsByBatchId;
  }

  const rows = await prisma.portfolioImportRow.groupBy({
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

function getPortfolioImportRowStatusCounts(
  counts?: Partial<PortfolioImportRowStatusCounts>,
): PortfolioImportRowStatusCounts {
  return {
    [PORTFOLIO_IMPORT_ROW_STATUSES.applied]:
      counts?.[PORTFOLIO_IMPORT_ROW_STATUSES.applied] ?? 0,
    [PORTFOLIO_IMPORT_ROW_STATUSES.error]:
      counts?.[PORTFOLIO_IMPORT_ROW_STATUSES.error] ?? 0,
    [PORTFOLIO_IMPORT_ROW_STATUSES.ignored]:
      counts?.[PORTFOLIO_IMPORT_ROW_STATUSES.ignored] ?? 0,
    [PORTFOLIO_IMPORT_ROW_STATUSES.needsResolution]:
      counts?.[PORTFOLIO_IMPORT_ROW_STATUSES.needsResolution] ?? 0,
    [PORTFOLIO_IMPORT_ROW_STATUSES.ready]:
      counts?.[PORTFOLIO_IMPORT_ROW_STATUSES.ready] ?? 0,
  };
}

function getPortfolioImportCleanupCutoffs(now: Date) {
  return {
    applied: subtractMs(now, APPLIED_IMPORT_RETENTION_MS),
    failed: subtractMs(now, FAILED_IMPORT_RETENTION_MS),
    rejected: subtractMs(now, REJECTED_IMPORT_RETENTION_MS),
    staged: subtractMs(now, STAGED_IMPORT_RETENTION_MS),
  };
}

function subtractMs(date: Date, ms: number) {
  return new Date(date.getTime() - ms);
}

const portfolioImportBatchSelect = {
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

const portfolioImportRowSelect = {
  errorMessage: true,
  externalId: true,
  id: true,
  normalizedData: true,
  rawData: true,
  rowHash: true,
  rowIndex: true,
  status: true,
} as const;

const portfolioImportBatchWithRowsSelect = {
  ...portfolioImportBatchSelect,
  rows: {
    orderBy: { rowIndex: 'asc' },
    select: portfolioImportRowSelect,
  },
} as const;
