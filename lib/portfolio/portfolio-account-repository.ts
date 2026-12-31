/**
 * @fileoverview Prisma-backed portfolio-account repository helpers.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import { prisma } from '@/lib/prisma';
import { runQuotaWrite } from '@/lib/billing/quota-transaction';
import { getUtcDateOnlyTime } from '@/lib/validation/date-only';
import type {
  PortfolioAccountDetail,
  PortfolioAccountSummary,
  PortfolioPerAnnuityType,
  PortfolioPerContributionDeductibility,
  PortfolioTaxExitMode,
} from '@/lib/types/portfolio';

import {
  type ArchivePortfolioAccountInput,
  countDeletableAccountBlockingPositions,
  type DeletePortfolioAccountInput,
  type PersistPortfolioAccountInput,
  PortfolioAccountPersistenceError as PortfolioAccountPersistenceFailure,
  type RestorePortfolioAccountInput,
  UPDATE_PORTFOLIO_ACCOUNT_ERRORS,
  type UpdatePersistPortfolioAccountInput,
} from './portfolio-accounts';
import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';
import { canCreateManualPortfolioPosition } from './portfolio-account-behavior';
import { createPrismaDefaultSingleBalancePortfolioPositionInTransaction } from './portfolio-position-repository';
import { createPrismaPortfolioTransactionInTransaction } from './portfolio-transaction-repository';

/**
 * Deletes every portfolio account owned by one profile after dependent
 * portfolio records have been removed by their repositories.
 *
 * @param transaction Prisma transaction client used by the caller's atomic
 * account-deletion workflow.
 * @param profileId Profile whose accounts should be removed.
 * @returns Prisma delete result for the removed accounts.
 */
export async function deletePrismaPortfolioAccountsByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioAccount.deleteMany({
    where: { profileId },
  });
}

/**
 * Lists active portfolio accounts for a single profile in stable UI order.
 *
 * @param profileId Persisted profile owner whose accounts should be listed.
 * @returns Active investment accounts sorted for stable dashboard rendering.
 */
export async function listPrismaActivePortfolioAccountsByProfileId(
  profileId: string,
): Promise<PortfolioAccountSummary[]> {
  const accounts = await prisma.portfolioAccount.findMany({
    where: {
      ...getActivePortfolioAccountOwnershipFilter(profileId),
    },
    orderBy: [{ createdAt: 'asc' }],
    select: portfolioAccountSelect,
  });

  return accounts.map(formatPortfolioAccountSummary);
}

/**
 * Backward-compatible active account listing helper.
 */
export const listPrismaPortfolioAccountsByProfileId =
  listPrismaActivePortfolioAccountsByProfileId;

/**
 * Lists archived portfolio accounts for a single profile in stable UI order.
 *
 * @param profileId Persisted profile owner whose archived accounts should be
 * listed.
 * @returns Archived investment accounts sorted for stable dashboard rendering.
 */
export async function listPrismaArchivedPortfolioAccountsByProfileId(
  profileId: string,
): Promise<PortfolioAccountSummary[]> {
  const accounts = await prisma.portfolioAccount.findMany({
    where: {
      profileId,
      isArchived: true,
    },
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'asc' }],
    select: portfolioAccountSelect,
  });

  return accounts.map(formatPortfolioAccountSummary);
}

/**
 * Counts all portfolio accounts owned by one profile, including archived
 * accounts.
 *
 * @param profileId Persisted profile owner whose setup state should be read.
 * @returns Total number of portfolio account shells for the profile.
 */
export async function countPrismaPortfolioAccountsByProfileId(
  profileId: string,
): Promise<number> {
  return prisma.portfolioAccount.count({
    where: { profileId },
  });
}

/**
 * Reads one active portfolio account for a given profile.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param input Candidate account and owner identifiers.
 * @returns One active account detail row or `null` when inaccessible.
 */
export async function findPrismaPortfolioAccountByIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioAccountDetail | null> {
  const account = await prisma.portfolioAccount.findFirst({
    where: {
      id: accountId,
      ...getActivePortfolioAccountOwnershipFilter(profileId),
    },
    select: portfolioAccountSelect,
  });

  return account ? formatPortfolioAccountSummary(account) : null;
}

