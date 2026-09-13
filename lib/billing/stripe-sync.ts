/**
 * @fileoverview Stripe webhook normalization and local billing synchronization.
 */

import 'server-only';

import type Stripe from 'stripe';

import { getServerEnv } from '@/lib/config/server-env';
import {
  BillingPlan as PrismaBillingPlan,
  BillingSubscriptionStatus as PrismaBillingSubscriptionStatus,
  type Prisma,
} from '@/lib/generated/prisma/client';
import { writeServerLog } from '@/lib/observability/server-logger';
import { prisma } from '@/lib/prisma';

import { getPlanForStripePriceId } from './billing-plans';
import {
  processWithdrawalRefundEvent,
  WITHDRAWAL_REFUND_EVENTS,
} from './withdrawal-refund-sync';
import {
  createStripeWebhookEventInTransaction,
  recordBillingFirstPaymentInTransaction,
  findBillingSubscriptionsByStripeReferencesInTransaction,
  upsertBillingSubscription,
  upsertBillingSubscriptionFromStripeEventInTransaction,
  updateBillingSubscriptionFromStripeEventInTransaction,
} from './billing-repository';

const SUPPORTED_STRIPE_WEBHOOK_EVENT_TYPES = [
  ...WITHDRAWAL_REFUND_EVENTS,
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.deleted',
  'invoice.payment_succeeded',
  'invoice.payment_failed',
] as const;

export const SUPPORTED_STRIPE_WEBHOOK_EVENTS = new Set(
  SUPPORTED_STRIPE_WEBHOOK_EVENT_TYPES,
);

type SupportedStripeWebhookEventType =
  (typeof SUPPORTED_STRIPE_WEBHOOK_EVENT_TYPES)[number];

type SupportedStripeWebhookEvent = Stripe.Event & {
  type: SupportedStripeWebhookEventType;
};

export type StripeWebhookProcessingResult = {
  ignored: boolean;
  processed: boolean;
};

type StripeSubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'incomplete'
  | 'incomplete_expired'
  | 'unpaid'
  | 'canceled'
  | 'paused';

type NormalizedStripeSubscription = {
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  plan: PrismaBillingPlan;
  priceId: string | null;
  profileId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: PrismaBillingSubscriptionStatus;
};

type StripeBillingSyncOperation =
  | {
      deletedStripeCustomerId: string;
      kind: 'detachDeletedCustomer';
      subscription: NormalizedStripeSubscription;
    }
  | {
      kind: 'upsertSubscription';
      subscription: NormalizedStripeSubscription;
      paidAt?: Date;
    };

/**
 * Processes one Stripe event with local idempotence.
 *
 * @param stripe Stripe SDK client used for subscription refetches.
 * @param event Verified Stripe event.
 * @returns Processing result indicating duplicate or ignored events.
 */
export async function processStripeWebhookEvent(
  stripe: Stripe,
  event: Stripe.Event,
): Promise<StripeWebhookProcessingResult> {
  if (WITHDRAWAL_REFUND_EVENTS.some((type) => type === event.type)) {
    return processWithdrawalRefundEvent(stripe, event);
  }
  if (!isSupportedStripeWebhookEventType(event.type)) {
    return { ignored: true, processed: false };
  }

  return prisma.$transaction(async (transaction) => {
    const created = await createStripeWebhookEventInTransaction(transaction, {
      stripeEventId: event.id,
      type: event.type,
    });

    if (!created) {
      return { ignored: true, processed: false };
    }

    const operation = await getStripeBillingSyncOperationFromEvent(
      transaction,
      stripe,
      event as SupportedStripeWebhookEvent,
    );

    if (!operation) {
      logUnresolvedStripeWebhookEvent(event);
      return { ignored: true, processed: false };
    }

    if (operation.kind === 'upsertSubscription') {
      const upsertResult =
        await upsertBillingSubscriptionFromStripeEventInTransaction(
          transaction,
          {
            ...operation.subscription,
            lastStripeSyncAt: new Date(),
            stripeEventCreatedAt: getStripeEventCreatedAt(event),
          },
        );

      const recordedPayment = operation.paidAt
        ? await recordBillingFirstPaymentInTransaction(transaction, {
            profileId: operation.subscription.profileId,
            paidAt: operation.paidAt,
          })
        : false;
      if (!upsertResult.applied && !recordedPayment) {
        return { ignored: true, processed: false };
      }
    }

    if (operation.kind === 'detachDeletedCustomer') {
      const updateResult =
        await updateBillingSubscriptionFromStripeEventInTransaction(
          transaction,
          {
            ...operation.subscription,
            expectedStripeCustomerId: operation.deletedStripeCustomerId,
            lastStripeSyncAt: new Date(),
            stripeEventCreatedAt: getStripeEventCreatedAt(event),
          },
        );

      if (!updateResult.applied) {
        return { ignored: true, processed: false };
      }

      logDeletedStripeCustomerDetached(event, operation.subscription);
    }

    return { ignored: false, processed: true };
  });
}

