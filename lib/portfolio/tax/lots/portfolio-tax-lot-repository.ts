/**
 * @fileoverview Prisma-backed portfolio tax-lot repository helpers.
 */

import 'server-only';

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { runQuotaWrite } from '@/lib/billing/quota-transaction';
import { PORTFOLIO_CALCULATION_ROW_LIMITS } from '@/lib/constants/portfolio';
import type {
  PortfolioTaxLotKind,
  PortfolioTaxLotMetadata,
  PortfolioTaxLotProductType,
  PortfolioTaxLotRegime,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';

import { getActivePortfolioAccountOwnershipFilter } from '../../portfolio-account-access-repository';
import {
  assertPortfolioCalculationRowsWithinLimit,
  getPortfolioCalculationRowProbeLimit,
} from '../../portfolio-calculation-row-limit';

export type PersistPortfolioTaxLotInput = {
  acquiredAt: Date;
  amount?: string | null;
  availableAt?: Date | null;
  costBasisAmount?: string | null;
  currency?: string;
  disposedAt?: Date | null;
  feeAmount?: string | null;
  kind: PortfolioTaxLotKind;
  metadata?: Prisma.InputJsonValue;
  notes?: string | null;
  portfolioAccountId: string;
  portfolioPositionId?: string | null;
  productType?: PortfolioTaxLotProductType | null;
  profileId: string;
  quantity?: string | null;
  socialContributionsPaidAmount?: string | null;
  sourceImportRowId?: string | null;
  sourceTransactionId?: string | null;
  taxableProductAmount?: string | null;
  taxRegime?: PortfolioTaxLotRegime;
  unitPrice?: string | null;
};

export type UpdatePortfolioTaxLotInput = PersistPortfolioTaxLotInput & {
  taxLotId: string;
};

/**
 * Deletes every fiscal tax lot attached to accounts owned by one profile.
 *
 * @param transaction Prisma transaction client used by the caller's atomic
 * account-deletion workflow.
 * @param profileId Profile whose portfolio tax lots should be removed.
 * @returns Prisma delete result for the removed tax lots.
 */
export async function deletePrismaPortfolioTaxLotsByProfileIdInTransaction(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  return transaction.portfolioTaxLot.deleteMany({
    where: {
      portfolioAccount: {
        profileId,
      },
    },
  });
}

/**
 * Lists tax lots for one active account owned by a profile.
 *
 * @param input Scoped profile and account identifiers.
 * @returns Tax lots sorted by acquisition date, or an empty list when the
 * account is inaccessible.
 */
export async function listPrismaPortfolioTaxLotsByAccountIdForProfile(input: {
  accountId: string;
  profileId: string;
}): Promise<PortfolioTaxLotSummary[]> {
  const limit = PORTFOLIO_CALCULATION_ROW_LIMITS.accountTaxLots;

  return prisma.portfolioTaxLot
    .findMany({
      orderBy: [{ acquiredAt: 'asc' }, { createdAt: 'asc' }],
      take: getPortfolioCalculationRowProbeLimit(limit),
      select: portfolioTaxLotSelect,
      where: {
        portfolioAccountId: input.accountId,
        portfolioAccount: getActivePortfolioAccountOwnershipFilter(
          input.profileId,
        ),
      },
    })
    .then((taxLots) =>
      assertPortfolioCalculationRowsWithinLimit(
        taxLots,
        'accountTaxLots',
        limit,
      ).map(mapPortfolioTaxLot),
    );
}

/**
 * Lists all tax lots attached to active accounts owned by a profile.
 *
 * @param profileId Profile whose active account tax lots should be loaded.
 * @returns Tax lots sorted by account and acquisition date.
 */
export async function listPrismaPortfolioTaxLotsByProfileId(
  profileId: string,
): Promise<PortfolioTaxLotSummary[]> {
  const limit = PORTFOLIO_CALCULATION_ROW_LIMITS.profileTaxLots;

  return prisma.portfolioTaxLot
    .findMany({
      orderBy: [
        { portfolioAccountId: 'asc' },
        { acquiredAt: 'asc' },
        { createdAt: 'asc' },
      ],
      take: getPortfolioCalculationRowProbeLimit(limit),
      select: portfolioTaxLotSelect,
      where: {
        portfolioAccount: getActivePortfolioAccountOwnershipFilter(profileId),
      },
    })
    .then((taxLots) =>
      assertPortfolioCalculationRowsWithinLimit(
        taxLots,
        'profileTaxLots',
        limit,
      ).map(mapPortfolioTaxLot),
    );
}

/**
 * Creates one tax lot for an active account owned by a profile.
 *
 * @param input Normalized tax-lot payload.
 * @returns Created tax lot, or `null` when the account is inaccessible.
 */
export async function createPrismaPortfolioTaxLot(
  input: PersistPortfolioTaxLotInput,
): Promise<PortfolioTaxLotSummary | null> {
  return runQuotaWrite(async (transaction) => {
    const account = await transaction.portfolioAccount.findFirst({
      select: { id: true },
      where: {
        id: input.portfolioAccountId,
        ...getActivePortfolioAccountOwnershipFilter(input.profileId),
      },
    });

    if (!account) {
      return null;
    }

    const hasAccessibleRelations = await hasAccessibleTaxLotRelations(
      transaction,
      input,
      account.id,
    );

    if (!hasAccessibleRelations) {
      return null;
    }

    const taxLot = await transaction.portfolioTaxLot.create({
      data: getPortfolioTaxLotWriteData(input, account.id),
      select: portfolioTaxLotSelect,
    });

    return mapPortfolioTaxLot(taxLot);
  });
}

/**
 * Creates one tax lot inside an existing transaction for an active account
 * owned by a profile.
 *
 * @param transaction Prisma transaction client that owns the surrounding lock.
 * @param input Normalized tax-lot payload.
 * @returns Created tax lot, or `null` when scoped relations are inaccessible.
 */
export async function createPrismaPortfolioTaxLotInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioTaxLotInput,
): Promise<PortfolioTaxLotSummary | null> {
  const account = await transaction.portfolioAccount.findFirst({
    select: { id: true },
    where: {
      id: input.portfolioAccountId,
      ...getActivePortfolioAccountOwnershipFilter(input.profileId),
    },
  });

  if (!account) {
    return null;
  }

  const hasAccessibleRelations = await hasAccessibleTaxLotRelations(
    transaction,
    input,
    account.id,
  );

  if (!hasAccessibleRelations) {
    return null;
  }

  const taxLot = await transaction.portfolioTaxLot.create({
    data: getPortfolioTaxLotWriteData(input, account.id),
    select: portfolioTaxLotSelect,
  });

  return mapPortfolioTaxLot(taxLot);
}

