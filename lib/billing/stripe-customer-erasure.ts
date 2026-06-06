/**
 * @fileoverview Best-effort Stripe customer erasure for account deletion.
 */

import 'server-only';

import { captureServerError } from '@/lib/observability/server-error-tracking';

import { findBillingSubscriptionByProfileId } from './billing-repository';
import { getStripeClient } from './stripe';

export type StripeCustomerErasureResult =
  | { ok: true; status: 'deleted' | 'missing-customer' }
  | { ok: false; status: 'failed' };

/**
 * Deletes the Stripe Customer linked to a profile when one exists.
 *
 * Stripe may retain invoices, payment records, and accounting artifacts under
 * its own legal obligations. This helper removes the customer object where the
 * API allows it and never logs raw Stripe errors.
 *
 * @param profileId Profile whose linked Stripe Customer should be erased.
 * @returns Best-effort erasure status.
 */
export async function eraseStripeCustomerForProfile(
  profileId: string,
): Promise<StripeCustomerErasureResult> {
  const subscription = await findBillingSubscriptionByProfileId(profileId);
  const stripeCustomerId = subscription?.stripeCustomerId;

  if (!stripeCustomerId) {
    return { ok: true, status: 'missing-customer' };
  }

  try {
    const stripe = getStripeClient();

    await stripe.customers.del(stripeCustomerId);

    return { ok: true, status: 'deleted' };
  } catch (error) {
    captureServerError(error, {
      event: 'billing.stripe_customer_erasure_failed',
      operation: 'eraseStripeCustomerForProfile',
    });

    return { ok: false, status: 'failed' };
  }
}
