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

import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';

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
