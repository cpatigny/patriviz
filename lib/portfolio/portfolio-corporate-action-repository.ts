/**
 * @fileoverview Profile-scoped, transactional persistence for splits and
 * reverse splits.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { runQuotaWrite } from '@/lib/billing/quota-transaction';
import type { PortfolioCorporateActionSummary } from '@/lib/types/portfolio';
import {
  PORTFOLIO_CORPORATE_ACTION_ERRORS,
  isPortfolioCorporateActionAssetTypeEligible,
  isPortfolioCorporateActionRatioValid,
  resolvePortfolioCorporateActionResultingQuantity,
  type PersistPortfolioCorporateActionInput,
} from './portfolio-corporate-actions';
import { decimalStringToScaledBigInt } from './money';
import { getPortfolioCorporateActionQuantityDifference } from './portfolio-corporate-action-math';
import { PORTFOLIO_TRANSACTION_KINDS } from '@/lib/constants/portfolio';

export class PortfolioCorporateActionPersistenceError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = 'PortfolioCorporateActionPersistenceError';
  }
}

/**
 * Removes corporate actions before restricted positions during account erasure.
 * @param transaction Account deletion transaction.
 * @param profileId Owner of the accounts to erase.
 * @returns Number of deleted actions.
 */
export async function deletePrismaPortfolioCorporateActionsByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioCorporateAction.deleteMany({
    where: { portfolioAccount: { profileId } },
  });
}

/** Lists splits for the active portfolio without an account-by-account query.
 * @param profileId Owner of the portfolio.
 * @returns Corporate actions scoped to active accounts.
 */
export async function listPrismaPortfolioCorporateActionsByProfileId(
  profileId: string,
) {
  const rows = await prisma.portfolioCorporateAction.findMany({
    where: { portfolioAccount: { profileId, isArchived: false } },
    select: portfolioCorporateActionSelect,
  });
  return rows.map(mapPortfolioCorporateActionRecord);
}

/** Lists corporate actions for one profile-owned account. */
export async function listPrismaPortfolioCorporateActionsByAccountIdForProfile(
  profileId: string,
  accountId: string,
): Promise<PortfolioCorporateActionSummary[]> {
  const rows = await prisma.portfolioCorporateAction.findMany({
    where: { portfolioAccountId: accountId, portfolioAccount: { profileId } },
    orderBy: [
      { effectiveAt: 'desc' },
      { intradayOrder: 'desc' },
      { id: 'desc' },
    ],
    select: portfolioCorporateActionSelect,
  });

  return rows.map(mapPortfolioCorporateActionRecord);
}

/** Creates an action after replaying the locked account ledger. */
export async function createPrismaPortfolioCorporateAction(
  input: PersistPortfolioCorporateActionInput,
) {
  return runQuotaWrite((transaction) =>
    createPrismaPortfolioCorporateActionInTransaction(transaction, input),
  );
}

/** Creates an action inside an existing atomic import transaction. */
export async function createPrismaPortfolioCorporateActionInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioCorporateActionInput,
) {
  await lockAndValidateScope(transaction, input);
  const intradayOrder = await makeIntradayOrderAvailable(transaction, input);
  const quantityBefore = await calculateQuantityBeforeAction(transaction, {
    ...input,
    intradayOrder,
  });
  const resulting = resolvePortfolioCorporateActionResultingQuantity(
    quantityBefore,
    input,
  );
  const theoreticalQuantity = resolvePortfolioCorporateActionResultingQuantity(
    quantityBefore,
    { ...input, resultingQuantity: null },
  ).quantity;
  assertCashInLieuValid(input, quantityBefore, resulting.quantity);
  const row = await transaction.portfolioCorporateAction.create({
    data: {
      cashInLieuAmount: input.cashInLieuAmount,
      description: input.description,
      effectiveAt: input.effectiveAt,
      externalId: input.externalId,
      intradayOrder,
      kind: input.kind,
      portfolioAccountId: input.portfolioAccountId,
      portfolioPositionId: input.portfolioPositionId,
      quantityBefore,
      ratioDenominator: input.ratioDenominator,
      ratioNumerator: input.ratioNumerator,
      theoreticalQuantity,
      resultingQuantity: resulting.quantity,
      resultingQuantitySource: resulting.source,
      source: input.source,
    },
    select: portfolioCorporateActionSelect,
  });
  await assertPositionLedgerValid(transaction, input.portfolioPositionId);
  return mapPortfolioCorporateActionRecord(row);
}

