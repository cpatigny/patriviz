/**
 * @fileoverview Prisma-backed staging repository for fiscal import batches.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import type {
  PortfolioTaxImportKind,
  PortfolioTaxImportRowStatus,
  PortfolioTaxImportStatus,
} from '@/lib/types/portfolio';

import { getActivePortfolioAccountOwnershipFilter } from '../../portfolio-account-access-repository';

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

export type PortfolioTaxImportBatchWithRows = PortfolioTaxImportBatchSummary & {
  rows: PortfolioTaxImportRowSummary[];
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
