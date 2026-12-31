/**
 * @fileoverview Prisma-backed portfolio-position repository helpers.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '@/lib/constants/portfolio';
import { prisma } from '@/lib/prisma';
import { runQuotaWrite } from '@/lib/billing/quota-transaction';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';
import {
  canCreateManualPortfolioPosition,
  isSingleBalancePortfolioAccountKind,
} from './portfolio-account-behavior';
import { isPortfolioPositionIsinUniqueConstraintError } from './portfolio-position-repository-errors';

import {
  CREATE_PORTFOLIO_POSITION_ERRORS,
  type PersistPortfolioPositionMutationScope,
  type PersistPortfolioPositionInput,
  PortfolioPositionPersistenceError,
  UPDATE_PORTFOLIO_POSITION_ERRORS,
  type UpdatePersistPortfolioPositionInput,
} from './portfolio-positions';
import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';

export type PortfolioPositionSummaryWithAccountId = PortfolioPositionSummary & {
  portfolioAccountId: string;
};

/**
 * Deletes every position shell attached to accounts owned by one profile.
 *
 * @param transaction Prisma transaction client used by the caller's atomic
 * account-deletion workflow.
 * @param profileId Profile whose positions should be removed.
 * @returns Prisma delete result for the removed positions.
 */
export async function deletePrismaPortfolioPositionsByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioPosition.deleteMany({
    where: {
      portfolioAccount: {
        profileId,
      },
    },
  });
}

/**
 * Lists positions for one profile-owned account in stable UI order.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose position shells should be
 * listed.
 * @returns Persisted positions mapped into the shared summary shape.
 */
export async function listPrismaPortfolioPositionsByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioPositionSummary[]> {
  const positions = await prisma.portfolioPosition.findMany({
    where: {
      portfolioAccountId: accountId,
      portfolioAccount: {
        profileId,
      },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: portfolioPositionSelect,
  });

  return positions.map(mapPortfolioPositionRecord);
}

/**
 * Lists positions for all active accounts owned by one profile, retaining the
 * parent account id so callers can group the rows without per-account queries.
 *
 * @param profileId Identifier of the profile whose active account positions
 * should be listed.
 * @returns Persisted positions mapped into account-scoped summary rows.
 */
export async function listPrismaPortfolioPositionsByProfileId(
  profileId: string,
): Promise<PortfolioPositionSummaryWithAccountId[]> {
  const positions = await prisma.portfolioPosition.findMany({
    where: {
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      ...portfolioPositionSelect,
      portfolioAccountId: true,
    },
  });

  return positions.map((position) => ({
    ...mapPortfolioPositionRecord(position),
    portfolioAccountId: position.portfolioAccountId,
  }));
}

/**
 * Counts active position shells owned by one profile across active accounts.
 *
 * @param profileId Identifier of the profile whose setup progress is counted.
 * @returns Number of non-archived positions on active accounts.
 */
export async function countPrismaActivePortfolioPositionsByProfileId(
  profileId: string,
): Promise<number> {
  return prisma.portfolioPosition.count({
    where: {
      isArchived: false,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
  });
}

/**
 * Summarizes account position freshness for client-side derived chart reloads.
 *
 * @param input Profile/account identifiers that scope the position rows.
 * @returns Position count and latest update timestamp for the account.
 */
export async function getPrismaPortfolioPositionFreshnessByAccountIdForProfile(input: {
  accountId: string;
  profileId: string;
}) {
  const result = await prisma.portfolioPosition.aggregate({
    where: {
      portfolioAccountId: input.accountId,
      portfolioAccount: {
        profileId: input.profileId,
      },
    },
    _count: {
      _all: true,
    },
    _max: {
      updatedAt: true,
    },
  });

  return {
    count: result._count._all,
    latestUpdatedAt: result._max.updatedAt,
  };
}

/**
 * Creates the default balance shell used by single-balance account kinds.
 *
 * @param transaction Prisma transaction client from the parent account
 * creation mutation.
 * @param input Newly created account id and kind.
 * @returns Resolves once the default balance position has been persisted.
 */
export async function createPrismaDefaultSingleBalancePortfolioPositionInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    accountId: string;
    accountKind: PortfolioAccountKind;
  },
): Promise<string> {
  const position = await transaction.portfolioPosition.create({
    data: {
      assetType: getDefaultSingleBalancePositionAssetType(input.accountKind),
      isArchived: false,
      label: 'Solde',
      portfolioAccountId: input.accountId,
    },
    select: { id: true },
  });

  return position.id;
}

