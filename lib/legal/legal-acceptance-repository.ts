/**
 * @fileoverview Repository helpers for legal acceptance evidence.
 */

import 'server-only';

import { createHmac } from 'node:crypto';

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { getServerEnv } from '@/lib/config/server-env';

import {
  CURRENT_LEGAL_DOCUMENTS,
  LEGAL_ACCEPTANCE_RETENTION_YEARS,
} from './legal-documents';

export const LEGAL_ACCEPTANCE_SOURCE_APP_GATE = 'APP_GATE';
export const LEGAL_ACCEPTANCE_SOURCE_CHECKOUT = 'CHECKOUT';

export type LegalAcceptanceSummary = {
  acceptedAt: Date;
  privacyHash: string;
  privacyVersion: string;
  source:
    | typeof LEGAL_ACCEPTANCE_SOURCE_APP_GATE
    | typeof LEGAL_ACCEPTANCE_SOURCE_CHECKOUT;
  subscriptionTermsHash: string | null;
  subscriptionTermsVersion: string | null;
  termsHash: string;
  termsVersion: string;
};

export type AdminLegalAcceptanceProofSummary = LegalAcceptanceSummary & {
  createdAt: Date;
  deletedAccountAt: Date | null;
  id: string;
  ipHash: string | null;
  retentionUntil: Date | null;
  userAgent: string | null;
};

export type LegalAcceptanceSubject = {
  profileId: string;
  userId: string;
};

export type AppLegalAcceptanceStatus = {
  currentAcceptance: LegalAcceptanceSummary | null;
  hasPriorAcceptance: boolean;
};

export type CheckoutLegalAcceptanceStatus = AppLegalAcceptanceStatus;

export type RecordLegalAcceptanceInput = LegalAcceptanceSubject & {
  acceptedAt?: Date | undefined;
  ipHash?: string | null | undefined;
  userAgent?: string | null | undefined;
};

export type AnonymizeDeletedAccountLegalAcceptancesInput =
  LegalAcceptanceSubject & {
    deletedAt: Date;
  };

export type PurgeExpiredLegalAcceptancesInput = {
  now: Date;
  take: number;
};

export type PurgeExpiredLegalAcceptancesResult = {
  deletedAcceptances: number;
};

export type FindAdminLegalAcceptanceProofInput = {
  legalAcceptanceId: string;
  targetProfileId: string;
  targetUserId: string;
};

export type RecordAdminLegalAcceptanceProofExportInput = {
  adminUserId: string;
  legalAcceptanceId: string;
  proofHash: string;
  targetProfileId: string;
  targetUserId: string;
};

/**
 * Lists legal acceptance proof rows available from the admin user-detail
 * surface for one active user.
 *
 * @param input Current target user/profile identifiers.
 * @returns Admin-facing proof summaries ordered from newest to oldest.
 */
export async function findAdminLegalAcceptancesBySubject(
  input: LegalAcceptanceSubject,
): Promise<AdminLegalAcceptanceProofSummary[]> {
  return prisma.legalAcceptance.findMany({
    orderBy: { acceptedAt: 'desc' },
    select: adminLegalAcceptanceProofSelect,
    where: getAdminLegalAcceptanceProofWhere(input),
  });
}

/**
 * Loads one legal acceptance proof row for an admin export while enforcing that
 * the proof belongs to the requested target user/profile.
 *
 * @param input Target user/profile identifiers and proof id.
 * @returns Matching proof summary, or null when not available for this user.
 */
export async function findAdminLegalAcceptanceProofById(
  input: FindAdminLegalAcceptanceProofInput,
): Promise<AdminLegalAcceptanceProofSummary | null> {
  return prisma.legalAcceptance.findFirst({
    select: adminLegalAcceptanceProofSelect,
    where: {
      id: input.legalAcceptanceId,
      ...getAdminLegalAcceptanceProofWhere({
        profileId: input.targetProfileId,
        userId: input.targetUserId,
      }),
    },
  });
}

/**
 * Records that an admin exported a legal acceptance proof document.
 *
 * @param input Admin, target, acceptance, and generated proof hash.
 */
export async function recordAdminLegalAcceptanceProofExport(
  input: RecordAdminLegalAcceptanceProofExportInput,
) {
  await prisma.adminLegalAcceptanceProofExport.create({
    data: {
      adminUserId: input.adminUserId,
      legalAcceptanceId: input.legalAcceptanceId,
      proofHash: input.proofHash,
      targetProfileId: input.targetProfileId,
      targetUserId: input.targetUserId,
    },
  });
}