/**
 * Reads one portfolio account for a given profile regardless of archive state.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate account identifier.
 * @returns One account detail row or `null` when inaccessible.
 */
export async function findPrismaPortfolioAccountByIdForProfileIncludingArchived(
  profileId: string,
  accountId: string,
): Promise<PortfolioAccountDetail | null> {
  const account = await prisma.portfolioAccount.findFirst({
    where: {
      id: accountId,
      profileId,
    },
    select: portfolioAccountSelect,
  });

  return account ? formatPortfolioAccountSummary(account) : null;
}

/**
 * Reads one archived portfolio account for restore actions.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate archived account identifier.
 * @returns Minimal archived account row or `null` when inaccessible.
 */
export async function findPrismaArchivedPortfolioAccountByIdForProfile(
  profileId: string,
  accountId: string,
): Promise<{
  id: string;
  kind: PortfolioAccountSummary['kind'];
  name: string;
} | null> {
  return prisma.portfolioAccount.findFirst({
    where: {
      id: accountId,
      profileId,
      isArchived: true,
    },
    select: {
      id: true,
      kind: true,
      name: true,
    },
  });
}

/**
 * Persists a new portfolio account for a profile.
 *
 * @param input Normalized account payload ready for persistence.
 * @returns The created account summary row used by the UI.
 */
export async function createPrismaPortfolioAccount(
  input: PersistPortfolioAccountInput,
): Promise<PortfolioAccountSummary> {
  return runQuotaWrite(async (transaction) => {
    const account = await transaction.portfolioAccount.create({
      data: {
        profileId: input.profileId,
        name: input.name,
        kind: input.kind,
        institution: input.institution,
        openedAt: input.openedAt,
        currency: input.currency,
      },
      select: portfolioAccountSelect,
    });

    if (input.termDepositContract) {
      await transaction.portfolioTermDepositContract.create({
        data: {
          portfolioAccountId: account.id,
          principalAmount: input.termDepositContract.principalAmount,
          annualGrossRateBps: input.termDepositContract.annualGrossRateBps,
          maturityDate: input.termDepositContract.maturityDate,
          interestPaymentFrequency:
            input.termDepositContract.interestPaymentFrequency,
          interestPaymentDetails:
            input.termDepositContract.interestPaymentDetails,
          earlyWithdrawalTerms: input.termDepositContract.earlyWithdrawalTerms,
        },
      });
    }

    let defaultPositionId: string | null = null;

    if (!canCreateManualPortfolioPosition(account.kind)) {
      defaultPositionId =
        await createPrismaDefaultSingleBalancePortfolioPositionInTransaction(
          transaction,
          {
            accountId: account.id,
            accountKind: account.kind,
          },
        );
    }

    if (
      input.termDepositContract &&
      account.kind === PORTFOLIO_ACCOUNT_KINDS.termDeposit &&
      defaultPositionId
    ) {
      await createPrismaPortfolioTransactionInTransaction(transaction, {
        amount: input.termDepositContract.principalAmount,
        assetIsin: null,
        assetLabel: 'Solde',
        assetSymbol: null,
        assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
        currency: DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
        description: 'Capital placé à l’ouverture',
        executedAt: input.openedAt,
        feeAmount: null,
        kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
        portfolioAccountId: account.id,
        portfolioPositionId: defaultPositionId,
        profileId: input.profileId,
        quantity: null,
        unitPrice: null,
      });
    }

    return (
      (await findPortfolioAccountByIdForProfileInTransaction(
        transaction,
        input.profileId,
        account.id,
      )) ?? formatPortfolioAccountSummary(account)
    );
  });
}

/**
 * Updates one existing portfolio account.
 *
 * @param input Normalized account update payload ready for persistence.
 * @returns The updated account summary row used by the UI.
 */
