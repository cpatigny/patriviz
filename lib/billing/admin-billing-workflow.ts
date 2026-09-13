/**
 * @fileoverview Durable Stripe workflows for admin billing actions.
 */

import 'server-only';

import type Stripe from 'stripe';

import {
  BillingPlan,
  BillingSubscriptionStatus,
} from '@/lib/generated/prisma/client';
import type {
  AdminBillingOperationReason,
  AdminBillingOperationRefundPolicy,
} from '@/lib/constants/admin-billing';

import {
  createAdminBillingOperation,
  updateAdminBillingOperation,
  type AdminBillingOperationSummary,
} from './admin-billing-operation-repository';
import {
  findBillingSubscriptionByProfileId,
  upsertBillingSubscription,
} from './billing-repository';
import { getStripeClient } from './stripe';

export const ADMIN_BILLING_WORKFLOW_ERRORS = {
  localSyncFailed: 'LOCAL_SYNC_FAILED',
  refundFailed: 'REFUND_FAILED',
  stripeCancelFailed: 'STRIPE_CANCEL_FAILED',
  stripeLookupFailed: 'STRIPE_LOOKUP_FAILED',
} as const;

export type AdminBillingWorkflowAction = 'ADMIN_DELETE' | 'BAN';

export type CancelAdminBillingSubscriptionInput = {
  action: AdminBillingWorkflowAction;
  adminUserId: string;
  internalNote?: string | null;
  reason: AdminBillingOperationReason | null;
  refundPolicy: AdminBillingOperationRefundPolicy;
  targetProfileId: string;
  targetUserId: string;
};

export type CancelAdminBillingSubscriptionResult =
  | {
      canceled: boolean;
      ok: true;
      operation: AdminBillingOperationSummary;
      refundAmountCents: number;
      refunded: boolean;
    }
  | {
      code:
        | typeof ADMIN_BILLING_WORKFLOW_ERRORS.localSyncFailed
        | typeof ADMIN_BILLING_WORKFLOW_ERRORS.refundFailed
        | typeof ADMIN_BILLING_WORKFLOW_ERRORS.stripeCancelFailed
        | typeof ADMIN_BILLING_WORKFLOW_ERRORS.stripeLookupFailed;
      ok: false;
      operation: AdminBillingOperationSummary;
    };

type RefundComputationInput = {
  amountPaidCents: number;
  currentPeriodEnd: Date | null;
  currentPeriodStart: Date | null;
  now: Date;
};

/**
 * Cancels a target user's paid subscription for an admin action and refunds
 * unused time when requested by policy.
 *
 * @param input Admin action, target identity, and refund policy.
 * @returns Durable operation result for the admin mutation.
 */