/**
 * Reads the current global legal acceptance for one authenticated user.
 *
 * This acceptance covers the app-wide documents required for all users:
 * Terms of Use and Privacy Policy. Subscription terms are intentionally not
 * part of this proof because free users should not accept paid-plan terms.
 *
 * @param input Current user/profile identifiers.
 * @returns Current global legal acceptance evidence, or `null` when missing.
 */
export async function findCurrentAppLegalAcceptance(
  input: LegalAcceptanceSubject,
): Promise<LegalAcceptanceSummary | null> {
  return prisma.legalAcceptance.findFirst({
    orderBy: { acceptedAt: 'desc' },
    select: legalAcceptanceSelect,
    where: getCurrentAppLegalAcceptanceWhere(input.userId),
  });
}

/**
 * Reads whether the authenticated user has accepted the current app-wide legal
 * documents and whether they had accepted any previous app-wide version.
 *
 * @param input Current user/profile identifiers.
 * @returns Current acceptance plus prior APP_GATE history signal.
 */
export async function findAppLegalAcceptanceStatus(
  input: LegalAcceptanceSubject,
): Promise<AppLegalAcceptanceStatus> {
  const [currentAcceptance, priorAcceptance] = await Promise.all([
    findCurrentAppLegalAcceptance(input),
    prisma.legalAcceptance.findFirst({
      orderBy: { acceptedAt: 'desc' },
      select: { acceptedAt: true },
      where: getAnyAppLegalAcceptanceWhere(input.userId),
    }),
  ]);

  return {
    currentAcceptance,
    hasPriorAcceptance: Boolean(priorAcceptance),
  };
}

/**
 * Reads the current checkout legal acceptance for one authenticated user.
 *
 * @param input Current user/profile identifiers.
 * @returns Current legal acceptance evidence, or `null` when missing.
 */
export async function findCurrentLegalAcceptance(
  input: LegalAcceptanceSubject,
): Promise<LegalAcceptanceSummary | null> {
  return prisma.legalAcceptance.findUnique({
    where: getCurrentLegalAcceptanceUniqueWhere(input.userId),
    select: legalAcceptanceSelect,
  });
}

/**
 * Reads whether the authenticated user has accepted the current checkout legal
 * document set and whether they had accepted any previous checkout version.
 *
 * @param input Current user/profile identifiers.
 * @returns Current checkout acceptance plus prior CHECKOUT history signal.
 */
export async function findCheckoutLegalAcceptanceStatus(
  input: LegalAcceptanceSubject,
): Promise<CheckoutLegalAcceptanceStatus> {
  const [currentAcceptance, priorAcceptance] = await Promise.all([
    findCurrentLegalAcceptance(input),
    prisma.legalAcceptance.findFirst({
      orderBy: { acceptedAt: 'desc' },
      select: { acceptedAt: true },
      where: getAnyCheckoutLegalAcceptanceWhere(input.userId),
    }),
  ]);

  return {
    currentAcceptance,
    hasPriorAcceptance: Boolean(priorAcceptance),
  };
}

/**
 * Records the current checkout legal acceptance for one authenticated user.
 *
 * The table is append-only for acceptance events. When another request already
 * inserted the same current version/hash evidence, the existing row is returned
 * instead of creating a duplicate.
 *
 * @param input Current user/profile identifiers and optional request evidence.
 * @returns Persisted current legal acceptance evidence.
 */
export async function recordCurrentLegalAcceptance(
  input: RecordLegalAcceptanceInput,
): Promise<LegalAcceptanceSummary> {
  return recordCurrentCheckoutLegalAcceptance(input);
}

/**
 * Records the current global legal acceptance for one authenticated user.
 *
 * The proof is scoped to Terms of Use and Privacy Policy only. When another
 * request already inserted the same current proof, the existing row is
 * returned instead of creating a duplicate.
 *
 * @param input Current user/profile identifiers and optional request evidence.
 * @returns Persisted current global legal acceptance evidence.
 */
export async function recordCurrentAppLegalAcceptance(
  input: RecordLegalAcceptanceInput,
): Promise<LegalAcceptanceSummary> {
  const subjectHash = getLegalAcceptanceSubjectHash(input.userId);

  try {
    return await prisma.legalAcceptance.create({
      data: {
        acceptedAt: input.acceptedAt ?? new Date(),
        ipHash: input.ipHash ?? null,
        privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
        privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
        profileId: input.profileId,
        source: LEGAL_ACCEPTANCE_SOURCE_APP_GATE,
        subjectHash,
        subscriptionTermsHash: null,
        subscriptionTermsVersion: null,
        termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
        termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
        userAgent: input.userAgent ?? null,
        userId: input.userId,
      },
      select: legalAcceptanceSelect,
    });
  } catch (error) {
    if (!isUniqueConstraintFailure(error)) {
      throw error;
    }

    const existingAcceptance = await findCurrentAppLegalAcceptance(input);

    if (!existingAcceptance) {
      throw error;
    }

    return existingAcceptance;
  }
}

