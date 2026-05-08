/**
 * @fileoverview Prisma-backed portfolio-transaction repository helpers.
 */

import 'server-only';

import { prisma } from '@/lib/prisma';
import type { PortfolioTransactionSummary } from '@/lib/types/portfolio';

import type { PersistPortfolioTransactionInput } from './portfolio-transactions';
import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';

export type PortfolioTransactionSummaryWithAccountId =
  PortfolioTransactionSummary & {
    portfolioAccountId: string;
  };

/**
 * Lists transactions for one profile-owned account in reverse chronological
 * order.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose ledger should be listed.
 * @returns Persisted transactions mapped into the shared summary shape.
 */
export async function listPrismaPortfolioTransactionsByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioTransactionSummary[]> {
  const transactions = await prisma.portfolioTransaction.findMany({
    where: {
      portfolioAccountId: accountId,
      portfolioAccount: {
        profileId,
      },
    },
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: portfolioTransactionSelect,
  });

  return transactions.map(mapPortfolioTransactionRecord);
}

/**
 * Lists transactions for all active accounts owned by one profile, retaining
 * the parent account id so callers can group rows without per-account queries.
 *
 * @param profileId Identifier of the profile whose active account ledgers
 * should be listed.
 * @returns Persisted transactions mapped into account-scoped summary rows.
 */
export async function listPrismaPortfolioTransactionsByProfileId(
  profileId: string,
): Promise<PortfolioTransactionSummaryWithAccountId[]> {
  const transactions = await prisma.portfolioTransaction.findMany({
    where: {
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: {
      ...portfolioTransactionSelect,
      portfolioAccountId: true,
    },
  });

  return transactions.map((transaction) => ({
    ...mapPortfolioTransactionRecord(transaction),
    portfolioAccountId: transaction.portfolioAccountId,
  }));
}

/**
 * Finds one transaction by id only when it belongs to the requested
 * profile-owned account.
 *
 * @param profileId Identifier of the profile that owns the target account.
 * @param accountId Identifier of the account that should contain the
 * transaction.
 * @param transactionId Identifier of the transaction being read.
 * @returns The transaction summary when it belongs to the profile/account pair,
 * otherwise `null`.
 */
export async function findPrismaPortfolioTransactionByIdForProfileAndAccount(
  profileId: string,
  accountId: string,
  transactionId: string,
): Promise<PortfolioTransactionSummary | null> {
  const transaction = await prisma.portfolioTransaction.findFirst({
    where: {
      id: transactionId,
      portfolioAccountId: accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
      OR: [
        {
          portfolioPositionId: null,
        },
        {
          portfolioPosition: {
            isArchived: false,
          },
        },
      ],
    },
    select: portfolioTransactionSelect,
  });

  return transaction ? mapPortfolioTransactionRecord(transaction) : null;
}

/**
 * Finds one transaction for edit flows, including rows that are still linked
 * to an archived position.
 *
 * @param profileId Identifier of the profile that owns the target account.
 * @param accountId Identifier of the account that should contain the
 * transaction.
 * @param transactionId Identifier of the transaction being edited.
 * @returns The transaction summary when it belongs to the active account,
 * otherwise `null`.
 */
export async function findPrismaEditablePortfolioTransactionByIdForProfileAndAccount(
  profileId: string,
  accountId: string,
  transactionId: string,
): Promise<PortfolioTransactionSummary | null> {
  const transaction = await prisma.portfolioTransaction.findFirst({
    where: {
      id: transactionId,
      portfolioAccountId: accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
    select: portfolioTransactionSelect,
  });

  return transaction ? mapPortfolioTransactionRecord(transaction) : null;
}

/**
 * Persists one account transaction.
 *
 * @param input Normalized transaction payload ready for persistence.
 * @returns The created transaction summary row used by UI and services.
 */
export async function createPrismaPortfolioTransaction(
  input: PersistPortfolioTransactionInput,
): Promise<PortfolioTransactionSummary> {
  const transaction = await prisma.portfolioTransaction.create({
    data: {
      portfolioAccountId: input.portfolioAccountId,
      portfolioPositionId: input.portfolioPositionId,
      kind: input.kind,
      amount: input.amount,
      currency: input.currency,
      description: input.description,
      assetType: input.assetType,
      assetLabel: input.assetLabel,
      assetSymbol: input.assetSymbol,
      assetIsin: input.assetIsin,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      feeAmount: input.feeAmount,
      executedAt: input.executedAt,
    },
    select: portfolioTransactionSelect,
  });

  return mapPortfolioTransactionRecord(transaction);
}

/**
 * Updates one persisted transaction in place.
 *
 * @param transactionId Identifier of the transaction being updated.
 * @param input Normalized transaction payload ready for persistence.
 * @returns The updated transaction summary row used by UI and services.
 */
export async function updatePrismaPortfolioTransaction(
  transactionId: string,
  input: PersistPortfolioTransactionInput,
): Promise<PortfolioTransactionSummary | null> {
  const result = await prisma.portfolioTransaction.updateMany({
    where: {
      id: transactionId,
      portfolioAccountId: input.portfolioAccountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(input.profileId),
      },
    },
    data: {
      portfolioPositionId: input.portfolioPositionId,
      kind: input.kind,
      amount: input.amount,
      currency: input.currency,
      description: input.description,
      assetType: input.assetType,
      assetLabel: input.assetLabel,
      assetSymbol: input.assetSymbol,
      assetIsin: input.assetIsin,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      feeAmount: input.feeAmount,
      executedAt: input.executedAt,
    },
  });

  if (result.count === 0) {
    return null;
  }

  return findPrismaEditablePortfolioTransactionByIdForProfileAndAccount(
    input.profileId,
    input.portfolioAccountId,
    transactionId,
  );
}

type DeletePrismaPortfolioTransactionInput = {
  accountId: string;
  profileId: string;
  transactionId: string;
};

/**
 * Deletes one persisted transaction when it still belongs to an active account
 * owned by the current profile.
 *
 * @param input Scoped transaction deletion identifiers.
 * @returns `true` when a row was deleted, otherwise `false`.
 */
export async function deletePrismaPortfolioTransaction(
  input: DeletePrismaPortfolioTransactionInput,
) {
  const result = await prisma.portfolioTransaction.deleteMany({
    where: {
      id: input.transactionId,
      portfolioAccountId: input.accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(input.profileId),
      },
    },
  });

  return result.count > 0;
}

const portfolioTransactionSelect = {
  id: true,
  kind: true,
  portfolioPositionId: true,
  amount: true,
  currency: true,
  description: true,
  assetType: true,
  assetLabel: true,
  assetSymbol: true,
  assetIsin: true,
  quantity: true,
  unitPrice: true,
  feeAmount: true,
  executedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Converts Prisma Decimal-backed transaction fields into plain string values
 * expected by the shared portfolio transaction type.
 *
 * @param transaction Raw Prisma-selected transaction record.
 * @returns A transaction summary with serialized numeric fields.
 */
function mapPortfolioTransactionRecord(
  transaction: Omit<
    PortfolioTransactionSummary,
    'amount' | 'feeAmount' | 'quantity' | 'unitPrice'
  > & {
    amount: { toString(): string };
    feeAmount: { toString(): string } | null;
    quantity: { toString(): string } | null;
    unitPrice: { toString(): string } | null;
  },
): PortfolioTransactionSummary {
  return {
    ...transaction,
    amount: transaction.amount.toString(),
    feeAmount: transaction.feeAmount?.toString() ?? null,
    quantity: transaction.quantity?.toString() ?? null,
    unitPrice: transaction.unitPrice?.toString() ?? null,
  };
}
