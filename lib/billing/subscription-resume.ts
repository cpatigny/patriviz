/**
 * @fileoverview Server-side helper for undoing scheduled Stripe cancellation.
 */

import 'server-only';

import { BillingSubscriptionStatus } from '@/lib/generated/prisma/client';

import { findBillingSubscriptionByProfileId } from './billing-repository';
import { getStripeClient } from './stripe';
import { syncBillingSubscriptionFromStripeSubscription } from './stripe-sync';

export type BillingSubscriptionResumeResult =
  | {
      code: 'missing-subscription' | 'not-scheduled' | 'stripe-error';
      ok: false;
    }
  | { ok: true };

const RESUMABLE_SUBSCRIPTION_STATUSES = new Set<BillingSubscriptionStatus>([
  BillingSubscriptionStatus.ACTIVE,
  BillingSubscriptionStatus.TRIALING,
  BillingSubscriptionStatus.PAST_DUE,
]);

/**
 * Removes Stripe's cancel-at-period-end flag for a profile subscription.
 *
 * @param profileId Profile identifier whose scheduled cancellation is undone.
 * @returns Resume outcome, including user-facing failure categories.
 */
export async function resumeBillingSubscriptionForProfile(
  profileId: string,
): Promise<BillingSubscriptionResumeResult> {
  const subscription = await findBillingSubscriptionByProfileId(profileId);

  if (!subscription?.stripeSubscriptionId) {
    return { code: 'missing-subscription', ok: false };
  }

  if (
    !subscription.cancelAtPeriodEnd ||
    !RESUMABLE_SUBSCRIPTION_STATUSES.has(subscription.subscriptionStatus)
  ) {
    return { code: 'not-scheduled', ok: false };
  }

  try {
    const stripe = getStripeClient();
    const resumedSubscription = await stripe.subscriptions.update(
      subscription.stripeSubscriptionId,
      { cancel_at_period_end: false },
    );

    await syncBillingSubscriptionFromStripeSubscription(
      resumedSubscription,
      profileId,
    );

    return { ok: true };
  } catch {
    return { code: 'stripe-error', ok: false };
  }
}