/**
 * Finds one position that belongs to the current profile and account.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate investment account identifier.
 * @param positionId Candidate position identifier linked to that account.
 * @returns The linked position shell or `null` when inaccessible.
 */
export async function findPrismaPortfolioPositionByIdForProfileAndAccount(
  profileId: string,
  accountId: string,
  positionId: string,
) {
  return prisma.portfolioPosition
    .findFirst({
      where: {
        id: positionId,
        isArchived: false,
        portfolioAccountId: accountId,
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(profileId),
        },
      },
      select: {
        portfolioAccount: {
          select: {
            kind: true,
          },
        },
        id: true,
        portfolioAccountId: true,
        label: true,
        symbol: true,
        isin: true,
        assetType: true,
      },
    })
    .then((position) => {
      if (!position) {
        return null;
      }

      const { portfolioAccount, ...positionFields } = position;

      return {
        ...positionFields,
        accountKind: portfolioAccount.kind,
      };
    });
}

/**
 * Finds one active position by exact label for an account owned by the profile.
 *
 * @param input Scoped profile/account ids and the imported position label.
 * @returns The matching position id, or `null` when no active position matches.
 */
export async function findPrismaPortfolioPositionByLabelForProfileAndAccount(input: {
  accountId: string;
  label: string;
  profileId: string;
}): Promise<{ id: string } | null> {
  return prisma.portfolioPosition.findFirst({
    select: {
      id: true,
    },
    where: {
      isArchived: false,
      label: input.label,
      portfolioAccountId: input.accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(input.profileId),
      },
    },
  });
}

/**
 * Finds one active position by exact label inside an existing transaction.
 *
 * @param transaction Prisma transaction client used by a broader mutation.
 * @param input Scoped profile/account ids and the imported position label.
 * @returns The matching position id, or `null` when no active position matches.
 */
export async function findPrismaPortfolioPositionByLabelForProfileAndAccountInTransaction(
  transaction: Prisma.TransactionClient,
  input: {
    accountId: string;
    label: string;
    profileId: string;
  },
): Promise<{ id: string } | null> {
  return transaction.portfolioPosition.findFirst({
    select: {
      id: true,
    },
    where: {
      isArchived: false,
      label: input.label,
      portfolioAccountId: input.accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(input.profileId),
      },
    },
  });
}

/**
 * Finds one archived position that belongs to the current profile and account.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate investment account identifier.
 * @param positionId Candidate archived position identifier.
 * @returns The linked archived position shell or `null` when inaccessible.
 */
export async function findPrismaArchivedPortfolioPositionByIdForProfileAndAccount(
  profileId: string,
  accountId: string,
  positionId: string,
) {
  return prisma.portfolioPosition
    .findFirst({
      where: {
        id: positionId,
        isArchived: true,
        portfolioAccountId: accountId,
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(profileId),
        },
      },
      select: {
        portfolioAccount: {
          select: {
            kind: true,
          },
        },
        assetType: true,
        id: true,
        portfolioAccountId: true,
      },
    })
    .then((position) => {
      if (!position) {
        return null;
      }

      const { portfolioAccount, ...positionFields } = position;

      return {
        ...positionFields,
        accountKind: portfolioAccount.kind,
      };
    });
}

/**
 * Finds one position summary owned by the current profile and account,
 * including archived rows for mutation reloads.
 *
 * @param profileId Persisted profile owner who must own the account.
 * @param accountId Candidate investment account identifier.
 * @param positionId Candidate position identifier.
 * @returns The linked position summary or `null` when inaccessible.
 */
