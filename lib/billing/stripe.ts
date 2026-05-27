/**
 * @fileoverview Stripe client factory for server-side billing integrations.
 */

import 'server-only';

import Stripe from 'stripe';

import { getServerEnv } from '@/lib/config/server-env';

/**
 * Returns a configured Stripe SDK client.
 *
 * @returns Stripe client bound to the configured secret key.
 * @throws Error when Stripe billing is not configured.
 */
export function getStripeClient() {
  const env = getServerEnv();

  if (!env.STRIPE_SECRET_KEY) {
    throw new Error('Stripe secret key is not configured.');
  }

  return new Stripe(env.STRIPE_SECRET_KEY);
}

/**
 * Returns the configured Stripe webhook signing secret.
 *
 * @returns Stripe webhook signing secret.
 * @throws Error when the webhook secret is missing.
 */
export function getStripeWebhookSecret() {
  const env = getServerEnv();

  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new Error('Stripe webhook secret is not configured.');
  }

  return env.STRIPE_WEBHOOK_SECRET;
}
