/**
 * @fileoverview Prisma-backed portfolio-position repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type { PortfolioPositionSummary } from '@/lib/types/portfolio';

import type { PersistPortfolioPositionInput } from './portfolio-positions';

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
    select: {
      id: true,
      label: true,
      symbol: true,
      isin: true,
      assetType: true,
      quantity: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return positions.map((position) => ({
    ...position,
    quantity: position.quantity.toString(),
  }));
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
    select: {
      id: true,
      label: true,
      symbol: true,
      isin: true,
      assetType: true,
      quantity: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    ...position,
    quantity: position.quantity.toString(),
  };
}