async function findPrismaPortfolioPositionByIdForProfileAndAccountIncludingArchived(
  profileId: string,
  accountId: string,
  positionId: string,
): Promise<PortfolioPositionSummary | null> {
  const position = await prisma.portfolioPosition.findFirst({
    where: {
      id: positionId,
      portfolioAccountId: accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
    select: portfolioPositionSelect,
  });

  return position ? mapPortfolioPositionRecord(position) : null;
}

async function findPrismaPortfolioPositionByIdForProfileAndAccountIncludingArchivedInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
  accountId: string,
  positionId: string,
): Promise<PortfolioPositionSummary | null> {
  const position = await transaction.portfolioPosition.findFirst({
    where: {
      id: positionId,
      portfolioAccountId: accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
    select: portfolioPositionSelect,
  });

  return position ? mapPortfolioPositionRecord(position) : null;
}

/**
 * Persists a new manual position for one investment account.
 *
 * @param input Normalized position shell payload ready for persistence.
 * @returns The created position summary row.
 */
export async function createPrismaPortfolioPosition(
  input: PersistPortfolioPositionInput,
): Promise<PortfolioPositionSummary | null> {
  return runQuotaWrite(async (transaction) => {
    const account = await lockActivePortfolioPositionAccountForMutation(
      transaction,
      input,
    );

    if (!account) {
      return null;
    }

    if (isSingleBalancePortfolioAccountKind(account.kind)) {
      return null;
    }

    const position = await createPortfolioPositionRecordInTransaction(
      transaction,
      input,
    );

    return mapPortfolioPositionRecord(position);
  });
}

/**
 * Persists a new manual position inside an existing import transaction.
 *
 * @param transaction Prisma transaction client owned by the import apply
 * workflow.
 * @param input Normalized position shell payload ready for persistence.
 * @returns The created position summary row, or null when the account cannot
 * receive a manual position.
 */
export async function createPrismaPortfolioPositionInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioPositionInput,
): Promise<PortfolioPositionSummary | null> {
  const account = await lockActivePortfolioPositionAccountForMutation(
    transaction,
    input,
  );

  if (!account) {
    return null;
  }

  if (isSingleBalancePortfolioAccountKind(account.kind)) {
    return null;
  }

  const position = await createPortfolioPositionRecordInTransaction(
    transaction,
    input,
  );

  return mapPortfolioPositionRecord(position);
}

/**
 * Archives one existing position shell while preserving its history.
 *
 * @param input Scoped position archive identifiers.
 * @returns The archived position summary row.
 */
export async function archivePrismaPortfolioPosition(
  input: PersistPortfolioPositionMutationScope,
): Promise<PortfolioPositionSummary | null> {
  const result = await prisma.portfolioPosition.updateMany({
    where: {
      id: input.positionId,
      isArchived: false,
      portfolioAccountId: input.accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(input.profileId),
        kind: {
          notIn: getSingleBalancePortfolioAccountKinds(),
        },
      },
    },
    data: {
      isArchived: true,
    },
  });

  if (result.count === 0) {
    return null;
  }

  return findPrismaPortfolioPositionByIdForProfileAndAccountIncludingArchived(
    input.profileId,
    input.accountId,
    input.positionId,
  );
}

function getSingleBalancePortfolioAccountKinds() {
  return Object.values(PORTFOLIO_ACCOUNT_KINDS).filter(
    isSingleBalancePortfolioAccountKind,
  );
}

/**
 * Restores one archived position shell to the followed list.
 *
 * @param input Scoped position restore identifiers.
 * @returns The restored position summary row.
 */
export async function restorePrismaPortfolioPosition(
  input: PersistPortfolioPositionMutationScope,
): Promise<PortfolioPositionSummary | null> {
  const result = await prisma.portfolioPosition.updateMany({
    where: {
      id: input.positionId,
      isArchived: true,
      portfolioAccountId: input.accountId,
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(input.profileId),
      },
    },
    data: {
      isArchived: false,
    },
  });

  if (result.count === 0) {
    return null;
  }

  return findPrismaPortfolioPositionByIdForProfileAndAccountIncludingArchived(
    input.profileId,
    input.accountId,
    input.positionId,
  );
}

/**
 * Updates one existing position shell.
 *
 * @param input Normalized position update payload ready for persistence.
 * @returns The updated position summary row.
 */