/** Updates an action and atomically revalidates all later holdings. */
export async function updatePrismaPortfolioCorporateAction(
  actionId: string,
  input: PersistPortfolioCorporateActionInput,
) {
  return runQuotaWrite(async (transaction) => {
    await lockAndValidateScope(transaction, input);
    const existing = await transaction.portfolioCorporateAction.findFirst({
      where: {
        id: actionId,
        portfolioAccountId: input.portfolioAccountId,
        portfolioAccount: { profileId: input.profileId },
      },
      select: { id: true, portfolioPositionId: true },
    });
    if (!existing) return null;

    const intradayOrder = await makeIntradayOrderAvailable(transaction, input);
    const quantityBefore = await calculateQuantityBeforeAction(transaction, {
      ...input,
      excludeActionId: actionId,
      intradayOrder,
    });
    const resulting = resolvePortfolioCorporateActionResultingQuantity(
      quantityBefore,
      input,
    );
    const theoreticalQuantity =
      resolvePortfolioCorporateActionResultingQuantity(quantityBefore, {
        ...input,
        resultingQuantity: null,
      }).quantity;
    assertCashInLieuValid(input, quantityBefore, resulting.quantity);
    const row = await transaction.portfolioCorporateAction.update({
      where: { id: actionId },
      data: {
        cashInLieuAmount: input.cashInLieuAmount,
        description: input.description,
        effectiveAt: input.effectiveAt,
        externalId: input.externalId,
        intradayOrder,
        kind: input.kind,
        portfolioAccountId: input.portfolioAccountId,
        portfolioPositionId: input.portfolioPositionId,
        quantityBefore,
        ratioDenominator: input.ratioDenominator,
        ratioNumerator: input.ratioNumerator,
        theoreticalQuantity,
        resultingQuantity: resulting.quantity,
        resultingQuantitySource: resulting.source,
        source: input.source,
      },
      select: portfolioCorporateActionSelect,
    });
    await assertPositionLedgerValid(transaction, input.portfolioPositionId);
    if (existing.portfolioPositionId !== input.portfolioPositionId) {
      await assertPositionLedgerValid(
        transaction,
        existing.portfolioPositionId,
      );
    }
    await compactIntradayOrders(transaction, input.portfolioAccountId);
    return mapPortfolioCorporateActionRecord(row);
  });
}

/** Deletes an action only when replay keeps the later ledger valid. */
export async function deletePrismaPortfolioCorporateAction(input: {
  accountId: string;
  actionId: string;
  profileId: string;
}) {
  return prisma.$transaction(async (transaction) => {
    await lockAccount(transaction, input.profileId, input.accountId);
    const existing = await transaction.portfolioCorporateAction.findFirst({
      where: {
        id: input.actionId,
        portfolioAccountId: input.accountId,
        portfolioAccount: { profileId: input.profileId },
      },
      select: { portfolioPositionId: true },
    });
    if (!existing) return false;
    await transaction.portfolioCorporateAction.delete({
      where: { id: input.actionId },
    });
    await assertPositionLedgerValid(transaction, existing.portfolioPositionId);
    await compactIntradayOrders(transaction, input.accountId);
    return true;
  });
}

