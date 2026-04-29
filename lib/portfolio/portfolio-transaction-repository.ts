/**
 * @fileoverview Prisma-backed portfolio-transaction repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

import type { PersistPortfolioTransactionInput } from './portfolio-transactions';

/**
 * Lists transactions for one account in reverse chronological order.
 */
export async function listPrismaPortfolioTransactionsByAccountId(
  accountId: string,
): Promise<PortfolioTransactionSummary[]> {
  const transactions = await prisma.portfolioTransaction.findMany({
    where: {
      portfolioAccountId: accountId,
    },
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: portfolioTransactionSelect,
  });

  return transactions.map(mapPortfolioTransactionRecord);
}

/**
 * Persists one account transaction.
 */
export async function createPrismaPortfolioTransaction(
  input: PersistPortfolioTransactionInput,
): Promise<PortfolioTransactionSummary> {
  const transaction = await prisma.portfolioTransaction.create({
    data: {
      portfolioAccountId: input.portfolioAccountId,
      kind: input.kind,
      amount: input.amount,
      currency: input.currency,
      description: input.description,
      executedAt: input.executedAt,
    },
    select: portfolioTransactionSelect,
  });

  return mapPortfolioTransactionRecord(transaction);
}

const portfolioTransactionSelect = {
  id: true,
  kind: true,
  amount: true,
  currency: true,
  description: true,
  executedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

function mapPortfolioTransactionRecord(
  transaction: Omit<PortfolioTransactionSummary, 'amount'> & {
    amount: { toString(): string };
  },
): PortfolioTransactionSummary {
  return {
    ...transaction,
    amount: transaction.amount.toString(),
  };
}
