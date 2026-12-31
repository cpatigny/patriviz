/**
 * @fileoverview Transaction boundary for quota-checked portfolio writes.
 * Only repositories that opt in join this async callback's transaction.
 */
import 'server-only';

import { AsyncLocalStorage } from 'node:async_hooks';
import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';

const current = new AsyncLocalStorage<Prisma.TransactionClient>();

/** Returns the active quota transaction for reads that inform a mutation. */
export function getQuotaTransaction() {
  return current.getStore();
}

/**
 * Joins the enclosing quota check or starts a standalone atomic write.
 * @param operation All dependent writes, awaited before returning.
 * @returns Result committed as part of the outermost transaction.
 */
export function runQuotaWrite<T>(
  operation: (transaction: Prisma.TransactionClient) => Promise<T>,
) {
  const active = getQuotaTransaction();
  if (active) return operation(active);
  return prisma.$transaction((transaction) =>
    current.run(transaction, () => operation(transaction)),
  );
}
