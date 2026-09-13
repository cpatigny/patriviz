/** @fileoverview Durable consent, declaration, operation claims and refund evidence repository. */
import 'server-only';
import { randomUUID } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/lib/generated/prisma/client';
import type { WithdrawalIdentity } from '@/lib/types/withdrawal';
import { renderWithdrawalReceiptHtml } from './withdrawal-email-template';
import {
  getWithdrawalDeadline,
  isWithdrawalEligible,
} from './withdrawal-policy';

/** Persists exact service consent using server time and authenticated ownership.
 * @param input Resolved server identity, customer and versioned legal notice.
 * @returns Durable consent evidence.
 * @throws Error for an unowned billing customer or missing active identity.
 */
export async function createServiceConsent(input: {
  profileId: string;
  userId: string;
  customerId: string;
  noticeVersion: string;
  noticeText: string;
  termsVersion: string;
  termsHash: string;
}) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: {
        id: input.userId,
        profileId: input.profileId,
        deletedAt: null,
        status: 'ACTIVE',
        profile: { deletedAt: null },
      },
    });
    const billing = await tx.billingSubscription.findFirst({
      where: { profileId: input.profileId, stripeCustomerId: input.customerId },
    });
    if (
      !user ||
      !billing ||
      [
        input.noticeVersion,
        input.noticeText,
        input.termsVersion,
        input.termsHash,
      ].some((value) => !value.trim())
    )
      throw new Error('Invalid consent identity');
    // Stripe creation evidence has one-second precision; persist the same clock precision.
    return tx.billingServiceConsent.create({
      data: {
        ...input,
        acceptedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
      },
    });
  });
}

export type WithdrawalRecord = Prisma.BillingWithdrawalGetPayload<{
  include: { refunds: true };
}>;

/** Resolves active identity and server-owned billing references.
 * @param identity Authenticated identity.
 * @returns User with billing state or null.
 */
export async function findWithdrawalIdentity(identity: WithdrawalIdentity) {
  return prisma.user.findFirst({
    where: {
      id: identity.userId,
      profileId: identity.profileId,
      status: 'ACTIVE',
      deletedAt: null,
      profile: { deletedAt: null },
    },
    include: { profile: { include: { billingSubscription: true } } },
  });
}

/** Reads only declarations owned by the authenticated profile and user.
 * @param identity Authenticated identity.
 * @param id Optional immutable receipt ID.
 * @returns Matching declaration or null.
 */
export async function findOwnedWithdrawal(
  identity: WithdrawalIdentity,
  id?: string,
) {
  return prisma.billingWithdrawal.findFirst({
    where: { ...identity, ...(id ? { id } : {}) },
    orderBy: { submittedAt: 'desc' },
    include: { refunds: true },
  });
}

/** Lists a bounded page of declarations independently of the current subscription.
 * @param identity Authenticated active owner; both profile and user must match.
 * @param after Optional owned declaration used as the pagination boundary.
 * @returns At most twenty summaries and an owned cursor, without receipt contents.
 */
