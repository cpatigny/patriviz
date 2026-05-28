/**
 * @fileoverview Server-side cancellation helper for paid Stripe subscriptions.
 */

import 'server-only';

import {
  BillingPlan,
  BillingSubscriptionStatus,
} from '@/lib/generated/prisma/client';

import {
  findBillingSubscriptionByProfileId,
  upsertBillingSubscription,
} from './billing-repository';
import { getStripeClient } from './stripe';

export type BillingSubscriptionCancellationResult =
  | { canceled: boolean; ok: true }
  | { ok: false };

/**
 * Cancels the Stripe subscription linked to a profile and immediately removes
 * paid local access. Stripe webhooks may later resync the same terminal state.
 *
 * @param profileId Profile identifier whose paid subscription should stop.
 * @returns Cancellation outcome. A missing subscription is a successful no-op.
 */
export async function cancelBillingSubscriptionForProfile(
  profileId: string,
): Promise<BillingSubscriptionCancellationResult> {
  const subscription = await findBillingSubscriptionByProfileId(profileId);

  if (!subscription?.stripeSubscriptionId) {
    return { canceled: false, ok: true };
  }

  try {
    const stripe = getStripeClient();
    const canceledSubscription = await stripe.subscriptions.cancel(
      subscription.stripeSubscriptionId,
    );

    await upsertBillingSubscription({
      cancelAtPeriodEnd: false,
      currentPeriodEnd: getSubscriptionCurrentPeriodEnd(canceledSubscription),
      lastStripeSyncAt: new Date(),
      plan: BillingPlan.FREE,
      priceId: subscription.priceId,
      profileId,
      stripeCustomerId: subscription.stripeCustomerId,
      stripeSubscriptionId: subscription.stripeSubscriptionId,
      subscriptionStatus: BillingSubscriptionStatus.CANCELED,
    });

    return { canceled: true, ok: true };
  } catch {
    return { ok: false };
  }
}

function getSubscriptionCurrentPeriodEnd(subscription: {
  items?: { data?: Array<{ current_period_end?: number | null }> };
}) {
  const periodEnd = subscription.items?.data?.[0]?.current_period_end;

  return typeof periodEnd === 'number' ? new Date(periodEnd * 1000) : null;
}
