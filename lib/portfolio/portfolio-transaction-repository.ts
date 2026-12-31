/**
 * @fileoverview Prisma-backed portfolio-transaction repository helpers.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import {
  PORTFOLIO_CALCULATION_ROW_LIMITS,
  PORTFOLIO_TRANSACTION_KINDS,
} from '@/lib/constants/portfolio';
import { prisma } from '@/lib/prisma';
import { runQuotaWrite } from '@/lib/billing/quota-transaction';
import type {
  PortfolioAccountKind,
  PortfolioTransactionKind,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  CREATE_PORTFOLIO_TRANSACTION_ERRORS,
  PortfolioTransactionPersistenceError,
  type PersistPortfolioArbitrageInput,
  type PersistPortfolioTransactionInput,
  validatePortfolioTransactionLedgerNeverNegative,
  validatePersistedPositionOpeningIsFirstAndUnique,
  validatePersistedSellDoesNotExceedHolding,
} from './portfolio-transactions';
import { getActivePortfolioAccountOwnershipFilter } from './portfolio-account-access-repository';
import {
  assertPortfolioCalculationRowsWithinLimit,
  getPortfolioCalculationRowProbeLimit,
} from './portfolio-calculation-row-limit';
import {
  decimalStringToScaledBigInt,
  scaledBigIntToDecimalString,
} from './money';

export type PortfolioTransactionSummaryWithAccountId =
  PortfolioTransactionSummary & {
    portfolioAccountId: string;
  };

export type PortfolioCalculationTransactionSummaryWithAccountId =
  PortfolioTransactionSummaryWithAccountId;

export type PortfolioTransactionPageFilters = {
  endDate?: string | undefined;
  kind?: PortfolioTransactionKind | undefined;
  query?: string | undefined;
  startDate?: string | undefined;
};

export type PortfolioTransactionPageInput = {
  accountId: string;
  currentPage: number;
  filters: PortfolioTransactionPageFilters;
  pageSize: number;
  profileId: string;
};

export type PortfolioTransactionPage = {
  currentPage: number;
  items: PortfolioTransactionSummary[];
  pageCount: number;
  totalCount: number;
};

export type PortfolioTransactionKindFilterSummary = {
  assetType: PortfolioTransactionSummary['assetType'];
  kind: PortfolioTransactionKind;
};

/**
 * Deletes every transaction attached to accounts owned by one profile.
 *
 * @param transaction Prisma transaction client used by the caller's atomic
 * account-deletion workflow.
 * @param profileId Profile whose transactions should be removed.
 * @returns Prisma delete result for the removed transactions.
 */
export async function deletePrismaPortfolioTransactionsByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioTransaction.deleteMany({
    where: {
      portfolioAccount: {
        profileId,
      },
    },
  });
}

export type PortfolioTransactionHistoryPresenceSummary = {
  hasAnyTransactions: boolean;
};

export type PortfolioDashboardTransactionAggregateRow = {
  accountId: string;
  cashBalance: string;
  couponsTotal: string;
  distributionsTotal: string;
  dividendsTotal: string;
  feesTotal: string;
  incomeTotal: string;
  netCashContributions: string;
  otherIncomeTotal: string;
};

export type PortfolioDashboardPeriodTransaction = Pick<
  PortfolioTransactionSummary,
  'amount' | 'assetType' | 'executedAt' | 'feeAmount' | 'kind'
> & {
  accountKind: PortfolioAccountKind;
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
 * Lists the narrow transaction subset needed to derive account onboarding.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose setup state is requested.
 * @returns Funding and holding-changing rows with display-only fields omitted.
 */
export async function listPrismaPortfolioAccountOnboardingTransactionsByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioTransactionSummary[]> {
  const transactions = await prisma.portfolioTransaction.findMany({
    where: {
      portfolioAccountId: accountId,
      portfolioAccount: {
        profileId,
      },
      kind: {
        in: [
          PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          PORTFOLIO_TRANSACTION_KINDS.positionOpening,
          PORTFOLIO_TRANSACTION_KINDS.buy,
          PORTFOLIO_TRANSACTION_KINDS.sell,
          PORTFOLIO_TRANSACTION_KINDS.arbitrageIn,
          PORTFOLIO_TRANSACTION_KINDS.arbitrageOut,
        ],
      },
    },
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: {
      amount: true,
      assetType: true,
      corporateActionId: true,
      createdAt: true,
      executedAt: true,
      id: true,
      intradayOrder: true,
      kind: true,
      portfolioPositionId: true,
      quantity: true,
    },
  });

  return transactions.map(mapPortfolioOnboardingTransactionRecord);
}

/**
 * Lists the bounded transaction projection needed by dashboard period metrics.
 *
 * @param input Profile ownership and inclusive execution-date interval.
 * @returns Minimal dated rows with the account kind used by contribution rules.
 */
export async function listPrismaPortfolioDashboardPeriodTransactionsByProfileId(input: {
  from: Date;
  profileId: string;
  to: Date;
}): Promise<PortfolioDashboardPeriodTransaction[]> {
  const transactions = await prisma.portfolioTransaction.findMany({
    where: {
      executedAt: { gte: input.from, lte: input.to },
      portfolioAccount: {
        isArchived: false,
        profileId: input.profileId,
      },
    },
    orderBy: [{ executedAt: 'desc' }],
    select: {
      amount: true,
      assetType: true,
      executedAt: true,
      feeAmount: true,
      kind: true,
      portfolioAccount: {
        select: { kind: true },
      },
    },
  });

  return transactions.map((transaction) => ({
    accountKind: transaction.portfolioAccount.kind,
    amount: transaction.amount.toString(),
    assetType: transaction.assetType,
    executedAt: transaction.executedAt,
    feeAmount: transaction.feeAmount?.toString() ?? null,
    kind: transaction.kind,
  }));
}

/** Lists a calculation-only transaction ledger with corporate-action quantity adjustments. */
export async function listPrismaPortfolioTransactionLedgerByAccountIdForProfile(
  profileId: string,
  accountId: string,
) {
  const [transactions, actions] = await Promise.all([
    listPrismaPortfolioTransactionsByAccountIdForProfile(profileId, accountId),
    prisma.portfolioCorporateAction.findMany({
      where: { portfolioAccountId: accountId, portfolioAccount: { profileId } },
      select: {
        cashInLieuAmount: true,
        effectiveAt: true,
        id: true,
        intradayOrder: true,
        portfolioPositionId: true,
        resultingQuantity: true,
      },
    }),
  ]);
  return mergeCorporateActionsIntoTransactionLedger(transactions, actions);
}

/** Transaction-scoped variant used by atomic CSV imports. */
export async function listPrismaPortfolioTransactionLedgerByAccountIdForProfileInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
  accountId: string,
) {
  const [transactions, actions] = await Promise.all([
    listPrismaPortfolioTransactionsByAccountIdForProfileInTransaction(
      transaction,
      profileId,
      accountId,
    ),
    transaction.portfolioCorporateAction.findMany({
      where: { portfolioAccountId: accountId, portfolioAccount: { profileId } },
      select: {
        cashInLieuAmount: true,
        effectiveAt: true,
        id: true,
        intradayOrder: true,
        portfolioPositionId: true,
        resultingQuantity: true,
      },
    }),
  ]);
  return mergeCorporateActionsIntoTransactionLedger(transactions, actions);
}