function getStripeEventCreatedAt(event: Stripe.Event) {
  return new Date(event.created * 1000);
}

function isSupportedStripeWebhookEventType(
  type: string,
): type is SupportedStripeWebhookEventType {
  return SUPPORTED_STRIPE_WEBHOOK_EVENTS.has(
    type as SupportedStripeWebhookEventType,
  );
}

/**
 * Synchronizes one Stripe subscription into the local billing row outside the
 * webhook idempotency path.
 *
 * @param subscription Stripe subscription returned by an authenticated action.
 * @param fallbackProfileId Profile id used when Stripe metadata is absent.
 * @returns Persisted billing state, or null when no profile can be resolved.
 */
export async function syncBillingSubscriptionFromStripeSubscription(
  subscription: Stripe.Subscription,
  fallbackProfileId: string,
) {
  const normalized = await normalizeStripeSubscription(null, subscription, {
    fallbackProfileId,
  });

  if (!normalized) {
    return null;
  }

  return upsertBillingSubscription({
    ...normalized,
    lastStripeSyncAt: new Date(),
  });
}

async function getStripeBillingSyncOperationFromEvent(
  transaction: Prisma.TransactionClient,
  stripe: Stripe,
  event: SupportedStripeWebhookEvent,
): Promise<StripeBillingSyncOperation | null> {
  switch (event.type) {
    case 'refund.created':
    case 'refund.updated':
    case 'refund.failed':
      // Refund events are handled before subscription normalization.
      return null;
    case 'checkout.session.completed':
      return getCheckoutSessionSyncOperation(transaction, stripe, event);
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return getSubscriptionEventSyncOperation(transaction, event);
    case 'customer.deleted':
      return getCustomerDeletedSyncOperation(transaction, event);
    case 'invoice.payment_succeeded':
    case 'invoice.payment_failed':
      return getInvoiceSyncOperation(transaction, stripe, event);
    default:
      return null;
  }
}