/**
 * Finds an existing tax lot that represents the same persisted fiscal fact.
 *
 * @param input Normalized tax-lot payload to compare within an owned account.
 * @returns Matching tax lot, or `null` when no duplicate is present or the
 * account is inaccessible.
 */
export async function findPrismaDuplicatePortfolioTaxLotForProfile(
  input: PersistPortfolioTaxLotInput,
): Promise<PortfolioTaxLotSummary | null> {
  const taxLot = await prisma.portfolioTaxLot.findFirst({
    select: portfolioTaxLotSelect,
    where: {
      ...getPortfolioTaxLotDuplicateWhere(input),
      portfolioAccount: getActivePortfolioAccountOwnershipFilter(
        input.profileId,
      ),
    },
  });

  return taxLot ? mapPortfolioTaxLot(taxLot) : null;
}

/**
 * Finds an existing duplicate fiscal fact inside an existing transaction.
 *
 * @param transaction Prisma transaction client used by the import apply flow.
 * @param input Normalized tax-lot payload to compare within an owned account.
 * @returns Matching tax lot, or `null` when none exists.
 */
export async function findPrismaDuplicatePortfolioTaxLotForProfileInTransaction(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioTaxLotInput,
): Promise<PortfolioTaxLotSummary | null> {
  const taxLot = await transaction.portfolioTaxLot.findFirst({
    select: portfolioTaxLotSelect,
    where: {
      ...getPortfolioTaxLotDuplicateWhere(input),
      portfolioAccount: getActivePortfolioAccountOwnershipFilter(
        input.profileId,
      ),
    },
  });

  return taxLot ? mapPortfolioTaxLot(taxLot) : null;
}

/**
 * Updates one tax lot for an active account owned by a profile.
 *
 * @param input Normalized tax-lot payload and scoped tax-lot identifier.
 * @returns Updated tax lot, or `null` when the tax lot is inaccessible.
 */
