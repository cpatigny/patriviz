/** @fileoverview Ordered updates for known cash refund intentions from verified Stripe events. */
import 'server-only';
import type {
  BillingWithdrawalRefund,
  Prisma,
} from '@/lib/generated/prisma/client';

export type VerifiedWithdrawalRefund = {
  id: string;
  localId: string | null;
  withdrawalId: string | null;
  chargeId: string;
  paymentIntentId: string;
  amount: number;
  currency: string;
  status: 'pending' | 'requires_action' | 'succeeded' | 'failed' | 'canceled';
};

/**
 * Updates a refund only if the persisted payment/amount/parent binding matches.
 * @param tx Transaction also recording Stripe event idempotence.
 * @param refund Validated latest Stripe refund retrieved by its event identifier.
 * @param occurredAt Signed Stripe event timestamp used for ordering.
 * @returns Whether a known refund was updated.
 */
export async function applyWithdrawalRefundEvent(
  tx: Prisma.TransactionClient,
  refund: VerifiedWithdrawalRefund,
  occurredAt: Date,
): Promise<boolean> {
  const stored = await tx.billingWithdrawalRefund.findFirst({
    where: {
      OR: [
        { stripeRefundId: refund.id },
        ...(refund.localId
          ? [{ id: refund.localId, stripeRefundId: null }]
          : []),
      ],
    },
  });
  if (!stored || !matchesRefundBinding(stored, refund, occurredAt))
    return false;
  const previousStatuses = allowedPreviousStatuses(refund.status);
  if (!previousStatuses.includes(stored.status)) return false;
  // Use the same lock order as worker finalization: parent, then refund rows.
  // A failure arriving during processing must be visible to the final status calculation.
  await tx.$queryRaw`SELECT "id" FROM "BillingWithdrawal" WHERE "id" = ${stored.withdrawalId} FOR UPDATE`;
  const updated = await tx.billingWithdrawalRefund.updateMany({
    where: {
      id: stored.id,
      status: { in: previousStatuses },
      AND: [
        { OR: [{ stripeRefundId: null }, { stripeRefundId: refund.id }] },
        { OR: [{ lastEventAt: null }, { lastEventAt: { lte: occurredAt } }] },
      ],
    },
    data: {
      stripeRefundId: refund.id,
      status: refund.status,
      lastEventAt: occurredAt,
    },
  });
  if (!updated.count) return false;
  await reconcileUnclaimedWithdrawal(tx, stored.withdrawalId);
  return true;
}

/** Checks immutable cash bindings and signed event order before mutation. */
function matchesRefundBinding(
  stored: BillingWithdrawalRefund,
  refund: VerifiedWithdrawalRefund,
  occurredAt: Date,
) {
  if (
    stored.chargeId !== refund.chargeId ||
    stored.paymentIntentId !== refund.paymentIntentId ||
    stored.amountCents !== refund.amount ||
    stored.currency !== refund.currency
  )
    return false;
  if (stored.stripeRefundId !== null && stored.stripeRefundId !== refund.id)
    return false;
  if (
    refund.withdrawalId !== null &&
    stored.withdrawalId !== refund.withdrawalId
  )
    return false;
  return !stored.lastEventAt || stored.lastEventAt <= occurredAt;
}

/** Retains terminal refund states even for equal-second or delayed events. */
function allowedPreviousStatuses(status: VerifiedWithdrawalRefund['status']) {
  if (status === 'failed' || status === 'canceled')
    return [
      'planned',
      'pending',
      'requires_action',
      'succeeded',
      'failed',
      'canceled',
    ];
  if (status === 'succeeded')
    return ['planned', 'pending', 'requires_action', 'succeeded'];
  return ['planned', 'pending', 'requires_action'];
}

/** Recomputes the parent only after holding its row lock and updating the child. */
async function reconcileUnclaimedWithdrawal(
  tx: Prisma.TransactionClient,
  withdrawalId: string,
) {
  const siblings = await tx.billingWithdrawalRefund.findMany({
    where: { withdrawalId },
    select: { status: true },
  });
  const failed = siblings.some(
    (item) => item.status === 'failed' || item.status === 'canceled',
  );
  const completed =
    siblings.length > 0 &&
    siblings.every((item) => item.status === 'succeeded');
  await tx.billingWithdrawal.updateMany({
    where: {
      id: withdrawalId,
      // A running worker recomputes its own parent state from the persisted refunds.
      claimToken: null,
      status: { not: 'MANUAL_REVIEW' },
      ...(!failed && completed
        ? { canceledAt: { not: null }, paymentPlanAt: { not: null } }
        : {}),
    },
    data: {
      status: failed
        ? 'MANUAL_REVIEW'
        : completed
          ? 'COMPLETED'
          : 'PENDING_REFUND',
      errorCode: failed ? 'REFUND_FAILED' : null,
    },
  });
}