async function getCheckoutSessionSyncOperation(
  transaction: Prisma.TransactionClient,
  stripe: Stripe,
  event: SupportedStripeWebhookEvent,
): Promise<StripeBillingSyncOperation | null> {
  const session = event.data.object as Stripe.Checkout.Session;
  const subscriptionId = getStripeId(session.subscription);

  if (!subscriptionId) {
    return null;
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  return getUpsertSubscriptionOperation(transaction, subscription, {
    fallbackProfileId:
      session.client_reference_id ?? session.metadata?.profileId ?? null,
  });
}

async function getSubscriptionEventSyncOperation(
  transaction: Prisma.TransactionClient,
  event: SupportedStripeWebhookEvent,
): Promise<StripeBillingSyncOperation | null> {
  const subscription = event.data.object as Stripe.Subscription;
  return getUpsertSubscriptionOperation(transaction, subscription, {
    forceDeleted: event.type === 'customer.subscription.deleted',
  });
}

async function getCustomerDeletedSyncOperation(
  transaction: Prisma.TransactionClient,
  event: SupportedStripeWebhookEvent,
): Promise<StripeBillingSyncOperation | null> {
  const customer = event.data.object as Stripe.Customer;
  const subscription = await normalizeDeletedStripeCustomer(
    transaction,
    customer,
  );

  return subscription
    ? {
        deletedStripeCustomerId: customer.id,
        kind: 'detachDeletedCustomer',
        subscription,
      }
    : null;
}

async function getInvoiceSyncOperation(
  transaction: Prisma.TransactionClient,
  stripe: Stripe,
  event: SupportedStripeWebhookEvent,
): Promise<StripeBillingSyncOperation | null> {
  const invoice = event.data.object as Stripe.Invoice;
  const subscriptionId = getInvoiceSubscriptionId(invoice);

  if (!subscriptionId) {
    return null;
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const operation = await getUpsertSubscriptionOperation(
    transaction,
    subscription,
  );
  if (
    operation?.kind === 'upsertSubscription' &&
    event.type === 'invoice.payment_succeeded' &&
    Number.isFinite(invoice.amount_paid) &&
    invoice.amount_paid > 0
  ) {
    return { ...operation, paidAt: getStripeEventCreatedAt(event) };
  }
  return operation;
}

async function getUpsertSubscriptionOperation(
  transaction: Prisma.TransactionClient,
  subscription: Stripe.Subscription,
  options: {
    fallbackProfileId?: string | null | undefined;
    forceDeleted?: boolean | undefined;
  } = {},
): Promise<StripeBillingSyncOperation | null> {
  const normalized = await normalizeStripeSubscription(
    transaction,
    subscription,
    {
      fallbackProfileId: options.fallbackProfileId,
      forceDeleted: options.forceDeleted,
    },
  );

  return normalized
    ? { kind: 'upsertSubscription', subscription: normalized }
    : null;
}

async function normalizeStripeSubscription(
  transaction: Prisma.TransactionClient | null,
  subscription: Stripe.Subscription,
  options: {
    fallbackProfileId?: string | null | undefined;
    forceDeleted?: boolean | undefined;
  } = {},
): Promise<NormalizedStripeSubscription | null> {
  const stripeSubscriptionId = subscription.id;
  const stripeCustomerId = getStripeId(subscription.customer);
  const priceId = getSubscriptionPriceId(subscription);
  const profileId =
    subscription.metadata.profileId ??
    options.fallbackProfileId ??
    (transaction
      ? await resolveLocalProfileIdFromStripeReferences(transaction, {
          stripeCustomerId,
          stripeSubscriptionId,
        })
      : null);

  if (!profileId) {
    return null;
  }

  if (options.forceDeleted) {
    return {
      cancelAtPeriodEnd: false,
      currentPeriodEnd: getSubscriptionCurrentPeriodEnd(subscription),
      plan: PrismaBillingPlan.FREE,
      priceId,
      profileId,
      stripeCustomerId,
      stripeSubscriptionId,
      subscriptionStatus: PrismaBillingSubscriptionStatus.CANCELED,
    };
  }

  const mappedStatus = mapStripeStatusToLocal(subscription.status);
  const paidPlan = getPlanForStripePriceId(priceId, getServerEnv());
  const plan =
    mappedStatus.grantsPaidAccess && paidPlan
      ? paidPlan
      : PrismaBillingPlan.FREE;

  return {
    cancelAtPeriodEnd: isSubscriptionScheduledForCancellation(subscription),
    currentPeriodEnd: getSubscriptionCurrentPeriodEnd(subscription),
    plan,
    priceId,
    profileId,
    stripeCustomerId,
    stripeSubscriptionId,
    subscriptionStatus: mappedStatus.status,
  };
}

async function normalizeDeletedStripeCustomer(
  transaction: Prisma.TransactionClient,
  customer: Stripe.Customer,
): Promise<NormalizedStripeSubscription | null> {
  const profileId = await resolveLocalProfileIdFromStripeReferences(
    transaction,
    {
      stripeCustomerId: customer.id,
      stripeSubscriptionId: null,
    },
  );

  if (!profileId) {
    return null;
  }

  return {
    cancelAtPeriodEnd: false,
    currentPeriodEnd: null,
    plan: PrismaBillingPlan.FREE,
    priceId: null,
    profileId,
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    subscriptionStatus: PrismaBillingSubscriptionStatus.CANCELED,
  };
}

async function resolveLocalProfileIdFromStripeReferences(
  transaction: Prisma.TransactionClient,
  input: {
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
  },
) {
  const subscriptions =
    await findBillingSubscriptionsByStripeReferencesInTransaction(transaction, {
      stripeCustomerId: input.stripeCustomerId,
      stripeSubscriptionId: input.stripeSubscriptionId,
    });
  const profileIds = new Set(
    subscriptions.map((subscription) => subscription.profileId),
  );

  if (profileIds.size !== 1) {
    if (profileIds.size > 1) {
      logAmbiguousStripeReferenceResolution(input);
    }

    return null;
  }

  return [...profileIds][0] ?? null;
}

function mapStripeStatusToLocal(status: Stripe.Subscription.Status): {
  grantsPaidAccess: boolean;
  status: PrismaBillingSubscriptionStatus;
} {
  const normalizedStatus = status as StripeSubscriptionStatus;

  switch (normalizedStatus) {
    case 'active':
      return {
        grantsPaidAccess: true,
        status: PrismaBillingSubscriptionStatus.ACTIVE,
      };
    case 'trialing':
      return {
        grantsPaidAccess: true,
        status: PrismaBillingSubscriptionStatus.TRIALING,
      };
    case 'past_due':
      return {
        grantsPaidAccess: true,
        status: PrismaBillingSubscriptionStatus.PAST_DUE,
      };
    case 'incomplete':
      return {
        grantsPaidAccess: false,
        status: PrismaBillingSubscriptionStatus.INCOMPLETE,
      };
    case 'incomplete_expired':
      return {
        grantsPaidAccess: false,
        status: PrismaBillingSubscriptionStatus.INCOMPLETE_EXPIRED,
      };
    case 'unpaid':
      return {
        grantsPaidAccess: false,
        status: PrismaBillingSubscriptionStatus.UNPAID,
      };
    case 'canceled':
      return {
        grantsPaidAccess: false,
        status: PrismaBillingSubscriptionStatus.CANCELED,
      };
    case 'paused':
      return {
        grantsPaidAccess: false,
        status: PrismaBillingSubscriptionStatus.PAUSED,
      };
    default:
      return {
        grantsPaidAccess: false,
        status: PrismaBillingSubscriptionStatus.NONE,
      };
  }
}

function getSubscriptionPriceId(subscription: Stripe.Subscription) {
  return subscription.items.data[0]?.price.id ?? null;
}

function getSubscriptionCurrentPeriodEnd(subscription: Stripe.Subscription) {
  const subscriptionWithPeriodEnd = subscription as Stripe.Subscription & {
    current_period_end?: number | null;
  };
  const subscriptionWithCancelAt = subscription as Stripe.Subscription & {
    cancel_at?: number | null;
  };
  const periodEnd =
    subscription.items.data[0]?.current_period_end ??
    subscriptionWithPeriodEnd.current_period_end ??
    subscriptionWithCancelAt.cancel_at;

  return typeof periodEnd === 'number' ? new Date(periodEnd * 1000) : null;
}

function isSubscriptionScheduledForCancellation(
  subscription: Stripe.Subscription,
) {
  const subscriptionWithCancelAt = subscription as Stripe.Subscription & {
    cancel_at?: number | null;
  };

  return (
    subscription.cancel_at_period_end ||
    typeof subscriptionWithCancelAt.cancel_at === 'number'
  );
}

function getStripeId(value: string | { id: string } | null) {
  if (typeof value === 'string') {
    return value;
  }

  return value?.id ?? null;
}

function logUnresolvedStripeWebhookEvent(event: Stripe.Event) {
  const stripeObject = event.data.object as
    | Stripe.Checkout.Session
    | Stripe.Customer
    | Stripe.Invoice
    | Stripe.Subscription;

  writeServerLog({
    event: 'billing.stripe_webhook_unresolved',
    fields: {
      stripeCustomerId: getStripeIdFromWebhookObject(stripeObject),
      stripeEventId: event.id,
      stripeSubscriptionId:
        getStripeSubscriptionIdFromWebhookObject(stripeObject),
      type: event.type,
    },
    level: 'warn',
  });
}

function logAmbiguousStripeReferenceResolution(input: {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
}) {
  writeServerLog({
    event: 'billing.stripe_reference_ambiguous',
    fields: {
      stripeCustomerId: input.stripeCustomerId,
      stripeSubscriptionId: input.stripeSubscriptionId,
    },
    level: 'warn',
  });
}

function logDeletedStripeCustomerDetached(
  event: Stripe.Event,
  subscription: NormalizedStripeSubscription,
) {
  writeServerLog({
    event: 'billing.stripe_customer_deleted_detached',
    fields: {
      profileId: subscription.profileId,
      stripeEventId: event.id,
      type: event.type,
    },
    level: 'warn',
  });
}

function getStripeIdFromWebhookObject(
  value:
    | Stripe.Checkout.Session
    | Stripe.Customer
    | Stripe.Invoice
    | Stripe.Subscription,
) {
  if ('customer' in value) {
    return getStripeId(value.customer);
  }

  return 'id' in value && value.object === 'customer' ? value.id : null;
}

function getStripeSubscriptionIdFromWebhookObject(
  value:
    | Stripe.Checkout.Session
    | Stripe.Customer
    | Stripe.Invoice
    | Stripe.Subscription,
) {
  if ('subscription' in value) {
    return getStripeId(value.subscription);
  }

  if ('parent' in value) {
    return getInvoiceSubscriptionId(value);
  }

  return 'id' in value && value.object === 'subscription' ? value.id : null;
}

function getInvoiceSubscriptionId(invoice: Stripe.Invoice) {
  const parentSubscription = invoice.parent?.subscription_details?.subscription;

  if (typeof parentSubscription === 'string') {
    return parentSubscription;
  }

  const invoiceWithLegacySubscription = invoice as Stripe.Invoice & {
    subscription?: string | { id: string } | null;
  };

  return getStripeId(invoiceWithLegacySubscription.subscription ?? null);
}