export async function updatePrismaPortfolioTaxLot(
  input: UpdatePortfolioTaxLotInput,
): Promise<PortfolioTaxLotSummary | null> {
  return prisma.$transaction(async (transaction) => {
    const taxLot = await transaction.portfolioTaxLot.findFirst({
      select: { id: true, portfolioAccountId: true },
      where: {
        id: input.taxLotId,
        portfolioAccountId: input.portfolioAccountId,
        portfolioAccount: getActivePortfolioAccountOwnershipFilter(
          input.profileId,
        ),
      },
    });

    if (!taxLot) {
      return null;
    }

    const hasAccessibleRelations = await hasAccessibleTaxLotRelations(
      transaction,
      input,
      taxLot.portfolioAccountId,
    );

    if (!hasAccessibleRelations) {
      return null;
    }

    const updatedTaxLot = await transaction.portfolioTaxLot.update({
      data: getPortfolioTaxLotWriteData(input, taxLot.portfolioAccountId),
      select: portfolioTaxLotSelect,
      where: { id: taxLot.id },
    });

    return mapPortfolioTaxLot(updatedTaxLot);
  });
}

/**
 * Deletes one tax lot for an active account owned by a profile.
 *
 * @param input Scoped identifiers for the profile, account, and tax lot.
 * @returns True when a tax lot was deleted, otherwise false.
 */
export async function deletePrismaPortfolioTaxLot(input: {
  accountId: string;
  profileId: string;
  taxLotId: string;
}): Promise<boolean> {
  return prisma.$transaction(async (transaction) => {
    const taxLot = await transaction.portfolioTaxLot.findFirst({
      select: { id: true },
      where: {
        id: input.taxLotId,
        portfolioAccountId: input.accountId,
        portfolioAccount: getActivePortfolioAccountOwnershipFilter(
          input.profileId,
        ),
      },
    });

    if (!taxLot) {
      return false;
    }

    await transaction.portfolioTaxLot.delete({
      where: { id: taxLot.id },
    });

    return true;
  });
}

const portfolioTaxLotSelect = {
  acquiredAt: true,
  amount: true,
  availableAt: true,
  costBasisAmount: true,
  createdAt: true,
  currency: true,
  disposedAt: true,
  feeAmount: true,
  id: true,
  kind: true,
  metadata: true,
  notes: true,
  portfolioAccountId: true,
  portfolioPositionId: true,
  productType: true,
  quantity: true,
  socialContributionsPaidAmount: true,
  sourceTransactionId: true,
  sourceImportRowId: true,
  taxableProductAmount: true,
  taxRegime: true,
  unitPrice: true,
  updatedAt: true,
} as const;

function mapPortfolioTaxLot(
  taxLot: Prisma.PortfolioTaxLotGetPayload<{
    select: typeof portfolioTaxLotSelect;
  }>,
): PortfolioTaxLotSummary {
  return {
    ...taxLot,
    amount: decimalToString(taxLot.amount),
    costBasisAmount: decimalToString(taxLot.costBasisAmount),
    feeAmount: decimalToString(taxLot.feeAmount),
    metadata: normalizePortfolioTaxLotMetadata(taxLot.metadata),
    quantity: decimalToString(taxLot.quantity),
    socialContributionsPaidAmount: decimalToString(
      taxLot.socialContributionsPaidAmount,
    ),
    sourceImportRowId: taxLot.sourceImportRowId,
    taxableProductAmount: decimalToString(taxLot.taxableProductAmount),
    unitPrice: decimalToString(taxLot.unitPrice),
  };
}

function normalizePortfolioTaxLotMetadata(
  metadata: Prisma.JsonValue | null,
): PortfolioTaxLotMetadata | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null;
  }

  const normalized: PortfolioTaxLotMetadata = {};

  for (const [key, value] of Object.entries(metadata)) {
    normalized[key] = value;
  }

  return normalized;
}

function decimalToString(value: { toString: () => string } | null) {
  return value?.toString() ?? null;
}