export async function updatePrismaPortfolioAccount(
  input: UpdatePersistPortfolioAccountInput,
): Promise<PortfolioAccountSummary | null> {
  return prisma.$transaction(async (transaction) => {
    const account = await lockActivePortfolioAccountForMutation(transaction, {
      accountId: input.accountId,
      profileId: input.profileId,
    });

    if (!account) {
      return null;
    }

    if (account.kind !== input.kind) {
      const linkedDataCount =
        await countPortfolioAccountLinkedDataInTransaction(
          transaction,
          account.id,
        );

      if (linkedDataCount > 0) {
        throw new PortfolioAccountPersistenceFailure(
          UPDATE_PORTFOLIO_ACCOUNT_ERRORS.kindLocked,
        );
      }
    }

    const earliestHistoricalDataDate =
      await findEarliestPortfolioAccountHistoricalDataDateInTransaction(
        transaction,
        account.id,
      );

    if (
      earliestHistoricalDataDate &&
      getUtcDateOnlyTime(input.openedAt) >
        getUtcDateOnlyTime(earliestHistoricalDataDate)
    ) {
      throw new PortfolioAccountPersistenceFailure(
        UPDATE_PORTFOLIO_ACCOUNT_ERRORS.openedAtAfterHistoricalData,
      );
    }

    await transaction.portfolioAccount.update({
      where: {
        id: account.id,
      },
      data: {
        name: input.name,
        kind: input.kind,
        institution: input.institution,
        openedAt: input.openedAt,
      },
    });

    if (input.termDepositContract) {
      await transaction.portfolioTermDepositContract.upsert({
        where: {
          portfolioAccountId: account.id,
        },
        create: {
          portfolioAccountId: account.id,
          principalAmount: input.termDepositContract.principalAmount,
          annualGrossRateBps: input.termDepositContract.annualGrossRateBps,
          maturityDate: input.termDepositContract.maturityDate,
          interestPaymentFrequency:
            input.termDepositContract.interestPaymentFrequency,
          interestPaymentDetails:
            input.termDepositContract.interestPaymentDetails,
          earlyWithdrawalTerms: input.termDepositContract.earlyWithdrawalTerms,
        },
        update: {
          principalAmount: input.termDepositContract.principalAmount,
          annualGrossRateBps: input.termDepositContract.annualGrossRateBps,
          maturityDate: input.termDepositContract.maturityDate,
          interestPaymentFrequency:
            input.termDepositContract.interestPaymentFrequency,
          interestPaymentDetails:
            input.termDepositContract.interestPaymentDetails,
          earlyWithdrawalTerms: input.termDepositContract.earlyWithdrawalTerms,
        },
      });
    } else {
      await transaction.portfolioTermDepositContract.deleteMany({
        where: {
          portfolioAccountId: account.id,
        },
      });
    }

    return findPortfolioAccountByIdForProfileInTransaction(
      transaction,
      input.profileId,
      input.accountId,
    );
  });
}

export type UpdatePortfolioAccountTaxAssumptionsInput = {
  accountId: string;
  perAnnuityStartAge: number | null;
  perAnnuityType: PortfolioPerAnnuityType | null;
  perContributionDeductibility: PortfolioPerContributionDeductibility | null;
  perDeductedContributionShareBps: number | null;
  profileId: string;
  taxExitMode: PortfolioTaxExitMode | null;
};

/**
 * Updates fiscal assumptions for one active portfolio account.
 *
 * @param input Scoped account id and normalized assumption values.
 * @returns The updated account summary, or `null` when inaccessible.
 */
export async function updatePrismaPortfolioAccountTaxAssumptions(
  input: UpdatePortfolioAccountTaxAssumptionsInput,
): Promise<PortfolioAccountSummary | null> {
  return prisma.$transaction(async (transaction) => {
    const account = await lockActivePortfolioAccountForMutation(transaction, {
      accountId: input.accountId,
      profileId: input.profileId,
    });

    if (!account) {
      return null;
    }

    await transaction.portfolioAccount.update({
      where: {
        id: account.id,
      },
      data: {
        perAnnuityStartAge: input.perAnnuityStartAge,
        perAnnuityType: input.perAnnuityType,
        perContributionDeductibility: input.perContributionDeductibility,
        perDeductedContributionShareBps: input.perDeductedContributionShareBps,
        taxExitMode: input.taxExitMode,
      },
    });

    return findPortfolioAccountByIdForProfileInTransaction(
      transaction,
      input.profileId,
      input.accountId,
    );
  });
}

