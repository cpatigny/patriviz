/**
 * @fileoverview Stripe subscription lookup helpers for checkout safeguards.
 */

import 'server-only';

import type Stripe from 'stripe';

const TERMINAL_STRIPE_SUBSCRIPTION_STATUSES = new Set([
  'canceled',
  'incomplete_expired',
]);

/**
 * Finds the latest non-terminal Stripe subscription attached to a customer and
 * owned by the expected Patriviz profile.
 *
 * Stripe Checkout can return to the app before the webhook updates local state.
 * Looking up an existing subscription by customer prevents creating another
 * Checkout session while the first subscription is still being confirmed.
 *
 * @param stripe Stripe SDK client.
 * @param stripeCustomerId Stripe customer identifier.
 * @param profileId Patriviz profile expected in Stripe subscription metadata.
 * @returns Latest open subscription, or `null` when no recoverable subscription exists.
 */
export async function findLatestOpenStripeSubscriptionForCustomer(
  stripe: Pick<Stripe, 'subscriptions'>,
  stripeCustomerId: string,
  profileId: string,
): Promise<Stripe.Subscription | null> {
  const subscriptions = await stripe.subscriptions.list({
    customer: stripeCustomerId,
    limit: 10,
    status: 'all',
  });

  return (
    subscriptions.data.find(
      (subscription) =>
        isOpenStripeSubscription(subscription) &&
        isStripeSubscriptionOwnedByProfile(subscription, profileId),
    ) ?? null
  );
}

/**
 * Checks whether a Stripe subscription should block a new Checkout session.
 *
 * @param subscription Stripe subscription snapshot.
 * @returns True when the subscription is not terminal.
 */
export function isOpenStripeSubscription(subscription: Stripe.Subscription) {
  return !TERMINAL_STRIPE_SUBSCRIPTION_STATUSES.has(subscription.status);
}

/**
 * Checks whether Stripe metadata ties a subscription to the current profile.
 *
 * @param subscription Stripe subscription snapshot.
 * @param profileId Patriviz profile identifier.
 * @returns True when the subscription metadata belongs to the profile.
 */
export function isStripeSubscriptionOwnedByProfile(
  subscription: Stripe.Subscription,
  profileId: string,
) {
  return subscription.metadata.profileId === profileId;
}