const portfolioCorporateActionSelect = {
  cashInLieuAmount: true,
  createdAt: true,
  description: true,
  effectiveAt: true,
  externalId: true,
  id: true,
  intradayOrder: true,
  kind: true,
  portfolioAccountId: true,
  portfolioPositionId: true,
  quantityBefore: true,
  ratioDenominator: true,
  ratioNumerator: true,
  resultingQuantity: true,
  resultingQuantitySource: true,
  source: true,
  theoreticalQuantity: true,
  updatedAt: true,
  portfolioPosition: { select: { label: true, symbol: true } },
} as const;

function mapPortfolioCorporateActionRecord(row: {
  cashInLieuAmount: { toString(): string } | null;
  createdAt: Date;
  description: string | null;
  effectiveAt: Date;
  externalId: string | null;
  id: string;
  intradayOrder: number;
  kind: PortfolioCorporateActionSummary['kind'];
  portfolioAccountId: string;
  portfolioPositionId: string;
  quantityBefore: { toString(): string } | null;
  ratioDenominator: number;
  ratioNumerator: number;
  resultingQuantity: { toString(): string };
  resultingQuantitySource: PortfolioCorporateActionSummary['resultingQuantitySource'];
  source: PortfolioCorporateActionSummary['source'];
  theoreticalQuantity: { toString(): string } | null;
  updatedAt: Date;
  portfolioPosition: { label: string; symbol: string | null };
}): PortfolioCorporateActionSummary {
  const { portfolioPosition, ...action } = row;
  return {
    ...action,
    positionLabel: portfolioPosition.label,
    positionSymbol: portfolioPosition.symbol,
    quantityBefore: row.quantityBefore?.toString() ?? null,
    cashInLieuAmount: row.cashInLieuAmount?.toString() ?? null,
    resultingQuantity: row.resultingQuantity.toString(),
    theoreticalQuantity: row.theoreticalQuantity?.toString() ?? null,
  };
}

async function lockAndValidateScope(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioCorporateActionInput,
) {
  const account = await lockAccount(
    transaction,
    input.profileId,
    input.portfolioAccountId,
  );
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (input.effectiveAt < account.openedAt || input.effectiveAt > today) {
    throw new PortfolioCorporateActionPersistenceError(
      PORTFOLIO_CORPORATE_ACTION_ERRORS.invalidDate,
    );
  }
  if (
    !isPortfolioCorporateActionRatioValid(
      input.kind,
      input.ratioNumerator,
      input.ratioDenominator,
    )
  ) {
    throw new PortfolioCorporateActionPersistenceError(
      PORTFOLIO_CORPORATE_ACTION_ERRORS.invalidRatio,
    );
  }
  const position = await transaction.portfolioPosition.findFirst({
    where: {
      id: input.portfolioPositionId,
      portfolioAccountId: input.portfolioAccountId,
      isArchived: false,
      portfolioAccount: { profileId: input.profileId, isArchived: false },
    },
    select: { assetType: true },
  });
  if (!position)
    throw new PortfolioCorporateActionPersistenceError(
      PORTFOLIO_CORPORATE_ACTION_ERRORS.positionNotFound,
    );
  if (!isPortfolioCorporateActionAssetTypeEligible(position.assetType)) {
    throw new PortfolioCorporateActionPersistenceError(
      PORTFOLIO_CORPORATE_ACTION_ERRORS.positionNotEligible,
    );
  }
}

async function lockAccount(
  transaction: Prisma.TransactionClient,
  profileId: string,
  accountId: string,
) {
  const rows = await transaction.$queryRaw<
    Array<{ id: string; openedAt: Date }>
  >`
    SELECT "id", "openedAt" FROM "PortfolioAccount"
    WHERE "id" = ${accountId} AND "profileId" = ${profileId} AND "isArchived" = false
    FOR UPDATE
  `;
  if (!rows[0])
    throw new PortfolioCorporateActionPersistenceError(
      PORTFOLIO_CORPORATE_ACTION_ERRORS.accountNotFound,
    );
  return rows[0];
}