/**
 * Archives one existing portfolio account.
 *
 * @param input Scoped account archive identifiers.
 */
export async function archivePrismaPortfolioAccount(
  input: ArchivePortfolioAccountInput,
): Promise<boolean> {
  const result = await prisma.portfolioAccount.updateMany({
    where: {
      id: input.accountId,
      ...getActivePortfolioAccountOwnershipFilter(input.profileId),
    },
    data: {
      isArchived: true,
    },
  });

  return result.count > 0;
}

/**
 * Restores one archived portfolio account to active lists.
 *
 * @param input Scoped account restore identifiers.
 */
export async function restorePrismaPortfolioAccount(
  input: RestorePortfolioAccountInput,
): Promise<boolean> {
  const result = await prisma.portfolioAccount.updateMany({
    where: {
      id: input.accountId,
      profileId: input.profileId,
      isArchived: true,
    },
    data: {
      isArchived: false,
    },
  });

  return result.count > 0;
}

/**
 * Counts persisted data that makes permanent account deletion unsafe.
 *
 * @param accountId Candidate archived account identifier.
 * @returns Number of linked positions, transactions, and valuation snapshots.
 */
export async function countPrismaPortfolioAccountLinkedData(
  accountId: string,
): Promise<number> {
  const [positionsCount, transactionsCount, valuationSnapshotsCount] =
    await prisma.$transaction([
      prisma.portfolioPosition.count({
        where: {
          portfolioAccountId: accountId,
        },
      }),
      prisma.portfolioTransaction.count({
        where: {
          portfolioAccountId: accountId,
        },
      }),
      prisma.portfolioValuationSnapshot.count({
        where: {
          portfolioPosition: {
            portfolioAccountId: accountId,
          },
        },
      }),
    ]);

  return positionsCount + transactionsCount + valuationSnapshotsCount;
}

/**
 * Finds the earliest user history date already attached to an account.
 *
 * @param accountId Candidate account identifier.
 * @returns Earliest operation or valuation date, or `null` when no history
 * exists.
 */
export async function findPrismaEarliestPortfolioAccountHistoricalDataDate(input: {
  accountId: string;
  profileId: string;
}): Promise<Date | null> {
  const account = await prisma.portfolioAccount.findFirst({
    where: {
      id: input.accountId,
      profileId: input.profileId,
    },
    select: { id: true },
  });

  if (!account) {
    return null;
  }

  return prisma.$transaction((transaction) =>
    findEarliestPortfolioAccountHistoricalDataDateInTransaction(
      transaction,
      account.id,
    ),
  );
}

/**
 * Counts data that should block permanent deletion of one archived account.
 * The required balance line of a single-balance account is not counted as
 * user-managed data.
 *
 * @param accountId Candidate archived account identifier.
 * @param accountKind Account wrapper policy.
 * @returns Number of linked rows that block permanent deletion.
 */
export async function countPrismaPortfolioAccountDeletionBlockingData(
  accountId: string,
  accountKind: PortfolioAccountSummary['kind'],
): Promise<number> {
  const [positionsCount, transactionsCount, valuationSnapshotsCount] =
    await prisma.$transaction([
      prisma.portfolioPosition.count({
        where: {
          portfolioAccountId: accountId,
        },
      }),
      prisma.portfolioTransaction.count({
        where: {
          portfolioAccountId: accountId,
        },
      }),
      prisma.portfolioValuationSnapshot.count({
        where: {
          portfolioPosition: {
            portfolioAccountId: accountId,
          },
        },
      }),
    ]);

  return (
    countDeletableAccountBlockingPositions(accountKind, positionsCount) +
    transactionsCount +
    valuationSnapshotsCount
  );
}

/**
 * Counts persisted linked data for several portfolio accounts in bulk.
 *
 * @param accountIds Candidate archived account identifiers.
 * @returns Map keyed by account id with positions, transactions, and valuation
 * snapshot counts summed for each account.
 */