export async function updatePrismaPortfolioPosition(
  input: UpdatePersistPortfolioPositionInput,
): Promise<PortfolioPositionSummary | null> {
  return prisma.$transaction(async (transaction) => {
    const position = await lockActivePortfolioPositionForMutation(
      transaction,
      input,
    );

    if (!position) {
      return null;
    }

    if (position.assetType !== input.assetType) {
      const linkedDataCount =
        await countPortfolioPositionLinkedDataInTransaction(
          transaction,
          position.id,
        );

      if (linkedDataCount > 0) {
        throw new PortfolioPositionPersistenceError(
          UPDATE_PORTFOLIO_POSITION_ERRORS.assetTypeLocked,
        );
      }
    }

    try {
      await transaction.portfolioPosition.update({
        where: {
          id: position.id,
        },
        data: getPortfolioPositionPersistenceData(input),
      });
    } catch (error) {
      if (isPortfolioPositionIsinUniqueConstraintError(error)) {
        throw new PortfolioPositionPersistenceError(
          UPDATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
        );
      }

      throw error;
    }

    return findPrismaPortfolioPositionByIdForProfileAndAccountIncludingArchivedInTransaction(
      transaction,
      input.profileId,
      input.portfolioAccountId,
      input.positionId,
    );
  });
}

/**
 * Deletes one manual position.
 *
 * @param input Scoped position deletion identifiers.
 */
export async function deletePrismaPortfolioPosition(
  input: PersistPortfolioPositionMutationScope,
) {
  return prisma.$transaction(async (transaction) => {
    const position = await transaction.portfolioPosition.findFirst({
      where: {
        id: input.positionId,
        isArchived: false,
        portfolioAccountId: input.accountId,
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(input.profileId),
        },
      },
      select: {
        portfolioAccount: {
          select: {
            kind: true,
          },
        },
        id: true,
      },
    });

    if (
      !position ||
      isSingleBalancePortfolioAccountKind(position.portfolioAccount.kind)
    ) {
      return false;
    }

    const [transactionsCount, valuationSnapshotsCount] = await Promise.all([
      transaction.portfolioTransaction.count({
        where: {
          portfolioPositionId: position.id,
        },
      }),
      transaction.portfolioValuationSnapshot.count({
        where: {
          portfolioPositionId: position.id,
        },
      }),
    ]);

    if (transactionsCount + valuationSnapshotsCount > 0) {
      return false;
    }

    await transaction.portfolioPosition.delete({
      where: {
        id: position.id,
      },
    });

    return true;
  });
}

/**
 * Counts how many transactions still reference one position.
 *
 * @param positionId Identifier of the position shell to inspect.
 * @returns Number of persisted transactions still linked to the position.
 */
export async function countPrismaPortfolioTransactionsForPosition(
  positionId: string,
) {
  const [transactions, corporateActions] = await Promise.all([
    prisma.portfolioTransaction.count({
      where: { portfolioPositionId: positionId },
    }),
    prisma.portfolioCorporateAction.count({
      where: { portfolioPositionId: positionId },
    }),
  ]);

  return transactions + corporateActions;
}

/**
 * Counts how many valuation snapshots still reference one position.
 *
 * @param positionId Identifier of the position shell to inspect.
 * @returns Number of persisted valuation snapshots still linked to the
 * position.
 */
export async function countPrismaPortfolioValuationSnapshotsForPosition(
  positionId: string,
) {
  return prisma.portfolioValuationSnapshot.count({
    where: {
      portfolioPositionId: positionId,
    },
  });
}

async function lockActivePortfolioPositionAccountForMutation(
  transaction: Prisma.TransactionClient,
  input: Pick<
    PersistPortfolioPositionInput,
    'portfolioAccountId' | 'profileId'
  >,
) {
  const accounts = await transaction.$queryRaw<
    Array<{ id: string; kind: PortfolioAccountKind }>
  >`
    SELECT "id", "kind"
    FROM "PortfolioAccount"
    WHERE "id" = ${input.portfolioAccountId}
      AND "profileId" = ${input.profileId}
      AND "isArchived" = false
    FOR UPDATE
  `;

  return accounts[0] ?? null;
}

async function lockActivePortfolioPositionForMutation(
  transaction: Prisma.TransactionClient,
  input: Pick<
    UpdatePersistPortfolioPositionInput,
    'portfolioAccountId' | 'positionId' | 'profileId'
  >,
) {
  const positions = await transaction.$queryRaw<
    Array<{ assetType: PortfolioPositionSummary['assetType']; id: string }>
  >`
    SELECT "PortfolioPosition"."id", "PortfolioPosition"."assetType"
    FROM "PortfolioPosition"
    INNER JOIN "PortfolioAccount"
      ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
    WHERE "PortfolioPosition"."id" = ${input.positionId}
      AND "PortfolioPosition"."portfolioAccountId" = ${input.portfolioAccountId}
      AND "PortfolioPosition"."isArchived" = false
      AND "PortfolioAccount"."profileId" = ${input.profileId}
      AND "PortfolioAccount"."isArchived" = false
    FOR UPDATE OF "PortfolioPosition"
  `;

  return positions[0] ?? null;
}

