/**
 * @fileoverview Prisma-backed portfolio-position repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import type {
  PersistPortfolioPositionInput,
  UpdatePersistPortfolioPositionInput,
} from './portfolio-positions';

/**
 * Lists positions for one account in stable UI order.
 */
export async function listPrismaPortfolioPositionsByAccountId(
  accountId: string,
): Promise<PortfolioPositionSummary[]> {
  const positions = await prisma.portfolioPosition.findMany({
    where: {
      portfolioAccountId: accountId,
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: portfolioPositionSelect,
  });

  return positions.map(mapPortfolioPositionRecord);
}

/**
 * Finds one position that belongs to the current profile and account.
 */
export async function findPrismaPortfolioPositionByIdForProfileAndAccount(
  profileId: string,
  accountId: string,
  positionId: string,
) {
  return prisma.portfolioPosition.findFirst({
    where: {
      id: positionId,
      portfolioAccountId: accountId,
      portfolioAccount: {
        profileId,
        isArchived: false,
      },
    },
    select: {
      id: true,
      portfolioAccountId: true,
      label: true,
      symbol: true,
      isin: true,
      assetType: true,
    },
  });
}

/**
 * Persists a new manual position for one investment account.
 */
export async function createPrismaPortfolioPosition(
  input: PersistPortfolioPositionInput,
): Promise<PortfolioPositionSummary> {
  const position = await prisma.portfolioPosition.create({
    data: {
      portfolioAccountId: input.portfolioAccountId,
      label: input.label,
      symbol: input.symbol,
      isin: input.isin,
      assetType: input.assetType,
      quantity: input.quantity,
    },
    select: portfolioPositionSelect,
  });

  return mapPortfolioPositionRecord(position);
}

/**
 * Updates one existing manual position.
 */
export async function updatePrismaPortfolioPosition(
  input: UpdatePersistPortfolioPositionInput,
): Promise<PortfolioPositionSummary> {
  const position = await prisma.portfolioPosition.update({
    where: {
      id: input.positionId,
    },
    data: {
      label: input.label,
      symbol: input.symbol,
      isin: input.isin,
      assetType: input.assetType,
      quantity: input.quantity,
    },
    select: portfolioPositionSelect,
  });

  return mapPortfolioPositionRecord(position);
}

/**
 * Deletes one manual position.
 */
export async function deletePrismaPortfolioPosition(positionId: string) {
  await prisma.portfolioPosition.delete({
    where: {
      id: positionId,
    },
  });
}

const portfolioPositionSelect = {
  id: true,
  label: true,
  symbol: true,
  isin: true,
  assetType: true,
  quantity: true,
  createdAt: true,
  updatedAt: true,
} as const;

function mapPortfolioPositionRecord(
  position: Omit<PortfolioPositionSummary, 'quantity'> & {
    quantity: { toString(): string };
  },
): PortfolioPositionSummary {
  return {
    ...position,
    quantity: position.quantity.toString(),
  };
}