export async function findOwnedWithdrawalHistory(
  identity: WithdrawalIdentity,
  after?: string,
) {
  const empty = { items: [], nextCursor: null };
  if (!(await findWithdrawalIdentity(identity))) return empty;
  const boundary = after
    ? await prisma.billingWithdrawal.findFirst({
        where: { ...identity, id: after },
        select: { id: true, submittedAt: true },
      })
    : null;
  if (after && !boundary) return empty;
  const rows = await prisma.billingWithdrawal.findMany({
    where: {
      ...identity,
      ...(boundary
        ? {
            OR: [
              { submittedAt: { lt: boundary.submittedAt } },
              { submittedAt: boundary.submittedAt, id: { lt: boundary.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
    select: { id: true, subscriptionId: true, submittedAt: true },
    take: 21,
  });
  const items = rows.slice(0, 20);
  return {
    items,
    nextCursor: rows.length > 20 ? (items[19]?.id ?? null) : null,
  };
}

/** Validates and binds exact consent evidence to one contract.
 * @param input Verified Stripe and local identity evidence.
 * @returns Matching consent; absent legacy evidence never authorizes prorata.
 */
export async function findMatchingServiceConsent(
  input: WithdrawalIdentity & {
    id: string | undefined;
    customerId: string;
    subscriptionId: string;
    concludedAt: Date;
  },
) {
  if (!input.id) return null;
  const consent = await prisma.billingServiceConsent.findFirst({
    where: {
      id: input.id,
      profileId: input.profileId,
      userId: input.userId,
      customerId: input.customerId,
      acceptedAt: { lte: input.concludedAt },
      OR: [{ subscriptionId: null }, { subscriptionId: input.subscriptionId }],
    },
  });
  if (!consent) throw new Error('Inconsistent consent evidence');
  return consent;
}

/** Serializes all billing state changes for one profile, including webhook refreshes.
 * @param tx Active database transaction.
 * @param profileId Profile being mutated.
 * @returns Resolves after obtaining the transaction-scoped lock.
 */
export async function lockWithdrawalBillingProfile(
  tx: Prisma.TransactionClient,
  profileId: string,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${profileId}, 741923))`;
}

/** Atomically accepts one declaration and removes paid access before external calls.
 * @param input Server-resolved contract and contact details.
 * @returns Immutable existing or newly accepted declaration.
 * @throws Error when ownership/window changed before persistence.
 */
export async function acceptWithdrawal(
  input: WithdrawalIdentity & {
    customerId: string;
    subscriptionId: string;
    concludedAt: Date;
    name: string;
    email: string;
    consentId: string | null;
  },
) {
  return prisma.$transaction(async (tx) => {
    await lockWithdrawalBillingProfile(tx, input.profileId);
    const existing = await tx.billingWithdrawal.findUnique({
      where: { subscriptionId: input.subscriptionId },
      include: { refunds: true },
    });
    if (existing) {
      if (
        existing.profileId !== input.profileId ||
        existing.userId !== input.userId
      )
        throw new Error('Ownership mismatch');
      return existing;
    }
    const user = await tx.user.findFirst({
      where: {
        id: input.userId,
        profileId: input.profileId,
        email: input.email,
        status: 'ACTIVE',
        deletedAt: null,
        profile: { deletedAt: null },
      },
    });
    const billing = await tx.billingSubscription.findFirst({
      where: {
        profileId: input.profileId,
        stripeCustomerId: input.customerId,
        stripeSubscriptionId: input.subscriptionId,
      },
    });
    const submittedAt = new Date();
    if (
      !user ||
      !billing ||
      !isWithdrawalEligible(input.concludedAt, submittedAt)
    )
      throw new Error('Withdrawal no longer eligible');
    if (input.consentId) {
      const bound = await tx.billingServiceConsent.updateMany({
        where: {
          id: input.consentId,
          profileId: input.profileId,
          userId: input.userId,
          customerId: input.customerId,
          acceptedAt: { lte: input.concludedAt },
          OR: [
            { subscriptionId: null },
            { subscriptionId: input.subscriptionId },
          ],
        },
        data: { subscriptionId: input.subscriptionId },
      });
      if (bound.count !== 1) throw new Error('Consent already bound');
    }
    const deadlineAt = getWithdrawalDeadline(input.concludedAt);
    const id = randomUUID();
    const receiptDate = (date: Date) =>
      `${new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'long' }).format(date)} (Europe/Paris ; ${date.toISOString()} UTC)`;
    const receiptText = [
      'Patriviz — Accusé de réception de rétractation',
      `Référence : ${id}`,
      `Contrat : ${input.subscriptionId}`,
      `Nom : ${input.name}`,
      `Adresse électronique : ${input.email}`,
      `Contrat conclu le : ${receiptDate(input.concludedAt)}`,
      `Date limite : ${receiptDate(deadlineAt)}`,
      `Déclaration reçue le : ${receiptDate(submittedAt)}`,
      'Je vous notifie ma rétractation du contrat d’abonnement Patriviz identifié ci-dessus.',
      'Votre déclaration est enregistrée. L’accès payant est retiré ; vos données sont conservées.',
      'Le traitement du remboursement éventuel est suivi séparément. Cet accusé ne constitue pas une confirmation de paiement.',
    ].join('\n');
    const adminRefund = await tx.adminBillingOperation.findFirst({
      where: {
        targetProfileId: input.profileId,
        refundPolicy: 'PRORATED_REFUND',
        status: { in: ['PENDING', 'STRIPE_CANCELED', 'REFUNDED', 'FAILED'] },
      },
      select: { id: true },
    });
    const record = await tx.billingWithdrawal.create({
      data: {
        ...input,
        id,
        deadlineAt,
        submittedAt,
        receiptText,
        receiptHtml: renderWithdrawalReceiptHtml({
          id,
          contractReference: input.subscriptionId,
          name: input.name,
          email: input.email,
          concludedAt: input.concludedAt,
          deadlineAt,
          submittedAt,
        }),
        ...(adminRefund
          ? { status: 'MANUAL_REVIEW', errorCode: 'ADMIN_REFUND_IN_PROGRESS' }
          : {}),
      },
      include: { refunds: true },
    });
    await tx.billingSubscription.update({
      where: { profileId: input.profileId },
      data: {
        plan: 'FREE',
        subscriptionStatus: 'CANCELED',
        cancelAtPeriodEnd: false,
        currentPeriodEnd: submittedAt,
      },
    });
    return record;
  });
}

/** Claims a persisted declaration without reopening its eligibility window.
 * @param id Immutable accepted request ID.
 * @returns Fenced operation claim or null when another worker owns it.
 */
export async function claimWithdrawal(id: string) {
  const now = new Date();
  const token = randomUUID();
  const result = await prisma.billingWithdrawal.updateMany({
    where: {
      id,
      AND: [recoverableWithdrawal],
      OR: [{ claimUntil: null }, { claimUntil: { lt: now } }],
    },
    data: {
      claimToken: token,
      claimUntil: new Date(now.getTime() + 300000),
      status: 'PROCESSING',
    },
  });
  return result.count
    ? prisma.billingWithdrawal.findFirst({
        where: { id, claimToken: token },
        include: { refunds: true },
      })
    : null;
}

/** Stores a complete verified payment plan before monetary effects.
 * @param record Fenced request claim.
 * @param payments Verified refund intentions.
 * @returns Updated request.
 */
export async function saveWithdrawalPaymentPlan(
  record: WithdrawalRecord,
  payments: {
    invoiceId: string;
    paymentIntentId: string;
    chargeId: string;
    amountCents: number;
    priorRefundAmountCents: number;
    currency: string;
  }[],
) {
  return prisma.$transaction(async (tx) => {
    const guard = await tx.billingWithdrawal.updateMany({
      where: {
        id: record.id,
        claimToken: record.claimToken,
        paymentPlanAt: null,
      },
      data: { paymentPlanAt: new Date() },
    });
    if (!guard.count) throw new Error('Lost withdrawal claim');
    for (const payment of payments)
      await tx.billingWithdrawalRefund.create({
        data: {
          ...payment,
          id: randomUUID(),
          withdrawalId: record.id,
          idempotencyKey: `withdrawal/${record.id}/${payment.chargeId}`,
        },
      });
    return tx.billingWithdrawal.findUniqueOrThrow({
      where: { id: record.id },
      include: { refunds: true },
    });
  });
}

/** Updates processing state only for the current claim owner.
 * @param record Fenced operation.
 * @param data Mutable processing fields; declaration remains immutable.
 * @returns Number of matching operations.
 */
export async function updateWithdrawalOperation(
  record: WithdrawalRecord,
  data: {
    status?: WithdrawalRecord['status'];
    canceledAt?: Date;
    errorCode?: string | null;
    claimToken?: null;
    claimUntil?: null;
  },
) {
  const result = await prisma.billingWithdrawal.updateMany({
    where: { id: record.id, claimToken: record.claimToken },
    data,
  });
  if (!result.count) throw new Error('Lost withdrawal claim');
  return result.count;
}

/** Finalizes child refund state and releases its claim under the same row lock as refund webhooks.
 * @param record Fenced operation whose remote work finished.
 * @returns Current derived declaration status.
 * @throws Error when the operation claim has changed.
 */
export async function finalizeWithdrawalOperation(record: WithdrawalRecord) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "BillingWithdrawal" WHERE "id" = ${record.id} FOR UPDATE`;
    const current = await tx.billingWithdrawal.findUniqueOrThrow({
      where: { id: record.id },
      include: { refunds: true },
    });
    if (current.claimToken !== record.claimToken)
      throw new Error('Lost withdrawal claim');
    const failed = current.refunds.some((refund) =>
      ['failed', 'canceled'].includes(refund.status),
    );
    const completed =
      !!current.canceledAt &&
      !!current.paymentPlanAt &&
      current.refunds.every((refund) => refund.status === 'succeeded');
    return tx.billingWithdrawal.update({
      where: { id: record.id },
      data: {
        status: failed
          ? 'MANUAL_REVIEW'
          : completed
            ? 'COMPLETED'
            : 'PENDING_REFUND',
        errorCode: failed ? 'REFUND_FAILED' : null,
        claimToken: null,
        claimUntil: null,
      },
    });
  });
}