/**
 * Records the current checkout legal acceptance for one authenticated user.
 *
 * The proof covers the global legal documents plus paid subscription terms.
 * When another request already inserted the same current version/hash
 * evidence, the existing row is returned instead of creating a duplicate.
 *
 * @param input Current user/profile identifiers and optional request evidence.
 * @returns Persisted current checkout legal acceptance evidence.
 */
export async function recordCurrentCheckoutLegalAcceptance(
  input: RecordLegalAcceptanceInput,
): Promise<LegalAcceptanceSummary> {
  const subjectHash = getLegalAcceptanceSubjectHash(input.userId);

  try {
    assertCurrentCheckoutLegalDocumentsComplete();

    return await prisma.legalAcceptance.create({
      data: {
        acceptedAt: input.acceptedAt ?? new Date(),
        ipHash: input.ipHash ?? null,
        privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
        privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
        profileId: input.profileId,
        source: LEGAL_ACCEPTANCE_SOURCE_CHECKOUT,
        subjectHash,
        subscriptionTermsHash: CURRENT_LEGAL_DOCUMENTS.subscriptionTermsHash,
        subscriptionTermsVersion:
          CURRENT_LEGAL_DOCUMENTS.subscriptionTermsVersion,
        termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
        termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
        userAgent: input.userAgent ?? null,
        userId: input.userId,
      },
      select: legalAcceptanceSelect,
    });
  } catch (error) {
    if (!isUniqueConstraintFailure(error)) {
      throw error;
    }

    const existingAcceptance = await findCurrentLegalAcceptance(input);

    if (!existingAcceptance) {
      throw error;
    }

    return existingAcceptance;
  }
}

/**
 * Pseudonymizes legal acceptance rows for a deleted account while preserving
 * the minimum proof material until the retention deadline.
 *
 * @param transaction Prisma transaction client used by account deletion.
 * @param input Deleted account identifiers and deletion clock.
 * @returns Number of legal acceptance rows updated for retention.
 */
export async function anonymizeLegalAcceptancesForDeletedAccountInTransaction(
  transaction: Prisma.TransactionClient,
  input: AnonymizeDeletedAccountLegalAcceptancesInput,
) {
  const result = await transaction.legalAcceptance.updateMany({
    where: {
      OR: [
        { profileId: input.profileId },
        { userId: input.userId },
        { subjectHash: getLegalAcceptanceSubjectHash(input.userId) },
      ],
    },
    data: {
      deletedAccountAt: input.deletedAt,
      ipHash: null,
      profileId: null,
      retentionUntil: getLegalAcceptanceRetentionUntil(input.deletedAt),
      userAgent: null,
      userId: null,
    },
  });

  return result.count;
}

/**
 * Builds the stable pseudonymous subject reference for legal acceptance rows.
 *
 * @param userId Persisted user identifier.
 * @returns HMAC-SHA256 digest keyed by `LEGAL_AUDIT_SECRET`.
 */
export function getLegalAcceptanceSubjectHash(userId: string) {
  return createHmac('sha256', getLegalAuditSecret())
    .update(userId)
    .digest('hex');
}

/**
 * Computes the legal acceptance retention deadline after account deletion.
 *
 * @param deletedAt Account deletion timestamp.
 * @returns Date after which the pseudonymized proof can be purged.
 */
export function getLegalAcceptanceRetentionUntil(deletedAt: Date) {
  const retentionUntil = new Date(deletedAt);
  retentionUntil.setUTCFullYear(
    retentionUntil.getUTCFullYear() + LEGAL_ACCEPTANCE_RETENTION_YEARS,
  );

  return retentionUntil;
}

/**
 * Permanently deletes expired pseudonymized legal acceptance rows in a bounded
 * batch.
 *
 * @param input Current cleanup clock and maximum rows to delete.
 * @returns Number of deleted legal acceptance rows.
 */