async function countPortfolioPositionLinkedDataInTransaction(
  transaction: Prisma.TransactionClient,
  positionId: string,
) {
  const [transactionsCount, valuationSnapshotsCount] = await Promise.all([
    transaction.portfolioTransaction.count({
      where: {
        portfolioPositionId: positionId,
      },
    }),
    transaction.portfolioValuationSnapshot.count({
      where: {
        portfolioPositionId: positionId,
      },
    }),
  ]);

  return transactionsCount + valuationSnapshotsCount;
}

async function createPortfolioPositionRecordInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioPositionInput,
) {
  try {
    return await transaction.portfolioPosition.create({
      data: getPortfolioPositionPersistenceData(input),
      select: portfolioPositionSelect,
    });
  } catch (error) {
    if (isPortfolioPositionIsinUniqueConstraintError(error)) {
      throw new PortfolioPositionPersistenceError(
        CREATE_PORTFOLIO_POSITION_ERRORS.duplicateIsin,
      );
    }

    throw error;
  }
}

function getPortfolioPositionPersistenceData(
  input: PersistPortfolioPositionInput,
) {
  return {
    portfolioAccountId: input.portfolioAccountId,
    label: input.label,
    symbol: input.symbol,
    isin: input.isin,
    assetType: input.assetType,
    fundProvider: input.fundProvider ?? null,
    fundShareClass: input.fundShareClass ?? null,
    scpiSharePrice: input.scpiSharePrice ?? null,
    scpiWithdrawalPrice: input.scpiWithdrawalPrice ?? null,
    bondIssuer: input.bondIssuer ?? null,
    bondNominalValue: input.bondNominalValue ?? null,
    bondCouponRate: input.bondCouponRate ?? null,
    bondMaturityDate: input.bondMaturityDate ?? null,
    cryptoNetwork: input.cryptoNetwork ?? null,
    cryptoCustody: input.cryptoCustody ?? null,
  };
}

const portfolioPositionSelect = {
  id: true,
  label: true,
  symbol: true,
  isin: true,
  assetType: true,
  fundProvider: true,
  fundShareClass: true,
  scpiSharePrice: true,
  scpiWithdrawalPrice: true,
  bondIssuer: true,
  bondNominalValue: true,
  bondCouponRate: true,
  bondMaturityDate: true,
  cryptoNetwork: true,
  cryptoCustody: true,
  isArchived: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Keeps the repository return type explicit even though the current Prisma
 * select already matches the shared position summary shape.
 *
 * @param position Raw Prisma-selected position row.
 * @returns The shared portfolio position summary shape.
 */
function mapPortfolioPositionRecord(
  position: Omit<
    PortfolioPositionSummary,
    | 'bondCouponRate'
    | 'bondNominalValue'
    | 'scpiSharePrice'
    | 'scpiWithdrawalPrice'
  > & {
    bondCouponRate?: { toString(): string } | null;
    bondNominalValue?: { toString(): string } | null;
    scpiSharePrice?: { toString(): string } | null;
    scpiWithdrawalPrice?: { toString(): string } | null;
  },
): PortfolioPositionSummary {
  return {
    ...position,
    bondCouponRate: position.bondCouponRate?.toString() ?? null,
    bondNominalValue: position.bondNominalValue?.toString() ?? null,
    scpiSharePrice: position.scpiSharePrice?.toString() ?? null,
    scpiWithdrawalPrice: position.scpiWithdrawalPrice?.toString() ?? null,
  };
}

function getDefaultSingleBalancePositionAssetType(
  accountKind: PortfolioAccountKind,
): PortfolioPositionAssetType {
  if (!canCreateManualPortfolioPosition(accountKind)) {
    return PORTFOLIO_POSITION_ASSET_TYPES.cash;
  }

  return PORTFOLIO_POSITION_ASSET_TYPES.other;
}