async function makeIntradayOrderAvailable(
  transaction: Prisma.TransactionClient,
  input: Pick<
    PersistPortfolioCorporateActionInput,
    'effectiveAt' | 'intradayOrder' | 'portfolioAccountId'
  >,
) {
  const requested = Math.max(0, input.intradayOrder);
  await transaction.portfolioTransaction.updateMany({
    where: {
      portfolioAccountId: input.portfolioAccountId,
      executedAt: input.effectiveAt,
      intradayOrder: { gte: requested },
    },
    data: { intradayOrder: { increment: 1 } },
  });
  await transaction.portfolioCorporateAction.updateMany({
    where: {
      portfolioAccountId: input.portfolioAccountId,
      effectiveAt: input.effectiveAt,
      intradayOrder: { gte: requested },
    },
    data: { intradayOrder: { increment: 1 } },
  });
  return requested;
}

async function calculateQuantityBeforeAction(
  transaction: Prisma.TransactionClient,
  input: Pick<
    PersistPortfolioCorporateActionInput,
    'effectiveAt' | 'intradayOrder' | 'portfolioPositionId'
  > & { excludeActionId?: string },
) {
  const events = await listPositionLedgerEvents(
    transaction,
    input.portfolioPositionId,
    input.excludeActionId,
  );
  let quantity = BigInt(0);
  for (const event of events) {
    if (
      event.date > input.effectiveAt ||
      (event.date.getTime() === input.effectiveAt.getTime() &&
        event.order >= input.intradayOrder)
    )
      break;
    quantity = applyLedgerEvent(quantity, event);
  }
  return scaledQuantity(quantity);
}

async function assertPositionLedgerValid(
  transaction: Prisma.TransactionClient,
  positionId: string,
) {
  const events = await listPositionLedgerEvents(transaction, positionId);
  let quantity = BigInt(0);
  for (const event of events) {
    quantity = applyLedgerEvent(quantity, event);
    if (quantity < BigInt(0)) {
      throw new PortfolioCorporateActionPersistenceError(
        PORTFOLIO_CORPORATE_ACTION_ERRORS.invalidHistory,
      );
    }
  }
}

type LedgerEvent =
  | {
      date: Date;
      id: string;
      kind: 'ACTION';
      order: number;
      resultingQuantity: string;
    }
  | {
      date: Date;
      id: string;
      kind: 'INCREASE' | 'DECREASE';
      order: number;
      quantity: string;
    };

async function listPositionLedgerEvents(
  transaction: Prisma.TransactionClient,
  positionId: string,
  excludeActionId?: string,
): Promise<LedgerEvent[]> {
  const [transactions, actions] = await Promise.all([
    transaction.portfolioTransaction.findMany({
      where: {
        portfolioPositionId: positionId,
        kind: {
          in: [
            'POSITION_OPENING',
            'BUY',
            'SELL',
            'ARBITRAGE_IN',
            'ARBITRAGE_OUT',
          ],
        },
      },
      select: {
        executedAt: true,
        id: true,
        intradayOrder: true,
        kind: true,
        quantity: true,
      },
    }),
    transaction.portfolioCorporateAction.findMany({
      where: {
        portfolioPositionId: positionId,
        ...(excludeActionId ? { id: { not: excludeActionId } } : {}),
      },
      select: {
        effectiveAt: true,
        id: true,
        intradayOrder: true,
        resultingQuantity: true,
      },
    }),
  ]);
  return [
    ...transactions.flatMap((row): LedgerEvent[] =>
      row.quantity
        ? [
            {
              date: row.executedAt,
              id: row.id,
              order: row.intradayOrder,
              kind:
                row.kind === PORTFOLIO_TRANSACTION_KINDS.sell ||
                row.kind === PORTFOLIO_TRANSACTION_KINDS.arbitrageOut
                  ? 'DECREASE'
                  : 'INCREASE',
              quantity: row.quantity.toString(),
            },
          ]
        : [],
    ),
    ...actions.map(
      (row): LedgerEvent => ({
        date: row.effectiveAt,
        id: row.id,
        kind: 'ACTION',
        order: row.intradayOrder,
        resultingQuantity: row.resultingQuantity.toString(),
      }),
    ),
  ].sort(
    (left, right) =>
      left.date.getTime() - right.date.getTime() ||
      left.order - right.order ||
      left.id.localeCompare(right.id),
  );
}