export async function purgeExpiredLegalAcceptances(
  input: PurgeExpiredLegalAcceptancesInput,
): Promise<PurgeExpiredLegalAcceptancesResult> {
  const take = Math.max(1, input.take);

  return prisma.$transaction(async (transaction) => {
    const expiredAcceptances = await transaction.legalAcceptance.findMany({
      orderBy: { retentionUntil: 'asc' },
      select: { id: true },
      take,
      where: {
        retentionUntil: {
          lt: input.now,
        },
      },
    });
    const acceptanceIds = expiredAcceptances.map((acceptance) => acceptance.id);

    if (acceptanceIds.length === 0) {
      return { deletedAcceptances: 0 };
    }

    const deletedAcceptances = await transaction.legalAcceptance.deleteMany({
      where: { id: { in: acceptanceIds } },
    });

    return {
      deletedAcceptances: deletedAcceptances.count,
    };
  });
}

function getCurrentLegalAcceptanceUniqueWhere(userId: string) {
  assertCurrentCheckoutLegalDocumentsComplete();

  return {
    subjectHash_source_termsVersion_subscriptionTermsVersion_privacyVersion_termsHash_subscriptionTermsHash_privacyHash:
      {
        privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
        privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
        source: LEGAL_ACCEPTANCE_SOURCE_CHECKOUT,
        subjectHash: getLegalAcceptanceSubjectHash(userId),
        subscriptionTermsHash: CURRENT_LEGAL_DOCUMENTS.subscriptionTermsHash,
        subscriptionTermsVersion:
          CURRENT_LEGAL_DOCUMENTS.subscriptionTermsVersion,
        termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
        termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
      },
  } satisfies Prisma.LegalAcceptanceWhereUniqueInput;
}

function getCurrentAppLegalAcceptanceWhere(userId: string) {
  return {
    privacyHash: CURRENT_LEGAL_DOCUMENTS.privacyHash,
    privacyVersion: CURRENT_LEGAL_DOCUMENTS.privacyVersion,
    source: LEGAL_ACCEPTANCE_SOURCE_APP_GATE,
    subjectHash: getLegalAcceptanceSubjectHash(userId),
    subscriptionTermsHash: null,
    subscriptionTermsVersion: null,
    termsHash: CURRENT_LEGAL_DOCUMENTS.termsHash,
    termsVersion: CURRENT_LEGAL_DOCUMENTS.termsVersion,
  } satisfies Prisma.LegalAcceptanceWhereInput;
}

function getAnyAppLegalAcceptanceWhere(userId: string) {
  return {
    source: LEGAL_ACCEPTANCE_SOURCE_APP_GATE,
    subjectHash: getLegalAcceptanceSubjectHash(userId),
    subscriptionTermsHash: null,
    subscriptionTermsVersion: null,
  } satisfies Prisma.LegalAcceptanceWhereInput;
}

function getAnyCheckoutLegalAcceptanceWhere(userId: string) {
  return {
    source: LEGAL_ACCEPTANCE_SOURCE_CHECKOUT,
    subjectHash: getLegalAcceptanceSubjectHash(userId),
    subscriptionTermsHash: { not: null },
    subscriptionTermsVersion: { not: null },
  } satisfies Prisma.LegalAcceptanceWhereInput;
}

function assertCurrentCheckoutLegalDocumentsComplete() {
  if (
    !CURRENT_LEGAL_DOCUMENTS.subscriptionTermsHash ||
    !CURRENT_LEGAL_DOCUMENTS.subscriptionTermsVersion
  ) {
    throw new Error(
      'Current checkout legal documents must include subscription terms.',
    );
  }
}

function getLegalAuditSecret() {
  const secret = getServerEnv().LEGAL_AUDIT_SECRET;

  if (!secret) {
    throw new Error('LEGAL_AUDIT_SECRET is not configured.');
  }

  return secret;
}

const legalAcceptanceSelect = {
  acceptedAt: true,
  privacyHash: true,
  privacyVersion: true,
  source: true,
  subscriptionTermsHash: true,
  subscriptionTermsVersion: true,
  termsHash: true,
  termsVersion: true,
} as const;

const adminLegalAcceptanceProofSelect = {
  ...legalAcceptanceSelect,
  createdAt: true,
  deletedAccountAt: true,
  id: true,
  ipHash: true,
  retentionUntil: true,
  userAgent: true,
} as const;

function getAdminLegalAcceptanceProofWhere(input: LegalAcceptanceSubject) {
  return {
    OR: [{ profileId: input.profileId }, { userId: input.userId }],
  } satisfies Prisma.LegalAcceptanceWhereInput;
}

function isUniqueConstraintFailure(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}
