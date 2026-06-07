/**
 * @fileoverview Stripe webhook normalization and local billing synchronization.
 */

import 'server-only';

import type Stripe from 'stripe';

import { getServerEnv } from '@/lib/config/server-env';
import {
  BillingPlan as PrismaBillingPlan,
  BillingSubscriptionStatus as PrismaBillingSubscriptionStatus,
} from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';

import { getPlanForStripePriceId } from './billing-plans';
import {
  createStripeWebhookEventInTransaction,
  upsertBillingSubscription,
  upsertBillingSubscriptionFromStripeEventInTransaction,
} from './billing-repository';

export const SUPPORTED_STRIPE_WEBHOOK_EVENTS = new Set([
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.payment_succeeded',
  'invoice.payment_failed',
]);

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
  stripeSubscriptionId: string;
  subscriptionStatus: PrismaBillingSubscriptionStatus;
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
  if (!SUPPORTED_STRIPE_WEBHOOK_EVENTS.has(event.type)) {
    return { ignored: true, processed: false };
  }

  const normalized = await getNormalizedSubscriptionFromEvent(stripe, event);

  return prisma.$transaction(async (transaction) => {
    const created = await createStripeWebhookEventInTransaction(transaction, {
      stripeEventId: event.id,
      type: event.type,
    });

    if (!created) {
      return { ignored: true, processed: false };
    }

    if (normalized) {
      const upsertResult =
        await upsertBillingSubscriptionFromStripeEventInTransaction(
          transaction,
          {
            ...normalized,
            lastStripeSyncAt: new Date(),
            stripeEventCreatedAt: getStripeEventCreatedAt(event),
          },
        );

      if (!upsertResult.applied) {
        return { ignored: true, processed: false };
      }
    }

    return { ignored: false, processed: true };
  });
}

function getStripeEventCreatedAt(event: Stripe.Event) {
  return new Date(event.created * 1000);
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
  const normalized = normalizeStripeSubscription(subscription, {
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

async function getNormalizedSubscriptionFromEvent(
  stripe: Stripe,
  event: Stripe.Event,
) {
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const subscriptionId = getStripeId(session.subscription);

    if (!subscriptionId) {
      return null;
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    return normalizeStripeSubscription(subscription, {
      fallbackProfileId:
        session.client_reference_id ?? session.metadata?.profileId ?? null,
    });
  }

  if (
    event.type === 'customer.subscription.created' ||
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    const subscription = event.data.object as Stripe.Subscription;
    return normalizeStripeSubscription(subscription, {
      forceDeleted: event.type === 'customer.subscription.deleted',
    });
  }

  if (
    event.type === 'invoice.payment_succeeded' ||
    event.type === 'invoice.payment_failed'
  ) {
    const invoice = event.data.object as Stripe.Invoice;
    const subscriptionId = getInvoiceSubscriptionId(invoice);

    if (!subscriptionId) {
      return null;
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    return normalizeStripeSubscription(subscription);
  }

  return null;
}

function normalizeStripeSubscription(
  subscription: Stripe.Subscription,
  options: {
    fallbackProfileId?: string | null | undefined;
    forceDeleted?: boolean | undefined;
  } = {},
): NormalizedStripeSubscription | null {
  const stripeSubscriptionId = subscription.id;
  const stripeCustomerId = getStripeId(subscription.customer);
  const priceId = getSubscriptionPriceId(subscription);
  const profileId =
    subscription.metadata.profileId ?? options.fallbackProfileId ?? null;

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