function applyLedgerEvent(quantity: bigint, event: LedgerEvent) {
  if (event.kind === 'ACTION')
    return decimalStringToScaledBigInt(event.resultingQuantity, 8);
  const movement = decimalStringToScaledBigInt(event.quantity, 8);
  return event.kind === 'DECREASE' ? quantity - movement : quantity + movement;
}

function scaledQuantity(value: bigint) {
  const negative = value < BigInt(0);
  const absolute = negative ? -value : value;
  const whole = absolute / BigInt(100_000_000);
  const fraction = (absolute % BigInt(100_000_000)).toString().padStart(8, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

function assertCashInLieuValid(
  input: PersistPortfolioCorporateActionInput,
  quantityBefore: string,
  resultingQuantity: string,
) {
  if (input.cashInLieuAmount === null) return;
  const theoreticalQuantity = resolvePortfolioCorporateActionResultingQuantity(
    quantityBefore,
    { ...input, resultingQuantity: null },
  ).quantity;
  const difference = getPortfolioCorporateActionQuantityDifference(
    theoreticalQuantity,
    resultingQuantity,
  );
  if (
    input.kind !== 'REVERSE_SPLIT' ||
    difference.kind !== 'MISSING' ||
    !/^\d{1,16}(?:\.\d{1,2})?$/.test(input.cashInLieuAmount) ||
    /^0+(?:\.0{1,2})?$/.test(input.cashInLieuAmount)
  ) {
    throw new PortfolioCorporateActionPersistenceError(
      PORTFOLIO_CORPORATE_ACTION_ERRORS.invalidCashInLieu,
    );
  }
}

async function compactIntradayOrders(
  transaction: Prisma.TransactionClient,
  accountId: string,
) {
  await transaction.$executeRaw`
    WITH events AS (
      SELECT 'transaction' AS type, "id", "executedAt" AS day, "intradayOrder" FROM "PortfolioTransaction" WHERE "portfolioAccountId" = ${accountId}
      UNION ALL
      SELECT 'action' AS type, "id", "effectiveAt" AS day, "intradayOrder" FROM "PortfolioCorporateAction" WHERE "portfolioAccountId" = ${accountId}
    ), ordered AS (
      SELECT type, "id", ROW_NUMBER() OVER (PARTITION BY day ORDER BY "intradayOrder", "id") - 1 AS next_order FROM events
    )
    UPDATE "PortfolioTransaction" t SET "intradayOrder" = o.next_order FROM ordered o WHERE o.type = 'transaction' AND t."id" = o."id"
  `;
  await transaction.$executeRaw`
    WITH events AS (
      SELECT 'transaction' AS type, "id", "executedAt" AS day, "intradayOrder" FROM "PortfolioTransaction" WHERE "portfolioAccountId" = ${accountId}
      UNION ALL
      SELECT 'action' AS type, "id", "effectiveAt" AS day, "intradayOrder" FROM "PortfolioCorporateAction" WHERE "portfolioAccountId" = ${accountId}
    ), ordered AS (
      SELECT type, "id", ROW_NUMBER() OVER (PARTITION BY day ORDER BY "intradayOrder", "id") - 1 AS next_order FROM events
    )
    UPDATE "PortfolioCorporateAction" a SET "intradayOrder" = o.next_order FROM ordered o WHERE o.type = 'action' AND a."id" = o."id"
  `;
}