export async function cancelAdminBillingSubscriptionForProfile(
  input: CancelAdminBillingSubscriptionInput,
): Promise<CancelAdminBillingSubscriptionResult> {
  let operation = await createAdminBillingOperation({
    action: input.action,
    adminUserId: input.adminUserId,
    internalNote: input.internalNote ?? null,
    reason: input.reason,
    refundPolicy: input.refundPolicy,
    targetProfileId: input.targetProfileId,
    targetUserId: input.targetUserId,
  });
  // An accepted withdrawal owns its cash refund even if an admin must ban/delete.
  const refundPolicy =
    input.refundPolicy === 'PRORATED_REFUND'
      ? operation.refundPolicy
      : input.refundPolicy;
  const subscription = await findBillingSubscriptionByProfileId(
    input.targetProfileId,
  );

  if (!requiresStripeSubscriptionCancellation(subscription)) {
    operation = await updateAdminBillingOperation(operation.id, {
      status: 'COMPLETED',
    });

    return {
      canceled: false,
      ok: true,
      operation,
      refundAmountCents: 0,
      refunded: false,
    };
  }

  const stripeSubscriptionId = subscription.stripeSubscriptionId;
  const stripe = getStripeClient();
  const stripeSubscription = await retrieveStripeSubscription({
    operation,
    stripe,
    stripeSubscriptionId,
  });

  if (!stripeSubscription.ok) {
    return stripeSubscription;
  }

  const canceledSubscription = await cancelStripeSubscription({
    operation,
    stripe,
    stripeSubscriptionId,
  });

  if (!canceledSubscription.ok) {
    return canceledSubscription;
  }

  operation = canceledSubscription.operation;
  const refundResult = await refundStripeSubscriptionProrata({
    operation,
    refundPolicy,
    stripe,
    stripeSubscription: stripeSubscription.subscription,
  });

  if (!refundResult.ok) {
    return refundResult;
  }

  operation = refundResult.operation;

  try {
    await upsertBillingSubscription({
      cancelAtPeriodEnd: false,
      currentPeriodEnd: getSubscriptionCurrentPeriodEnd(canceledSubscription),
      lastStripeSyncAt: new Date(),
      plan: BillingPlan.FREE,
      priceId: subscription.priceId,
      profileId: input.targetProfileId,
      stripeCustomerId: subscription.stripeCustomerId,
      stripeSubscriptionId,
      subscriptionStatus: BillingSubscriptionStatus.CANCELED,
    });
  } catch (error) {
    operation = await markAdminBillingOperationFailed(operation, {
      code: ADMIN_BILLING_WORKFLOW_ERRORS.localSyncFailed,
      error,
    });

    return {
      code: ADMIN_BILLING_WORKFLOW_ERRORS.localSyncFailed,
      ok: false,
      operation,
    };
  }

  operation = await updateAdminBillingOperation(operation.id, {
    status: 'COMPLETED',
  });

  return {
    canceled: true,
    ok: true,
    operation,
    refundAmountCents: refundResult.refundAmountCents,
    refunded: refundResult.refunded,
  };
}

function requiresStripeSubscriptionCancellation(
  subscription: Awaited<ReturnType<typeof findBillingSubscriptionByProfileId>>,
): subscription is NonNullable<
  Awaited<ReturnType<typeof findBillingSubscriptionByProfileId>>
> & { stripeSubscriptionId: string } {
  if (!subscription?.stripeSubscriptionId || subscription.plan === 'FREE') {
    return false;
  }

  const completedStatuses: BillingSubscriptionStatus[] = [
    BillingSubscriptionStatus.CANCELED,
    BillingSubscriptionStatus.INCOMPLETE_EXPIRED,
    BillingSubscriptionStatus.NONE,
  ];

  return !completedStatuses.includes(subscription.subscriptionStatus);
}

/**
 * Computes the unused subscription amount from Stripe period and invoice data.
 *
 * @param input Amount paid, period boundaries, and calculation instant.
 * @returns Amount to refund in cents, rounded down.
 */
export function computeProratedRefundAmountCents(
  input: RefundComputationInput,
) {
  if (
    input.amountPaidCents <= 0 ||
    !input.currentPeriodStart ||
    !input.currentPeriodEnd
  ) {
    return 0;
  }

  const periodMs =
    input.currentPeriodEnd.getTime() - input.currentPeriodStart.getTime();
  const remainingMs = input.currentPeriodEnd.getTime() - input.now.getTime();

  if (periodMs <= 0 || remainingMs <= 0) {
    return 0;
  }

  return Math.floor(
    input.amountPaidCents * Math.min(remainingMs / periodMs, 1),
  );
}

async function retrieveStripeSubscription({
  operation,
  stripe,
  stripeSubscriptionId,
}: {
  operation: AdminBillingOperationSummary;
  stripe: ReturnType<typeof getStripeClient>;
  stripeSubscriptionId: string;
}): Promise<
  | { ok: true; subscription: Stripe.Subscription }
  | {
      code: typeof ADMIN_BILLING_WORKFLOW_ERRORS.stripeLookupFailed;
      ok: false;
      operation: AdminBillingOperationSummary;
    }