async function hasAccessibleTaxLotRelations(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioTaxLotInput,
  portfolioAccountId: string,
) {
  const [
    hasAccessiblePosition,
    hasAccessibleSourceTransaction,
    hasAccessibleSourceImportRow,
  ] = await Promise.all([
    hasAccessiblePortfolioPositionRelation(
      transaction,
      input,
      portfolioAccountId,
    ),
    hasAccessibleSourceTransactionRelation(
      transaction,
      input,
      portfolioAccountId,
    ),
    hasAccessibleSourceImportRowRelation(transaction, input),
  ]);

  return (
    hasAccessiblePosition &&
    hasAccessibleSourceTransaction &&
    hasAccessibleSourceImportRow
  );
}

async function hasAccessiblePortfolioPositionRelation(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioTaxLotInput,
  portfolioAccountId: string,
) {
  if (!input.portfolioPositionId) {
    return true;
  }

  const position = await transaction.portfolioPosition.findFirst({
    select: { id: true },
    where: {
      id: input.portfolioPositionId,
      portfolioAccountId,
      portfolioAccount: getActivePortfolioAccountOwnershipFilter(
        input.profileId,
      ),
    },
  });

  return Boolean(position);
}

async function hasAccessibleSourceTransactionRelation(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioTaxLotInput,
  portfolioAccountId: string,
) {
  if (!input.sourceTransactionId) {
    return true;
  }

  const sourceTransaction = await transaction.portfolioTransaction.findFirst({
    select: { id: true },
    where: {
      id: input.sourceTransactionId,
      portfolioAccountId,
      portfolioAccount: getActivePortfolioAccountOwnershipFilter(
        input.profileId,
      ),
    },
  });

  return Boolean(sourceTransaction);
}

async function hasAccessibleSourceImportRowRelation(
  transaction: Prisma.TransactionClient,
  input: PersistPortfolioTaxLotInput,
) {
  if (!input.sourceImportRowId) {
    return true;
  }

  const sourceImportRow = await transaction.portfolioTaxImportRow.findFirst({
    select: { id: true },
    where: {
      id: input.sourceImportRowId,
      batch: {
        profileId: input.profileId,
        portfolioAccountId: input.portfolioAccountId,
      },
    },
  });

  return Boolean(sourceImportRow);
}

function getPortfolioTaxLotWriteData(
  input: PersistPortfolioTaxLotInput,
  portfolioAccountId: string,
) {
  return {
    acquiredAt: input.acquiredAt,
    amount: nullable(input.amount),
    availableAt: nullable(input.availableAt),
    costBasisAmount: nullable(input.costBasisAmount),
    currency: input.currency ?? 'EUR',
    disposedAt: nullable(input.disposedAt),
    feeAmount: nullable(input.feeAmount),
    kind: input.kind,
    ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
    notes: nullable(input.notes),
    portfolioAccountId,
    portfolioPositionId: nullable(input.portfolioPositionId),
    productType: nullable(input.productType),
    quantity: nullable(input.quantity),
    socialContributionsPaidAmount: nullable(
      input.socialContributionsPaidAmount,
    ),
    sourceImportRowId: nullable(input.sourceImportRowId),
    sourceTransactionId: nullable(input.sourceTransactionId),
    taxableProductAmount: nullable(input.taxableProductAmount),
    taxRegime: input.taxRegime ?? 'UNKNOWN',
    unitPrice: nullable(input.unitPrice),
  };
}

function getPortfolioTaxLotDuplicateWhere(input: PersistPortfolioTaxLotInput) {
  return {
    acquiredAt: input.acquiredAt,
    amount: nullable(input.amount),
    availableAt: nullable(input.availableAt),
    costBasisAmount: nullable(input.costBasisAmount),
    currency: input.currency ?? 'EUR',
    disposedAt: nullable(input.disposedAt),
    feeAmount: nullable(input.feeAmount),
    kind: input.kind,
    portfolioAccountId: input.portfolioAccountId,
    portfolioPositionId: nullable(input.portfolioPositionId),
    productType: nullable(input.productType),
    quantity: nullable(input.quantity),
    socialContributionsPaidAmount: nullable(
      input.socialContributionsPaidAmount,
    ),
    sourceTransactionId: nullable(input.sourceTransactionId),
    taxableProductAmount: nullable(input.taxableProductAmount),
    taxRegime: input.taxRegime ?? 'UNKNOWN',
    unitPrice: nullable(input.unitPrice),
  };
}

function nullable<T>(value: T | null | undefined) {
  return value ?? null;
}