export async function countPrismaPortfolioAccountsDeletionBlockingData(
  accounts: readonly Pick<PortfolioAccountSummary, 'id' | 'kind'>[],
): Promise<Map<string, number>> {
  const accountIds = accounts.map((account) => account.id);

  if (accountIds.length === 0) {
    return new Map();
  }

  const [positions, transactions, valuationSnapshots] =
    await prisma.$transaction([
      prisma.portfolioPosition.findMany({
        where: {
          portfolioAccountId: {
            in: [...accountIds],
          },
        },
        select: {
          portfolioAccountId: true,
        },
      }),
      prisma.portfolioTransaction.findMany({
        where: {
          portfolioAccountId: {
            in: [...accountIds],
          },
        },
        select: {
          portfolioAccountId: true,
        },
      }),
      prisma.portfolioValuationSnapshot.findMany({
        where: {
          portfolioPosition: {
            portfolioAccountId: {
              in: [...accountIds],
            },
          },
        },
        select: {
          portfolioPosition: {
            select: {
              portfolioAccountId: true,
            },
          },
        },
      }),
    ]);
  const accountKindsById = new Map(
    accounts.map((account) => [account.id, account.kind]),
  );
  const positionCounts = new Map(accountIds.map((accountId) => [accountId, 0]));
  const linkedDataCounts = new Map(
    accountIds.map((accountId) => [accountId, 0]),
  );

  for (const position of positions) {
    positionCounts.set(
      position.portfolioAccountId,
      (positionCounts.get(position.portfolioAccountId) ?? 0) + 1,
    );
  }

  for (const [accountId, positionsCount] of positionCounts) {
    const accountKind = accountKindsById.get(accountId);

    if (accountKind) {
      linkedDataCounts.set(
        accountId,
        countDeletableAccountBlockingPositions(accountKind, positionsCount),
      );
    }
  }

  for (const transaction of transactions) {
    linkedDataCounts.set(
      transaction.portfolioAccountId,
      (linkedDataCounts.get(transaction.portfolioAccountId) ?? 0) + 1,
    );
  }

  for (const snapshot of valuationSnapshots) {
    const accountId = snapshot.portfolioPosition?.portfolioAccountId;

    if (!accountId) {
      continue;
    }

    linkedDataCounts.set(accountId, (linkedDataCounts.get(accountId) ?? 0) + 1);
  }

  return linkedDataCounts;
}

/**
 * Permanently deletes one existing portfolio account.
 *
 * @param input Scoped archived account deletion identifiers.
 */
export async function deletePrismaPortfolioAccount(
  input: DeletePortfolioAccountInput,
): Promise<boolean> {
  return prisma.$transaction(async (transaction) => {
    const account = await lockArchivedPortfolioAccountForDeletion(transaction, {
      accountId: input.accountId,
      profileId: input.profileId,
    });

    if (!account) {
      return false;
    }

    const [positionsCount, transactionsCount, valuationSnapshotsCount] =
      await Promise.all([
        transaction.portfolioPosition.count({
          where: {
            portfolioAccountId: account.id,
          },
        }),
        transaction.portfolioTransaction.count({
          where: {
            portfolioAccountId: account.id,
          },
        }),
        transaction.portfolioValuationSnapshot.count({
          where: {
            portfolioPosition: {
              portfolioAccountId: account.id,
            },
          },
        }),
      ]);

    if (
      countDeletableAccountBlockingPositions(account.kind, positionsCount) +
        transactionsCount +
        valuationSnapshotsCount >
      0
    ) {
      return false;
    }

    const result = await transaction.portfolioAccount.deleteMany({
      where: {
        id: account.id,
        profileId: input.profileId,
        isArchived: true,
      },
    });

    return result.count > 0;
  });
}

async function lockArchivedPortfolioAccountForDeletion(
  transaction: Prisma.TransactionClient,
  input: Pick<DeletePortfolioAccountInput, 'accountId' | 'profileId'>,
) {
  const accounts = await transaction.$queryRaw<
    Array<{ id: string; kind: PortfolioAccountSummary['kind'] }>
  >`
    SELECT "id", "kind"
    FROM "PortfolioAccount"
    WHERE "id" = ${input.accountId}
      AND "profileId" = ${input.profileId}
      AND "isArchived" = true
    FOR UPDATE
  `;

  return accounts[0] ?? null;
}