> {
  try {
    const subscription = await stripe.subscriptions.retrieve(
      stripeSubscriptionId,
      {
        expand: ['latest_invoice.payment_intent'],
      },
    );

    return { ok: true, subscription };
  } catch (error) {
    return {
      code: ADMIN_BILLING_WORKFLOW_ERRORS.stripeLookupFailed,
      ok: false,
      operation: await markAdminBillingOperationFailed(operation, {
        code: ADMIN_BILLING_WORKFLOW_ERRORS.stripeLookupFailed,
        error,
      }),
    };
  }
}

async function cancelStripeSubscription({
  operation,
  stripe,
  stripeSubscriptionId,
}: {
  operation: AdminBillingOperationSummary;
  stripe: ReturnType<typeof getStripeClient>;
  stripeSubscriptionId: string;
}) {
  try {
    const subscription = await stripe.subscriptions.cancel(
      stripeSubscriptionId,
      {},
      { idempotencyKey: `${operation.idempotencyKey}:cancel` },
    );
    const updatedOperation = await updateAdminBillingOperation(operation.id, {
      status: 'STRIPE_CANCELED',
      stripeCustomerId: getStripeId(subscription.customer),
      stripeSubscriptionId: subscription.id,
    });

    return {
      ...subscription,
      ok: true as const,
      operation: updatedOperation,
    };
  } catch (error) {
    return {
      code: ADMIN_BILLING_WORKFLOW_ERRORS.stripeCancelFailed,
      ok: false as const,
      operation: await markAdminBillingOperationFailed(operation, {
        code: ADMIN_BILLING_WORKFLOW_ERRORS.stripeCancelFailed,
        error,
      }),
    };
  }
}

async function refundStripeSubscriptionProrata({
  operation,
  refundPolicy,
  stripe,
  stripeSubscription,
}: {
  operation: AdminBillingOperationSummary;
  refundPolicy: AdminBillingOperationRefundPolicy;
  stripe: ReturnType<typeof getStripeClient>;
  stripeSubscription: Stripe.Subscription;
}): Promise<
  | {
      ok: true;
      operation: AdminBillingOperationSummary;
      refundAmountCents: number;
      refunded: boolean;
    }
  | {
      code: typeof ADMIN_BILLING_WORKFLOW_ERRORS.refundFailed;
      ok: false;
      operation: AdminBillingOperationSummary;
    }
> {
  if (refundPolicy !== 'PRORATED_REFUND') {
    return {
      ok: true,
      operation,
      refundAmountCents: 0,
      refunded: false,
    };
  }

  const invoice = getExpandedLatestInvoice(stripeSubscription);
  const paymentTarget = await findInvoiceRefundPaymentTarget({
    invoice,
    stripe,
  });
  const refundAmountCents = computeProratedRefundAmountCents({
    amountPaidCents:
      paymentTarget?.amountPaidCents ?? invoice?.amount_paid ?? 0,
    currentPeriodEnd: getSubscriptionCurrentPeriodEnd(stripeSubscription),
    currentPeriodStart: getSubscriptionCurrentPeriodStart(stripeSubscription),
    now: new Date(),
  });

  if (refundAmountCents <= 0) {
    return {
      ok: true,
      operation,
      refundAmountCents: 0,
      refunded: false,
    };
  }

  if (!paymentTarget) {
    return {
      code: ADMIN_BILLING_WORKFLOW_ERRORS.refundFailed,
      ok: false,
      operation: await markAdminBillingOperationFailed(operation, {
        code: ADMIN_BILLING_WORKFLOW_ERRORS.refundFailed,
        error: new Error('No refundable Stripe payment found for invoice.'),
      }),
    };
  }

  try {
    const refund = await stripe.refunds.create(
      {
        amount: refundAmountCents,
        metadata: {
          adminBillingOperationId: operation.id,
        },
        ...getStripeRefundPaymentTargetParams(paymentTarget),
      },
      { idempotencyKey: `${operation.idempotencyKey}:refund` },
    );
    const updatedOperation = await updateAdminBillingOperation(operation.id, {
      refundAmountCents,
      refundCurrency: refund.currency ?? paymentTarget.currency,
      status: 'REFUNDED',
      stripePaymentIntentId: paymentTarget.paymentIntentId,
      stripeRefundId: refund.id,
    });

    return {
      ok: true,
      operation: updatedOperation,
      refundAmountCents,
      refunded: true,
    };
  } catch (error) {
    return {
      code: ADMIN_BILLING_WORKFLOW_ERRORS.refundFailed,
      ok: false,
      operation: await markAdminBillingOperationFailed(operation, {
        code: ADMIN_BILLING_WORKFLOW_ERRORS.refundFailed,
        error,
      }),
    };
  }
}

