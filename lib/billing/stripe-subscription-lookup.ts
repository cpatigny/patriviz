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
 * All history pages are checked so recent canceled subscriptions cannot hide
 * an older subscription that still blocks checkout.
 *
 * @param stripe Stripe SDK client.
 * @param stripeCustomerId Stripe customer identifier.
 * @param profileId Patriviz profile expected in Stripe subscription metadata.
 * @returns Latest open subscription, or `null` when no recoverable subscription exists.
 * @throws When Stripe lookup fails or pagination cannot advance safely.
 */
export async function findLatestOpenStripeSubscriptionForCustomer(
  stripe: Pick<Stripe, 'subscriptions'>,
  stripeCustomerId: string,
  profileId: string,
): Promise<Stripe.Subscription | null> {
  let startingAfter: string | undefined;

  while (true) {
    const subscriptions = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      limit: 10,
      status: 'all',
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });

    const openSubscription = subscriptions.data.find(
      (subscription) =>
        isOpenStripeSubscription(subscription) &&
        isStripeSubscriptionOwnedByProfile(subscription, profileId),
    );

    if (openSubscription) return openSubscription;
    if (!subscriptions.has_more) return null;

    const lastId = subscriptions.data.at(-1)?.id;
    if (!lastId || lastId === startingAfter) {
      throw new Error('Stripe subscription pagination did not advance');
    }
    startingAfter = lastId;
  }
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
