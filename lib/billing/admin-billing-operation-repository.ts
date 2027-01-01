/**
 * @fileoverview Durable audit repository for admin-triggered billing actions.
 */

import 'server-only';

import { randomUUID } from 'node:crypto';

import type {
  AdminBillingOperationAction,
  AdminBillingOperationReason,
  AdminBillingOperationRefundPolicy,
  AdminBillingOperationStatus,
  Prisma,
} from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { lockWithdrawalBillingProfile } from './withdrawal-repository';

export type AdminBillingOperationSummary = {
  action: AdminBillingOperationAction;
  adminUserId: string | null;
  completedAt: Date | null;
  createdAt: Date;
  errorCode: string | null;
  errorMessage: string | null;
  failedAt: Date | null;
  id: string;
  idempotencyKey: string;
  internalNote: string | null;
  reason: AdminBillingOperationReason | null;
  refundAmountCents: number | null;
  refundCurrency: string | null;
  refundPolicy: AdminBillingOperationRefundPolicy;
  status: AdminBillingOperationStatus;
  stripeCustomerId: string | null;
  stripePaymentIntentId: string | null;
  stripeRefundId: string | null;
  stripeSubscriptionId: string | null;
  targetProfileId: string | null;
  targetUserId: string | null;
  updatedAt: Date;
};

export type CreateAdminBillingOperationInput = {
  action: AdminBillingOperationAction;
  adminUserId?: string | null;
  internalNote?: string | null;
  reason?: AdminBillingOperationReason | null;
  refundPolicy?: AdminBillingOperationRefundPolicy;
  targetProfileId?: string | null;
  targetUserId?: string | null;
};

export type UpdateAdminBillingOperationInput = {
  errorCode?: string | null;
  errorMessage?: string | null;
  refundAmountCents?: number | null;
  refundCurrency?: string | null;
  status: AdminBillingOperationStatus;
  stripeCustomerId?: string | null;
  stripePaymentIntentId?: string | null;
  stripeRefundId?: string | null;
  stripeSubscriptionId?: string | null;
};

/**
 * Preserve moderation decisions in private mode, in the mutation transaction.
 * @param tx Transaction owning the account change.
 * @param input Local audit metadata only.
 * @returns Identifier of the completed decision.
 */
export function recordPrivateAdminDecision(
  tx: Prisma.TransactionClient,
  input: CreateAdminBillingOperationInput,
) {
  const id = randomUUID();
  return tx.adminBillingOperation.create({
    data: {
      ...input,
      id,
      idempotencyKey: getAdminBillingOperationIdempotencyKey(id),
      internalNote: normalizeOptionalText(input.internalNote),
      refundPolicy: 'NOT_APPLICABLE',
      status: 'COMPLETED',
      completedAt: new Date(),
    },
    select: { id: true },
  });
}

/**
 * Creates the durable operation row before any Stripe side effect is attempted.
 *
 * @param input Admin action metadata and target identity.
 * @returns Persisted operation with its stable Stripe idempotency key.
 */
export async function createAdminBillingOperation(
  input: CreateAdminBillingOperationInput,
): Promise<AdminBillingOperationSummary> {
  const id = randomUUID();
  const data = {
    action: input.action,
    adminUserId: input.adminUserId ?? null,
    id,
    idempotencyKey: getAdminBillingOperationIdempotencyKey(id),
    internalNote: normalizeOptionalText(input.internalNote),
    reason: input.reason ?? null,
    refundPolicy: input.refundPolicy ?? 'NOT_APPLICABLE',
    targetProfileId: input.targetProfileId ?? null,
    targetUserId: input.targetUserId ?? null,
  } satisfies Prisma.AdminBillingOperationCreateInput;
  if (input.refundPolicy !== 'PRORATED_REFUND' || !input.targetProfileId) {
    return prisma.adminBillingOperation.create({
      data,
      select: adminBillingOperationSelect,
    });
  }
  const profileId = input.targetProfileId;
  return prisma.$transaction(async (tx) => {
    // Acceptance and admin operations elect one refund workflow under the same lock.
    await lockWithdrawalBillingProfile(tx, profileId);
    const billing = await tx.billingSubscription.findUnique({
      where: { profileId },
      select: { stripeSubscriptionId: true },
    });
    const withdrawal = billing?.stripeSubscriptionId
      ? await tx.billingWithdrawal.findUnique({
          where: { subscriptionId: billing.stripeSubscriptionId },
          select: { id: true },
        })
      : null;
    return tx.adminBillingOperation.create({
      data: {
        ...data,
        refundPolicy: withdrawal ? 'NO_REFUND' : data.refundPolicy,
      },
      select: adminBillingOperationSelect,
    });
  });
}