/** Saves a Stripe refund result on its already persisted payment operation.
 * @param id Local payment intention.
 * @param data Verified remote refund state.
 * @returns Persisted intention.
 */
export async function updateWithdrawalRefund(
  id: string,
  data: { stripeRefundId?: string; status?: string; attemptedAt?: Date },
) {
  if (data.attemptedAt) {
    await prisma.billingWithdrawalRefund.updateMany({
      where: { id, attemptedAt: null },
      data: { attemptedAt: data.attemptedAt },
    });
    return prisma.billingWithdrawalRefund.findUniqueOrThrow({ where: { id } });
  }
  await prisma.billingWithdrawalRefund.updateMany({
    where: { id, status: { notIn: ['succeeded', 'failed', 'canceled'] } },
    data,
  });
  return prisma.billingWithdrawalRefund.findUniqueOrThrow({ where: { id } });
}

/** Lists only accepted operations eligible for processing recovery.
 * @param limit Bounded batch size.
 * @returns Stable request identifiers.
 */
export async function listPendingWithdrawals(limit = 20) {
  return prisma.billingWithdrawal.findMany({
    where: {
      AND: [recoverableWithdrawal],
      OR: [{ claimUntil: null }, { claimUntil: { lt: new Date() } }],
    },
    orderBy: { updatedAt: 'asc' },
    take: Math.min(limit, 100),
    select: { id: true },
  });
}

