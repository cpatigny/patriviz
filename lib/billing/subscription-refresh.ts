/**
 * @fileoverview Opportunistic Stripe-to-local billing refresh helpers.
 */

import 'server-only';

import { findBillingSubscriptionByProfileId } from './billing-repository';
import { getStripeClient } from './stripe';
import { syncBillingSubscriptionFromStripeSubscription } from './stripe-sync';

/**
 * Refreshes a profile subscription from Stripe when a Stripe subscription id
 * is known locally.
 *
 * This is intentionally best-effort for UI freshness: webhooks remain the
 * canonical async synchronization path, while billing settings can still show
 * recent portal changes such as scheduled cancellation immediately.
 *
 * @param profileId Profile identifier whose billing state should be refreshed.
 * @returns True when a Stripe subscription was fetched and synced.
 */
export async function refreshBillingSubscriptionFromStripeForProfile(
  profileId: string,
) {
  const subscription = await findBillingSubscriptionByProfileId(profileId);

  if (!subscription?.stripeSubscriptionId) {
    return false;
  }

  try {
    const stripe = getStripeClient();
    const stripeSubscription = await stripe.subscriptions.retrieve(
      subscription.stripeSubscriptionId,
    );

    await syncBillingSubscriptionFromStripeSubscription(
      stripeSubscription,
      profileId,
    );

    return true;
  } catch {
    return false;
  }
}