/**
 * Lists transactions for one profile-owned account inside an existing
 * transaction.
 *
 * @param transaction Prisma transaction client owned by the caller.
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose ledger should be listed.
 * @returns Persisted transactions mapped into the shared summary shape.
 */
export async function listPrismaPortfolioTransactionsByAccountIdForProfileInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
  accountId: string,
): Promise<PortfolioTransactionSummary[]> {
  const transactions = await transaction.portfolioTransaction.findMany({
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
 * Lists the narrower transaction ledger shape needed by account-detail
 * calculations for one profile-owned account.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose calculation ledger is
 * needed.
 * @returns Transaction rows with display-only fields normalized to null.
 */
export async function listPrismaPortfolioCalculationTransactionsByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioCalculationTransactionSummaryWithAccountId[]> {
  const limit = PORTFOLIO_CALCULATION_ROW_LIMITS.accountTransactions;
  const [transactions, cashInLieuActions] = await Promise.all([
    prisma.portfolioTransaction.findMany({
      where: {
        portfolioAccountId: accountId,
        portfolioAccount: { profileId },
      },
      orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      take: getPortfolioCalculationRowProbeLimit(limit),
      select: {
        id: true,
        kind: true,
        portfolioAccountId: true,
        portfolioPositionId: true,
        amount: true,
        assetType: true,
        quantity: true,
        feeAmount: true,
        executedAt: true,
        createdAt: true,
      },
    }),
    prisma.portfolioCorporateAction.findMany({
      where: {
        cashInLieuAmount: { not: null },
        portfolioAccountId: accountId,
        portfolioAccount: { profileId },
      },
      select: {
        cashInLieuAmount: true,
        effectiveAt: true,
        id: true,
        intradayOrder: true,
        portfolioPositionId: true,
      },
    }),
  ]);
  const calculationTransactions = [
    ...transactions.map(mapPortfolioCalculationTransactionRecord),
    ...cashInLieuActions.flatMap((action) =>
      action.cashInLieuAmount
        ? [
            mapCashInLieuCalculationTransaction(
              { ...action, cashInLieuAmount: action.cashInLieuAmount },
              accountId,
            ),
          ]
        : [],
    ),
  ];

  return [
    ...assertPortfolioCalculationRowsWithinLimit(
      calculationTransactions,
      'accountTransactions',
      limit,
    ),
  ];
}

/**
 * Lists transactions for one position inside a profile-owned account.
 *
 * @param input Scoped profile, account, and position identifiers.
 * @returns Persisted position-linked transactions in reverse chronological
 * UI order.
 */
export async function listPrismaPortfolioTransactionsByPositionIdForProfileAndAccount(input: {
  accountId: string;
  positionId: string;
  profileId: string;
}): Promise<PortfolioTransactionSummary[]> {
  const transactions = await prisma.portfolioTransaction.findMany({
    where: {
      portfolioAccountId: input.accountId,
      portfolioPositionId: input.positionId,
      portfolioAccount: {
        profileId: input.profileId,
      },
    },
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: portfolioTransactionSelect,
  });

  return transactions.map(mapPortfolioTransactionRecord);
}

/**
 * Lists the narrower transaction ledger shape needed by position analysis for
 * one position inside a profile-owned account.
 *
 * @param input Scoped profile, account, and position identifiers.
 * @returns Position transaction rows with display-only fields normalized.
 */
export async function listPrismaPortfolioCalculationTransactionsByPositionIdForProfileAndAccount(input: {
  accountId: string;
  positionId: string;
  profileId: string;
}): Promise<PortfolioCalculationTransactionSummaryWithAccountId[]> {
  const limit = PORTFOLIO_CALCULATION_ROW_LIMITS.profileTransactions;
  const transactions = await prisma.portfolioTransaction.findMany({
    where: {
      portfolioAccountId: input.accountId,
      portfolioPositionId: input.positionId,
      portfolioAccount: {
        profileId: input.profileId,
      },
    },
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    take: getPortfolioCalculationRowProbeLimit(limit),
    select: {
      id: true,
      kind: true,
      portfolioAccountId: true,
      portfolioPositionId: true,
      amount: true,
      assetType: true,
      quantity: true,
      feeAmount: true,
      executedAt: true,
      createdAt: true,
    },
  });

  return assertPortfolioCalculationRowsWithinLimit(
    transactions,
    'positionTransactions',
    limit,
  ).map(mapPortfolioCalculationTransactionRecord);
}

/**
 * Lists one filtered transaction page for a profile-owned account.
 *
 * @param input Account scope, filters, and pagination settings.
 * @returns Matching transaction summaries plus total pagination metadata.
 */
export async function listPrismaPortfolioTransactionsPageByAccountIdForProfile(
  input: PortfolioTransactionPageInput,
): Promise<PortfolioTransactionPage> {
  const where = getPortfolioTransactionPageWhere(input);
  const totalCount = await prisma.portfolioTransaction.count({ where });
  const pageCount = Math.max(1, Math.ceil(totalCount / input.pageSize));
  const currentPage = Math.min(input.currentPage, pageCount);
  const transactions = await prisma.portfolioTransaction.findMany({
    where,
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    skip: (currentPage - 1) * input.pageSize,
    take: input.pageSize,
    select: portfolioTransactionSelect,
  });

  return {
    currentPage,
    items: transactions.map(mapPortfolioTransactionRecord),
    pageCount,
    totalCount,
  };
}

/**
 * Lists distinct transaction kind/asset-type pairs used by one profile-owned
 * account so filter controls do not need the full ledger in memory.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose filter options are needed.
 * @returns Distinct persisted transaction kind and asset type pairs.
 */
export async function listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioTransactionKindFilterSummary[]> {
  const rows = await prisma.portfolioTransaction.findMany({
    where: {
      portfolioAccountId: accountId,
      portfolioAccount: {
        profileId,
      },
    },
    distinct: ['kind', 'assetType'],
    orderBy: [{ kind: 'asc' }, { assetType: 'asc' }],
    select: {
      assetType: true,
      kind: true,
    },
  });

  return rows;
}

/**
 * Checks whether one profile-owned account has any transaction rows without
 * loading the ledger.
 *
 * @param profileId Identifier of the profile that must own the account.
 * @param accountId Identifier of the account whose history presence is needed.
 * @returns Boolean transaction-history presence summary.
 */
export async function getPrismaPortfolioTransactionHistoryPresenceByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioTransactionHistoryPresenceSummary> {
  const transaction = await prisma.portfolioTransaction.findFirst({
    where: {
      portfolioAccountId: accountId,
      portfolioAccount: {
        profileId,
      },
    },
    select: {
      id: true,
    },
  });

  return {
    hasAnyTransactions: Boolean(transaction),
  };
}

/**
 * Counts transactions attached to active accounts owned by one profile without
 * loading ledger rows.
 *
 * @param profileId Identifier of the profile whose active account transactions
 * should be counted.
 * @returns Number of transaction rows attached to active profile accounts.
 */
export async function countPrismaPortfolioTransactionsByProfileId(
  profileId: string,
) {
  return prisma.portfolioTransaction.count({
    where: {
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
  });
}

/**
 * Summarizes account transaction freshness for client-side chart reloads.
 *
 * @param input Profile/account identifiers that scope the transaction rows.
 * @returns Transaction count and latest update timestamp for the account.
 */
export async function getPrismaPortfolioTransactionFreshnessByAccountIdForProfile(input: {
  accountId: string;
  profileId: string;
}) {
  const result = await prisma.portfolioTransaction.aggregate({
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
 * Aggregates dashboard cash, contribution, income, and fee totals by active
 * account in the database.
 *
 * @param profileId Identifier of the profile whose active account transaction
 * totals should be aggregated.
 * @returns One aggregate row per active account, with zero totals when the
 * account has no transactions.
 */
export async function listPrismaPortfolioDashboardTransactionAggregatesByProfileId(
  profileId: string,
): Promise<PortfolioDashboardTransactionAggregateRow[]> {
  const rows = await prisma.$queryRaw<
    Array<{
      accountId: string;
      cashBalance: unknown;
      couponsTotal: unknown;
      distributionsTotal: unknown;
      dividendsTotal: unknown;
      feesTotal: unknown;
      incomeTotal: unknown;
      netCashContributions: unknown;
      otherIncomeTotal: unknown;
    }>
  >`
    SELECT
      account."id" AS "accountId",
      COALESCE(SUM(
        CASE
          WHEN account."kind" IN ('LIVRET_A', 'LDDS', 'LEP', 'PEL', 'CEL', 'TERM_DEPOSIT', 'BANK_SAVINGS_OTHER')
            AND tx."kind" IN ('CASH_DEPOSIT', 'POSITION_OPENING', 'BUY', 'ARBITRAGE_IN', 'DIVIDEND')
            THEN tx."amount"
          WHEN account."kind" IN ('LIVRET_A', 'LDDS', 'LEP', 'PEL', 'CEL', 'TERM_DEPOSIT', 'BANK_SAVINGS_OTHER')
            AND tx."kind" IN ('CASH_WITHDRAWAL', 'SELL', 'ARBITRAGE_OUT', 'FEE')
            THEN -tx."amount"
          WHEN tx."kind" IN ('CASH_DEPOSIT', 'SELL', 'ARBITRAGE_IN', 'DIVIDEND')
            THEN tx."amount"
          WHEN tx."kind" IN ('CASH_WITHDRAWAL', 'BUY', 'ARBITRAGE_OUT', 'FEE')
            THEN -tx."amount"
          ELSE 0
        END
      ), 0) + COALESCE((
        SELECT SUM(action."cashInLieuAmount")
        FROM "PortfolioCorporateAction" action
        WHERE action."portfolioAccountId" = account."id"
      ), 0) AS "cashBalance",
      COALESCE(SUM(
        CASE
          WHEN tx."kind" = 'DIVIDEND' AND tx."assetType" = 'BOND'
            THEN tx."amount"
          ELSE 0
        END
      ), 0) AS "couponsTotal",
      COALESCE(SUM(
        CASE
          WHEN tx."kind" = 'DIVIDEND'
            AND tx."assetType" IN ('FUND', 'OPCVM', 'SICAV', 'FCP', 'EURO_FUND', 'SCPI')
            THEN tx."amount"
          ELSE 0
        END
      ), 0) AS "distributionsTotal",
      COALESCE(SUM(
        CASE
          WHEN tx."kind" = 'DIVIDEND'
            AND tx."assetType" IN ('STOCK', 'ETF')
            THEN tx."amount"
          ELSE 0
        END
      ), 0) AS "dividendsTotal",
      COALESCE(SUM(
        CASE
          WHEN tx."kind" = 'FEE'
            THEN tx."amount" + COALESCE(tx."feeAmount", 0)
          ELSE COALESCE(tx."feeAmount", 0)
        END
      ), 0) AS "feesTotal",
      COALESCE(SUM(
        CASE
          WHEN tx."kind" = 'DIVIDEND'
            THEN tx."amount"
          ELSE 0
        END
      ), 0) AS "incomeTotal",
      COALESCE(SUM(
        CASE
          WHEN account."kind" IN ('LIVRET_A', 'LDDS', 'LEP', 'PEL', 'CEL', 'TERM_DEPOSIT', 'BANK_SAVINGS_OTHER')
            AND tx."kind" IN ('CASH_DEPOSIT', 'BUY', 'ARBITRAGE_IN')
            THEN tx."amount"
          WHEN account."kind" IN ('LIVRET_A', 'LDDS', 'LEP', 'PEL', 'CEL', 'TERM_DEPOSIT', 'BANK_SAVINGS_OTHER')
            AND tx."kind" IN ('CASH_WITHDRAWAL', 'SELL', 'ARBITRAGE_OUT')
            THEN -tx."amount"
          WHEN tx."kind" = 'CASH_DEPOSIT'
            THEN tx."amount"
          WHEN tx."kind" = 'CASH_WITHDRAWAL'
            THEN -tx."amount"
          ELSE 0
        END
      ), 0) AS "netCashContributions",
      COALESCE(SUM(
        CASE
          WHEN tx."kind" = 'DIVIDEND'
            AND (
              tx."assetType" IS NULL
              OR tx."assetType" NOT IN ('BOND', 'FUND', 'OPCVM', 'SICAV', 'FCP', 'EURO_FUND', 'SCPI', 'STOCK', 'ETF')
            )
            THEN tx."amount"
          ELSE 0
        END
      ), 0) AS "otherIncomeTotal"
    FROM "PortfolioAccount" account
    LEFT JOIN "PortfolioTransaction" tx
      ON tx."portfolioAccountId" = account."id"
    WHERE account."profileId" = ${profileId}
      AND account."isArchived" = false
    GROUP BY account."id"
  `;

  return rows.map((row) => ({
    accountId: row.accountId,
    cashBalance: formatDatabaseMoneyValue(row.cashBalance),
    couponsTotal: formatDatabaseMoneyValue(row.couponsTotal),
    distributionsTotal: formatDatabaseMoneyValue(row.distributionsTotal),
    dividendsTotal: formatDatabaseMoneyValue(row.dividendsTotal),
    feesTotal: formatDatabaseMoneyValue(row.feesTotal),
    incomeTotal: formatDatabaseMoneyValue(row.incomeTotal),
    netCashContributions: formatDatabaseMoneyValue(row.netCashContributions),
    otherIncomeTotal: formatDatabaseMoneyValue(row.otherIncomeTotal),
  }));
}

/**
 * Lists the narrower transaction ledger shape needed by portfolio calculations
 * across all active accounts owned by one profile.
 *
 * @param profileId Identifier of the profile whose active account calculation
 * ledgers should be listed.
 * @returns Transaction rows with display-only fields normalized to null.
 */
export async function listPrismaPortfolioCalculationTransactionsByProfileId(
  profileId: string,
): Promise<PortfolioCalculationTransactionSummaryWithAccountId[]> {
  const limit = PORTFOLIO_CALCULATION_ROW_LIMITS.profileTransactions;
  const transactions = await prisma.portfolioTransaction.findMany({
    where: {
      portfolioAccount: {
        ...getActivePortfolioAccountOwnershipFilter(profileId),
      },
    },
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    take: getPortfolioCalculationRowProbeLimit(limit),
    select: {
      id: true,
      kind: true,
      portfolioAccountId: true,
      portfolioPositionId: true,
      amount: true,
      assetType: true,
      quantity: true,
      feeAmount: true,
      executedAt: true,
      createdAt: true,
    },
  });

  return assertPortfolioCalculationRowsWithinLimit(
    transactions,
    'profileTransactions',
    limit,
  ).map(mapPortfolioCalculationTransactionRecord);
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
  return runQuotaWrite((transaction) =>
    createPrismaPortfolioTransactionInTransaction(transaction, input),
  );
}

/**
 * Persists one account transaction inside an existing import transaction.
 *
 * @param transaction Prisma transaction client owned by the import workflow.
 * @param input Normalized transaction payload ready for persistence.
 * @returns The created transaction summary row used by UI and services.
 */
export async function createPrismaPortfolioTransactionInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioTransactionInput,
): Promise<PortfolioTransactionSummary> {
  const account = await lockPortfolioTransactionAccount(transaction, input);
  await validatePortfolioTransactionPositionScope(transaction, input);
  const transactions = await listPortfolioTransactionRecordsForLockedAccount(
    transaction,
    input.portfolioAccountId,
  );
  const positionOpeningCheck = validatePersistedPositionOpeningIsFirstAndUnique(
    input,
    transactions,
  );

  if (!positionOpeningCheck.ok) {
    throw new PortfolioTransactionPersistenceError(positionOpeningCheck.code);
  }

  const holdingCheck = validatePersistedSellDoesNotExceedHolding(
    input,
    account.kind,
    transactions,
  );

  if (!holdingCheck.ok) {
    throw new PortfolioTransactionPersistenceError(holdingCheck.code);
  }

  await assertPortfolioTransactionLedgerNeverNegative(
    transaction,
    account.kind,
    input.portfolioAccountId,
    [...transactions, createPortfolioTransactionSummaryFromInput(input)],
  );

  const intradayOrder = await getNextPortfolioLedgerIntradayOrder(
    transaction,
    input.portfolioAccountId,
    input.executedAt,
  );
  const persistedTransaction = await transaction.portfolioTransaction.create({
    data: { ...getPortfolioTransactionPersistenceData(input), intradayOrder },
    select: portfolioTransactionSelect,
  });

  return mapPortfolioTransactionRecord(persistedTransaction);
}

/**
 * Buffers validated transactions for a locked CSV import. Reload after an
 * intervening split because it changes the effective quantity ledger.
 * @param transaction Transaction holding the batch and active account locks.
 * @param scope Authenticated profile and destination account.
 * @returns Ledger, appender and atomic bulk flush for this segment.
 */
export async function preparePrismaTransactionImport(
  transaction: Prisma.TransactionClient,
  scope: { profileId: string; portfolioAccountId: string },
) {
  const account = await lockPortfolioTransactionAccount(transaction, scope);
  const transactions =
    await listPrismaPortfolioTransactionsByAccountIdForProfileInTransaction(
      transaction,
      scope.profileId,
      scope.portfolioAccountId,
    );
  const actions = await transaction.portfolioCorporateAction.findMany({
    where: { portfolioAccountId: account.id },
    select: {
      id: true,
      portfolioPositionId: true,
      effectiveAt: true,
      intradayOrder: true,
      resultingQuantity: true,
      cashInLieuAmount: true,
    },
  });
  const ledger = mergeCorporateActionsIntoTransactionLedger(
    transactions,
    actions,
  );
  const nextOrder = new Map<number, number>();
  for (const row of [...transactions, ...actions]) {
    const day = (
      'executedAt' in row ? row.executedAt : row.effectiveAt
    ).getTime();
    nextOrder.set(
      day,
      Math.max(nextOrder.get(day) ?? 0, (row.intradayOrder ?? 0) + 1),
    );
  }
  const pending: Prisma.PortfolioTransactionCreateManyInput[] = [];
  const checkedPositions = new Set<string>();
  return {
    account,
    ledger,
    async append(
      input: PersistPortfolioTransactionInput,
      importExternalId: string | null,
    ) {
      if (
        input.portfolioAccountId !== account.id ||
        input.profileId !== scope.profileId
      )
        throw new PortfolioTransactionPersistenceError(
          CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound,
        );
      if (
        input.portfolioPositionId &&
        !checkedPositions.has(input.portfolioPositionId)
      ) {
        await validatePortfolioTransactionPositionScope(transaction, input);
        checkedPositions.add(input.portfolioPositionId);
      }
      const day = input.executedAt.getTime();
      const intradayOrder = nextOrder.get(day) ?? 0;
      nextOrder.set(day, intradayOrder + 1);
      const summary = {
        ...createPortfolioTransactionSummaryFromInput(
          input,
          'pending-' + pending.length,
        ),
        intradayOrder,
      };
      pending.push({
        ...getPortfolioTransactionPersistenceData(input),
        intradayOrder,
        importExternalId,
      });
      transactions.push(summary);
      ledger.push(summary);
      return summary;
    },
    async flush() {
      if (!pending.length) return;
      const check = validatePortfolioTransactionLedgerNeverNegative(
        account.kind,
        mergeCorporateActionsIntoTransactionLedger(transactions, actions),
      );
      if (!check.ok) throw new PortfolioTransactionPersistenceError(check.code);
      await transaction.portfolioTransaction.createMany({ data: pending });
      pending.length = 0;
    },
  };
}

/**
 * Persists one support-to-support arbitrage as two transaction rows under the
 * same locked account ledger.
 *
 * @param input Normalized source and target arbitrage rows.
 * @returns The created source and target transaction summaries.
 */
export async function createPrismaPortfolioArbitrage(
  input: PersistPortfolioArbitrageInput,
): Promise<
  readonly [PortfolioTransactionSummary, PortfolioTransactionSummary]
> {
  return runQuotaWrite(async (transaction) => {
    const account = await lockPortfolioTransactionAccount(
      transaction,
      input.source,
    );
    await validatePortfolioTransactionPositionScope(transaction, input.source);
    await validatePortfolioTransactionPositionScope(transaction, input.target);
    const transactions = await listPortfolioTransactionRecordsForLockedAccount(
      transaction,
      input.source.portfolioAccountId,
    );
    const holdingCheck = validatePersistedSellDoesNotExceedHolding(
      input.source,
      account.kind,
      transactions,
    );

    if (!holdingCheck.ok) {
      throw new PortfolioTransactionPersistenceError(holdingCheck.code);
    }

    await assertPortfolioTransactionLedgerNeverNegative(
      transaction,
      account.kind,
      input.source.portfolioAccountId,
      [
        ...transactions,
        createPortfolioTransactionSummaryFromInput(input.source),
        createPortfolioTransactionSummaryFromInput(input.target),
      ],
    );

    const intradayOrder = await getNextPortfolioLedgerIntradayOrder(
      transaction,
      input.source.portfolioAccountId,
      input.source.executedAt,
    );
    const sourceTransaction = await transaction.portfolioTransaction.create({
      data: {
        ...getPortfolioTransactionPersistenceData(input.source),
        intradayOrder,
      },
      select: portfolioTransactionSelect,
    });
    const targetTransaction = await transaction.portfolioTransaction.create({
      data: {
        ...getPortfolioTransactionPersistenceData(input.target),
        intradayOrder: intradayOrder + 1,
      },
      select: portfolioTransactionSelect,
    });

    return [
      mapPortfolioTransactionRecord(sourceTransaction),
      mapPortfolioTransactionRecord(targetTransaction),
    ];
  });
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
  return prisma.$transaction(async (transaction) => {
    const account = await lockPortfolioTransactionAccount(transaction, input);
    const existingTransaction =
      await transaction.portfolioTransaction.findFirst({
        where: {
          id: transactionId,
          portfolioAccountId: input.portfolioAccountId,
          portfolioAccount: {
            ...getActivePortfolioAccountOwnershipFilter(input.profileId),
          },
        },
        select: {
          ...portfolioTransactionSelect,
          portfolioPositionId: true,
        },
      });

    if (!existingTransaction) {
      return null;
    }

    await validatePortfolioTransactionPositionScope(
      transaction,
      input,
      existingTransaction.portfolioPositionId,
    );
    const transactions = await listPortfolioTransactionRecordsForLockedAccount(
      transaction,
      input.portfolioAccountId,
    );
    const positionOpeningCheck =
      validatePersistedPositionOpeningIsFirstAndUnique(
        input,
        transactions,
        transactionId,
      );

    if (!positionOpeningCheck.ok) {
      throw new PortfolioTransactionPersistenceError(positionOpeningCheck.code);
    }

    const holdingCheck = validatePersistedSellDoesNotExceedHolding(
      input,
      account.kind,
      transactions,
      transactionId,
    );

    if (!holdingCheck.ok) {
      throw new PortfolioTransactionPersistenceError(holdingCheck.code);
    }

    await assertPortfolioTransactionLedgerNeverNegative(
      transaction,
      account.kind,
      input.portfolioAccountId,
      transactions.map((transaction) =>
        transaction.id === transactionId
          ? {
              ...createPortfolioTransactionSummaryFromInput(
                input,
                transactionId,
                {
                  createdAt: transaction.createdAt,
                  updatedAt: transaction.updatedAt,
                },
              ),
              intradayOrder: transaction.intradayOrder ?? 0,
            }
          : transaction,
      ),
    );

    await transaction.portfolioTransaction.updateMany({
      where: {
        id: transactionId,
        portfolioAccountId: input.portfolioAccountId,
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(input.profileId),
        },
      },
      data: getPortfolioTransactionPersistenceData(input),
    });

    const updatedTransaction = await transaction.portfolioTransaction.findFirst(
      {
        where: {
          id: transactionId,
          portfolioAccountId: input.portfolioAccountId,
          portfolioAccount: {
            ...getActivePortfolioAccountOwnershipFilter(input.profileId),
          },
        },
        select: portfolioTransactionSelect,
      },
    );

    return updatedTransaction
      ? mapPortfolioTransactionRecord(updatedTransaction)
      : null;
  });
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
  return prisma.$transaction(async (transaction) => {
    const account = await transaction.$queryRaw<
      Array<{ id: string; kind: PortfolioAccountKind }>
    >`
      SELECT "id", "kind"
      FROM "PortfolioAccount"
      WHERE "id" = ${input.accountId}
        AND "profileId" = ${input.profileId}
        AND "isArchived" = false
      FOR UPDATE
    `;

    if (!account[0]) {
      return false;
    }

    const transactions = await listPortfolioTransactionRecordsForLockedAccount(
      transaction,
      input.accountId,
    );
    const existingTransaction = transactions.find(
      (transaction) => transaction.id === input.transactionId,
    );

    if (!existingTransaction) {
      return false;
    }

    const deletedTransactionIds = getPortfolioTransactionDeletionIds(
      transactions,
      existingTransaction,
    );

    await assertPortfolioTransactionLedgerNeverNegative(
      transaction,
      account[0].kind,
      input.accountId,
      transactions.filter(
        (transaction) => !deletedTransactionIds.includes(transaction.id),
      ),
    );

    const result = await transaction.portfolioTransaction.deleteMany({
      where: {
        id: {
          in: deletedTransactionIds,
        },
        portfolioAccountId: input.accountId,
        portfolioAccount: {
          ...getActivePortfolioAccountOwnershipFilter(input.profileId),
        },
      },
    });

    return result.count > 0;
  });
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
  transactionGroupId: true,
  createdAt: true,
  updatedAt: true,
  intradayOrder: true,
  corporateActionId: true,
} as const;

async function getNextPortfolioLedgerIntradayOrder(
  transaction: Prisma.TransactionClient,
  accountId: string,
  executedAt: Date,
) {
  const [latestTransaction, latestAction] = await Promise.all([
    transaction.portfolioTransaction.findFirst({
      where: { portfolioAccountId: accountId, executedAt },
      orderBy: { intradayOrder: 'desc' },
      select: { intradayOrder: true },
    }),
    transaction.portfolioCorporateAction.findFirst({
      where: { portfolioAccountId: accountId, effectiveAt: executedAt },
      orderBy: { intradayOrder: 'desc' },
      select: { intradayOrder: true },
    }),
  ]);

  return (
    Math.max(
      latestTransaction?.intradayOrder ?? -1,
      latestAction?.intradayOrder ?? -1,
    ) + 1
  );
}

function getPortfolioTransactionPageWhere(
  input: PortfolioTransactionPageInput,
): Prisma.PortfolioTransactionWhereInput {
  const query = input.filters.query?.trim();

  return {
    portfolioAccountId: input.accountId,
    portfolioAccount: {
      profileId: input.profileId,
    },
    ...(input.filters.kind ? { kind: input.filters.kind } : {}),
    ...(input.filters.startDate || input.filters.endDate
      ? {
          executedAt: {
            ...(input.filters.startDate
              ? { gte: getUtcDayStart(input.filters.startDate) }
              : {}),
            ...(input.filters.endDate
              ? { lte: getUtcDayEnd(input.filters.endDate) }
              : {}),
          },
        }
      : {}),
    ...(query
      ? {
          OR: [
            { assetLabel: { contains: query, mode: 'insensitive' } },
            { assetSymbol: { contains: query, mode: 'insensitive' } },
            { assetIsin: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

function getUtcDayStart(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

function getUtcDayEnd(date: string) {
  return new Date(`${date}T23:59:59.999Z`);
}

function getPortfolioTransactionPersistenceData(
  input: PersistPortfolioTransactionInput,
) {
  return {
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
    transactionGroupId: input.transactionGroupId ?? null,
  };
}

async function lockPortfolioTransactionAccount(
  transaction: Prisma.TransactionClient,
  input: Pick<
    PersistPortfolioTransactionInput,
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

  if (!accounts[0]) {
    throw new PortfolioTransactionPersistenceError(
      CREATE_PORTFOLIO_TRANSACTION_ERRORS.accountNotFound,
    );
  }

  return accounts[0];
}

async function listPortfolioTransactionRecordsForLockedAccount(
  transaction: Prisma.TransactionClient,
  accountId: string,
) {
  const transactions = await transaction.portfolioTransaction.findMany({
    where: {
      portfolioAccountId: accountId,
    },
    orderBy: [{ executedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: portfolioTransactionSelect,
  });

  return transactions.map(mapPortfolioTransactionRecord);
}

async function assertPortfolioTransactionLedgerNeverNegative(
  transaction: Prisma.TransactionClient,
  accountKind: PortfolioAccountKind,
  accountId: string,
  transactions: readonly PortfolioTransactionSummary[],
) {
  const actions = await transaction.portfolioCorporateAction.findMany({
    where: { portfolioAccountId: accountId },
    select: {
      cashInLieuAmount: true,
      effectiveAt: true,
      id: true,
      intradayOrder: true,
      portfolioPositionId: true,
      resultingQuantity: true,
    },
  });
  const result = validatePortfolioTransactionLedgerNeverNegative(
    accountKind,
    mergeCorporateActionsIntoTransactionLedger(transactions, actions),
  );

  if (!result.ok) {
    throw new PortfolioTransactionPersistenceError(result.code);
  }
}

function mergeCorporateActionsIntoTransactionLedger(
  transactions: readonly PortfolioTransactionSummary[],
  actions: ReadonlyArray<{
    cashInLieuAmount: { toString(): string } | null;
    effectiveAt: Date;
    id: string;
    intradayOrder: number;
    portfolioPositionId: string;
    resultingQuantity: { toString(): string };
  }>,
) {
  const holdings = new Map<string, bigint>();
  const merged: PortfolioTransactionSummary[] = [];
  const events = [
    ...transactions.map((transaction) => ({
      date: transaction.executedAt,
      id: transaction.id,
      order: transaction.intradayOrder ?? 0,
      transaction,
      type: 'TRANSACTION' as const,
    })),
    ...actions.map((action) => ({
      action,
      date: action.effectiveAt,
      id: action.id,
      order: action.intradayOrder,
      type: 'ACTION' as const,
    })),
  ].sort(
    (left, right) =>
      left.date.getTime() - right.date.getTime() ||
      left.order - right.order ||
      left.id.localeCompare(right.id),
  );

  for (const event of events) {
    if (event.type === 'TRANSACTION') {
      merged.push(event.transaction);
      const positionId = event.transaction.portfolioPositionId;
      if (!positionId || !event.transaction.quantity) continue;
      const movement = decimalStringToScaledBigInt(
        event.transaction.quantity,
        8,
      );
      const current = holdings.get(positionId) ?? BigInt(0);
      const decreasing =
        event.transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
        event.transaction.kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut;
      holdings.set(
        positionId,
        decreasing ? current - movement : current + movement,
      );
      continue;
    }

    const positionId = event.action.portfolioPositionId;
    const current = holdings.get(positionId) ?? BigInt(0);
    const resulting = decimalStringToScaledBigInt(
      event.action.resultingQuantity.toString(),
      8,
    );
    const difference = resulting - current;
    if (difference === BigInt(0)) continue;
    holdings.set(positionId, resulting);
    const quantity = scaledBigIntToDecimalString(
      difference < BigInt(0) ? -difference : difference,
      8,
    );
    merged.push({
      amount: '0.00',
      assetIsin: null,
      assetLabel: null,
      assetSymbol: null,
      assetType: 'STOCK',
      corporateActionId: event.action.id,
      createdAt: event.action.effectiveAt,
      currency: 'EUR',
      description: null,
      executedAt: event.action.effectiveAt,
      feeAmount: null,
      id: `corporate-action:${event.action.id}`,
      intradayOrder: event.action.intradayOrder,
      kind:
        difference < BigInt(0)
          ? PORTFOLIO_TRANSACTION_KINDS.sell
          : PORTFOLIO_TRANSACTION_KINDS.buy,
      portfolioPositionId: positionId,
      quantity,
      transactionGroupId: null,
      unitPrice: null,
      updatedAt: event.action.effectiveAt,
    });
  }

  return merged;
}

function getPortfolioTransactionDeletionIds(
  transactions: readonly PortfolioTransactionSummary[],
  deletedTransaction: PortfolioTransactionSummary,
) {
  if (!deletedTransaction.transactionGroupId) {
    return [deletedTransaction.id];
  }

  return transactions
    .filter(
      (transaction) =>
        transaction.transactionGroupId ===
        deletedTransaction.transactionGroupId,
    )
    .map((transaction) => transaction.id);
}

function createPortfolioTransactionSummaryFromInput(
  input: PersistPortfolioTransactionInput,
  id = '',
  timestamps: { createdAt: Date; updatedAt: Date } = {
    createdAt: new Date(),
    updatedAt: new Date(),
  },
): PortfolioTransactionSummary {
  return {
    id,
    intradayOrder: Number.MAX_SAFE_INTEGER,
    amount: input.amount,
    assetIsin: input.assetIsin,
    assetLabel: input.assetLabel,
    assetSymbol: input.assetSymbol,
    assetType: input.assetType,
    createdAt: timestamps.createdAt,
    currency: input.currency,
    description: input.description,
    executedAt: input.executedAt,
    feeAmount: input.feeAmount,
    kind: input.kind,
    portfolioPositionId: input.portfolioPositionId,
    quantity: input.quantity,
    transactionGroupId: input.transactionGroupId ?? null,
    unitPrice: input.unitPrice,
    updatedAt: timestamps.updatedAt,
  };
}

async function validatePortfolioTransactionPositionScope(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioTransactionInput,
  existingPositionId: string | null = null,
) {
  if (!input.portfolioPositionId) {
    return;
  }

  const allowArchivedPosition =
    existingPositionId === input.portfolioPositionId;
  const positions = await transaction.$queryRaw<
    Array<{
      assetType: PortfolioTransactionSummary['assetType'];
      id: string;
    }>
  >`
    SELECT "PortfolioPosition"."assetType", "PortfolioPosition"."id"
    FROM "PortfolioPosition"
    INNER JOIN "PortfolioAccount"
      ON "PortfolioAccount"."id" = "PortfolioPosition"."portfolioAccountId"
    WHERE "PortfolioPosition"."id" = ${input.portfolioPositionId}
      AND "PortfolioPosition"."portfolioAccountId" = ${input.portfolioAccountId}
      AND "PortfolioAccount"."profileId" = ${input.profileId}
      AND "PortfolioAccount"."isArchived" = false
      AND (${allowArchivedPosition} = true OR "PortfolioPosition"."isArchived" = false)
    FOR UPDATE OF "PortfolioPosition"
  `;
  const position = positions[0] ?? null;

  if (!position || position.assetType !== input.assetType) {
    throw new PortfolioTransactionPersistenceError(
      CREATE_PORTFOLIO_TRANSACTION_ERRORS.positionNotFound,
    );
  }
}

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

function mapPortfolioCalculationTransactionRecord(transaction: {
  amount: { toString(): string };
  assetType: PortfolioTransactionSummary['assetType'];
  createdAt: Date;
  executedAt: Date;
  feeAmount: { toString(): string } | null;
  id: string;
  kind: PortfolioTransactionKind;
  portfolioAccountId: string;
  portfolioPositionId: string | null;
  quantity: { toString(): string } | null;
}): PortfolioCalculationTransactionSummaryWithAccountId {
  return {
    id: transaction.id,
    amount: transaction.amount.toString(),
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: transaction.assetType,
    createdAt: transaction.createdAt,
    currency: 'EUR',
    description: null,
    executedAt: transaction.executedAt,
    feeAmount: transaction.feeAmount?.toString() ?? null,
    kind: transaction.kind,
    portfolioAccountId: transaction.portfolioAccountId,
    portfolioPositionId: transaction.portfolioPositionId,
    quantity: transaction.quantity?.toString() ?? null,
    transactionGroupId: null,
    unitPrice: null,
    updatedAt: transaction.createdAt,
  };
}

function mapPortfolioOnboardingTransactionRecord(transaction: {
  amount: { toString(): string };
  assetType: PortfolioTransactionSummary['assetType'];
  corporateActionId: string | null;
  createdAt: Date;
  executedAt: Date;
  id: string;
  intradayOrder: number;
  kind: PortfolioTransactionKind;
  portfolioPositionId: string | null;
  quantity: { toString(): string } | null;
}): PortfolioTransactionSummary {
  return {
    amount: transaction.amount.toString(),
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: transaction.assetType,
    corporateActionId: transaction.corporateActionId,
    createdAt: transaction.createdAt,
    currency: 'EUR',
    description: null,
    executedAt: transaction.executedAt,
    feeAmount: null,
    id: transaction.id,
    intradayOrder: transaction.intradayOrder,
    kind: transaction.kind,
    portfolioPositionId: transaction.portfolioPositionId,
    quantity: transaction.quantity?.toString() ?? null,
    transactionGroupId: null,
    unitPrice: null,
    updatedAt: transaction.createdAt,
  };
}

function mapCashInLieuCalculationTransaction(
  action: {
    cashInLieuAmount: { toString(): string };
    effectiveAt: Date;
    id: string;
    intradayOrder: number;
    portfolioPositionId: string;
  },
  accountId: string,
): PortfolioCalculationTransactionSummaryWithAccountId {
  return {
    amount: action.cashInLieuAmount.toString(),
    assetIsin: null,
    assetLabel: null,
    assetSymbol: null,
    assetType: 'STOCK',
    corporateActionId: action.id,
    createdAt: action.effectiveAt,
    currency: 'EUR',
    description: 'Soulte de regroupement',
    executedAt: action.effectiveAt,
    feeAmount: null,
    id: `corporate-action-cash:${action.id}`,
    intradayOrder: action.intradayOrder,
    kind: PORTFOLIO_TRANSACTION_KINDS.sell,
    portfolioAccountId: accountId,
    portfolioPositionId: action.portfolioPositionId,
    quantity: null,
    transactionGroupId: null,
    unitPrice: null,
    updatedAt: action.effectiveAt,
  };
}

/**
 * Normalizes database aggregate money values to the two-decimal string shape
 * used by portfolio UI formatters.
 *
 * @param value Raw aggregate value returned by the database driver.
 * @returns A decimal money string with exactly two fraction digits.
 */
function formatDatabaseMoneyValue(value: unknown): string {
  const rawValue = String(value ?? '0').trim();
  const isNegative = rawValue.startsWith('-');
  const absoluteValue = isNegative ? rawValue.slice(1) : rawValue;
  const [wholePart = '0', fractionPart = ''] = absoluteValue.split('.');
  const normalizedWholePart = wholePart === '' ? '0' : wholePart;
  const normalizedFractionPart = (fractionPart + '00').slice(0, 2);

  return `${isNegative ? '-' : ''}${normalizedWholePart}.${normalizedFractionPart}`;
}