const recoverableWithdrawal: Prisma.BillingWithdrawalWhereInput = {
  OR: [
    { status: { in: ['ACCEPTED', 'PROCESSING', 'PENDING_REFUND'] } },
    {
      status: 'MANUAL_REVIEW',
      canceledAt: null,
      errorCode: 'ADMIN_REFUND_IN_PROGRESS',
    },
  ],
};

/** Reads an internal accepted operation for trusted recovery workers.
 * @param id Persisted request ID.
 * @returns Declaration with payment states.
 */
export async function findWithdrawalById(id: string) {
  return prisma.billingWithdrawal.findUnique({
    where: { id },
    include: { refunds: true },
  });
}

/** Claims pending receipt delivery while preserving its immutable body.
 * @param id Persisted receipt ID.
 * @returns Claimed record including emailClaimToken or null.
 */
export async function claimWithdrawalReceiptEmail(
  identity: WithdrawalIdentity,
  id: string,
) {
  const now = new Date();
  const token = randomUUID();
  const updated = await prisma.billingWithdrawal.updateMany({
    where: {
      id,
      ...identity,
      emailStatus: { not: 'sent' },
      OR: [{ emailClaimUntil: null }, { emailClaimUntil: { lt: now } }],
    },
    data: {
      emailClaimToken: token,
      emailClaimUntil: new Date(now.getTime() + 300000),
      emailLastAttemptAt: now,
    },
  });
  return updated.count
    ? prisma.billingWithdrawal.findFirst({
        where: { id, emailClaimToken: token },
      })
    : null;
}

/** Finalizes delivery only for the worker holding the delivery claim.
 * @param id Receipt ID.
 * @param claimToken Claim fencing token.
 * @param result Transport outcome.
 * @returns Whether the claim was current.
 */
export async function completeWithdrawalReceiptEmail(
  id: string,
  claimToken: string,
  result:
    | { status: 'sent'; providerMessageId: string }
    | { status: 'failed' | 'not_configured' },
) {
  const updated = await prisma.billingWithdrawal.updateMany({
    where: { id, emailClaimToken: claimToken, emailStatus: { not: 'sent' } },
    data: {
      emailStatus: result.status,
      emailMessageId:
        result.status === 'sent' ? result.providerMessageId : null,
      emailSentAt: result.status === 'sent' ? new Date() : null,
      emailClaimToken: null,
      emailClaimUntil: null,
    },
  });
  return updated.count > 0;
}

/** Lists undelivered receipts for bounded scheduled retries.
 * @param limit Maximum batch size.
 * @returns Immutable receipt IDs.
 */
export async function listPendingWithdrawalReceiptEmails(limit = 20) {
  return prisma.billingWithdrawal.findMany({
    where: {
      emailStatus: { not: 'sent' },
      OR: [{ emailClaimUntil: null }, { emailClaimUntil: { lt: new Date() } }],
    },
    orderBy: { emailLastAttemptAt: { sort: 'asc', nulls: 'first' } },
    take: Math.min(limit, 100),
    select: { id: true, profileId: true, userId: true },
  });
}