async function lockActivePortfolioAccountForMutation(
  transaction: Prisma.TransactionClient,
  input: Pick<ArchivePortfolioAccountInput, 'accountId' | 'profileId'>,
) {
  const accounts = await transaction.$queryRaw<
    Array<{ id: string; kind: PortfolioAccountSummary['kind'] }>
  >`
    SELECT "id", "kind"
    FROM "PortfolioAccount"
    WHERE "id" = ${input.accountId}
      AND "profileId" = ${input.profileId}
      AND "isArchived" = false
    FOR UPDATE
  `;

  return accounts[0] ?? null;
}

async function countPortfolioAccountLinkedDataInTransaction(
  transaction: Prisma.TransactionClient,
  accountId: string,
) {
  const [positionsCount, transactionsCount, valuationSnapshotsCount] =
    await Promise.all([
      transaction.portfolioPosition.count({
        where: {
          portfolioAccountId: accountId,
        },
      }),
      transaction.portfolioTransaction.count({
        where: {
          portfolioAccountId: accountId,
        },
      }),
      transaction.portfolioValuationSnapshot.count({
        where: {
          portfolioPosition: {
            portfolioAccountId: accountId,
          },
        },
      }),
    ]);

  return positionsCount + transactionsCount + valuationSnapshotsCount;
}

async function findEarliestPortfolioAccountHistoricalDataDateInTransaction(
  transaction: Prisma.TransactionClient,
  accountId: string,
) {
  const [transactionDate, valuationDate] = await Promise.all([
    transaction.portfolioTransaction.aggregate({
      where: {
        portfolioAccountId: accountId,
      },
      _min: {
        executedAt: true,
      },
    }),
    transaction.portfolioValuationSnapshot.aggregate({
      where: {
        portfolioPosition: {
          portfolioAccountId: accountId,
        },
      },
      _min: {
        valuedAt: true,
      },
    }),
  ]);
  const earliestTransactionDate = transactionDate._min.executedAt;
  const earliestValuationDate = valuationDate._min.valuedAt;

  if (!earliestTransactionDate) {
    return earliestValuationDate;
  }

  if (!earliestValuationDate) {
    return earliestTransactionDate;
  }

  return earliestTransactionDate < earliestValuationDate
    ? earliestTransactionDate
    : earliestValuationDate;
}

async function findPortfolioAccountByIdForProfileInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
  accountId: string,
) {
  const account = await transaction.portfolioAccount.findFirst({
    where: {
      id: accountId,
      ...getActivePortfolioAccountOwnershipFilter(profileId),
    },
    select: portfolioAccountSelect,
  });

  return account ? formatPortfolioAccountSummary(account) : null;
}

const portfolioAccountSelect = {
  id: true,
  name: true,
  kind: true,
  institution: true,
  openedAt: true,
  perAnnuityStartAge: true,
  perAnnuityType: true,
  perContributionDeductibility: true,
  perDeductedContributionShareBps: true,
  taxExitMode: true,
  currency: true,
  isArchived: true,
  createdAt: true,
  updatedAt: true,
  termDepositContract: {
    select: {
      annualGrossRateBps: true,
      earlyWithdrawalTerms: true,
      interestPaymentDetails: true,
      interestPaymentFrequency: true,
      maturityDate: true,
      principalAmount: true,
    },
  },
} as const;

type PrismaPortfolioAccountSummaryRow = Prisma.PortfolioAccountGetPayload<{
  select: typeof portfolioAccountSelect;
}>;

function formatPortfolioAccountSummary(
  account: PrismaPortfolioAccountSummaryRow,
): PortfolioAccountSummary {
  return {
    ...account,
    termDepositContract: account.termDepositContract
      ? {
          ...account.termDepositContract,
          principalAmount:
            account.termDepositContract.principalAmount.toFixed(2),
        }
      : null,
  };
}