async function findInvoiceRefundPaymentTarget({
  invoice,
  stripe,
}: {
  invoice: Stripe.Invoice | null;
  stripe: ReturnType<typeof getStripeClient>;
}) {
  if (!invoice?.id) {
    return null;
  }

  const legacyPaymentIntentId = getInvoicePaymentIntentId(invoice);

  if (legacyPaymentIntentId) {
    return {
      amountPaidCents: invoice.amount_paid,
      chargeId: null,
      currency: invoice.currency,
      paymentIntentId: legacyPaymentIntentId,
    };
  }

  const invoicePayments = await stripe.invoicePayments.list({
    invoice: invoice.id,
    limit: 10,
    status: 'paid',
  });
  const payment = invoicePayments.data.find((invoicePayment) => {
    const paymentIntentId = getStripeId(
      invoicePayment.payment.payment_intent ?? null,
    );
    const chargeId = getStripeId(invoicePayment.payment.charge ?? null);

    return (
      (paymentIntentId || chargeId) && (invoicePayment.amount_paid ?? 0) > 0
    );
  });

  if (!payment) {
    return null;
  }

  return {
    amountPaidCents: payment.amount_paid ?? 0,
    chargeId: getStripeId(payment.payment.charge ?? null),
    currency: payment.currency,
    paymentIntentId: getStripeId(payment.payment.payment_intent ?? null),
  };
}

function getStripeRefundPaymentTargetParams(input: {
  chargeId: string | null;
  paymentIntentId: string | null;
}) {
  return input.paymentIntentId
    ? { payment_intent: input.paymentIntentId }
    : { charge: input.chargeId ?? '' };
}

async function markAdminBillingOperationFailed(
  operation: AdminBillingOperationSummary,
  input: { code: string; error: unknown },
) {
  return updateAdminBillingOperation(operation.id, {
    errorCode: input.code,
    errorMessage: getErrorMessage(input.error),
    status: 'FAILED',
  });
}

function getSubscriptionCurrentPeriodStart(subscription: {
  items?: { data?: Array<{ current_period_start?: number | null }> };
}) {
  const periodStart = subscription.items?.data?.[0]?.current_period_start;

  return typeof periodStart === 'number' ? new Date(periodStart * 1000) : null;
}

function getSubscriptionCurrentPeriodEnd(subscription: {
  items?: { data?: Array<{ current_period_end?: number | null }> };
}) {
  const periodEnd = subscription.items?.data?.[0]?.current_period_end;

  return typeof periodEnd === 'number' ? new Date(periodEnd * 1000) : null;
}

function getExpandedLatestInvoice(subscription: Stripe.Subscription) {
  return typeof subscription.latest_invoice === 'object' &&
    subscription.latest_invoice !== null
    ? subscription.latest_invoice
    : null;
}

function getInvoicePaymentIntentId(invoice: Stripe.Invoice | null) {
  const invoiceWithPaymentIntent = invoice as
    | (Stripe.Invoice & {
        payment_intent?: string | { id?: string | null } | null;
      })
    | null;

  return getStripeId(invoiceWithPaymentIntent?.payment_intent ?? null);
}

function getStripeId(value: string | { id?: string | null } | null) {
  if (typeof value === 'string') {
    return value;
  }

  return value?.id ?? null;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unknown admin billing error';
}