/**
 * Updates an operation after a Stripe or local persistence step completes.
 *
 * @param operationId Persisted operation identifier.
 * @param input New status and optional Stripe/refund metadata.
 * @returns Updated operation summary.
 */
export async function updateAdminBillingOperation(
  operationId: string,
  input: UpdateAdminBillingOperationInput,
): Promise<AdminBillingOperationSummary> {
  const now = new Date();

  return prisma.adminBillingOperation.update({
    data: {
      ...getOptionalAdminBillingOperationUpdateData(input),
      status: input.status,
      ...(input.status === 'FAILED' ? { failedAt: now } : {}),
      ...(input.status === 'COMPLETED' ? { completedAt: now } : {}),
    },
    select: adminBillingOperationSelect,
    where: { id: operationId },
  });
}

/**
 * Reads the newest admin billing operations attached to one user.
 *
 * @param targetUserId Target user identifier.
 * @param take Maximum number of operations to return.
 * @returns Operations ordered newest first.
 */
export async function findAdminBillingOperationsByTargetUserId(
  targetUserId: string,
  take = 20,
): Promise<AdminBillingOperationSummary[]> {
  return prisma.adminBillingOperation.findMany({
    orderBy: { createdAt: 'desc' },
    select: adminBillingOperationSelect,
    take,
    where: { targetUserId },
  });
}

/**
 * Reads the newest ban operation for a user so the auth error page can display
 * a safe, generic reason.
 *
 * @param targetUserId Target user identifier.
 * @returns Latest ban operation or `null`.
 */
export async function findLatestBanAdminBillingOperationByTargetUserId(
  targetUserId: string,
): Promise<AdminBillingOperationSummary | null> {
  return prisma.adminBillingOperation.findFirst({
    orderBy: { createdAt: 'desc' },
    select: adminBillingOperationSelect,
    where: {
      action: 'BAN',
      targetUserId,
    },
  });
}

/**
 * Checks whether a target user has a non-finalized admin deletion operation.
 *
 * @param targetUserId Target user identifier.
 * @returns True when an admin deletion operation is still pending.
 */
export async function hasPendingAdminDeleteBillingOperation(
  targetUserId: string,
) {
  const operation = await prisma.adminBillingOperation.findFirst({
    select: { id: true },
    where: {
      action: 'ADMIN_DELETE',
      status: {
        in: ['PENDING', 'STRIPE_CANCELED', 'REFUNDED'],
      },
      targetUserId,
    },
  });

  return Boolean(operation);
}

/**
 * Builds the idempotency key used for Stripe calls belonging to one operation.
 *
 * @param operationId Durable operation identifier.
 * @returns Stable idempotency key prefix.
 */
export function getAdminBillingOperationIdempotencyKey(operationId: string) {
  return `admin-billing-operation:${operationId}`;
}

const adminBillingOperationSelect = {
  action: true,
  adminUserId: true,
  completedAt: true,
  createdAt: true,
  errorCode: true,
  errorMessage: true,
  failedAt: true,
  id: true,
  idempotencyKey: true,
  internalNote: true,
  reason: true,
  refundAmountCents: true,
  refundCurrency: true,
  refundPolicy: true,
  status: true,
  stripeCustomerId: true,
  stripePaymentIntentId: true,
  stripeRefundId: true,
  stripeSubscriptionId: true,
  targetProfileId: true,
  targetUserId: true,
  updatedAt: true,
} satisfies Prisma.AdminBillingOperationSelect;

function getOptionalAdminBillingOperationUpdateData(
  input: UpdateAdminBillingOperationInput,
) {
  return {
    ...(input.errorCode !== undefined ? { errorCode: input.errorCode } : {}),
    ...(input.errorMessage !== undefined
      ? { errorMessage: input.errorMessage }
      : {}),
    ...(input.refundAmountCents !== undefined
      ? { refundAmountCents: input.refundAmountCents }
      : {}),
    ...(input.refundCurrency !== undefined
      ? { refundCurrency: input.refundCurrency }
      : {}),
    ...(input.stripeCustomerId !== undefined
      ? { stripeCustomerId: input.stripeCustomerId }
      : {}),
    ...(input.stripePaymentIntentId !== undefined
      ? { stripePaymentIntentId: input.stripePaymentIntentId }
      : {}),
    ...(input.stripeRefundId !== undefined
      ? { stripeRefundId: input.stripeRefundId }
      : {}),
    ...(input.stripeSubscriptionId !== undefined
      ? { stripeSubscriptionId: input.stripeSubscriptionId }
      : {}),
  } satisfies Prisma.AdminBillingOperationUpdateInput;
}

function normalizeOptionalText(value: string | null | undefined) {
  const trimmed = value?.trim();

  return trimmed ? trimmed : null;
}
