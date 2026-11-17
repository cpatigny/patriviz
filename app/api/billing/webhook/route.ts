/**
 * @fileoverview Stripe webhook endpoint for authoritative billing sync.
 */

import { NextResponse } from 'next/server';

import { processStripeWebhookEvent } from '@/lib/billing/stripe-sync';
import { getStripeClient, getStripeWebhookSecret } from '@/lib/billing/stripe';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { getClientIp } from '@/lib/rate-limit/client-ip';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

/**
 * Processes Stripe webhook events after signature verification.
 *
 * This endpoint is intentionally exempt from same-origin validation because it
 * is called by Stripe, not by a browser session. Stripe-Signature is the CSRF
 * and authenticity boundary for this route.
 *
 * @param request Incoming Stripe webhook request with raw body.
 * @returns Processing status.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isLegacyBillingEnabled()) {
    return NextResponse.json(
      { message: 'Les paiements ne sont pas disponibles.' },
      { status: 410 },
    );
  }

  const rateLimit = await enforceRateLimit({
    actor: getClientIp(request),
    actorType: 'ip',
    policyName: RATE_LIMIT_POLICY_NAMES.stripeWebhook,
    route: '/api/billing/webhook',
  });

  if (!rateLimit.ok) {
    return createRateLimitResponse(rateLimit);
  }

  const stripe = getStripeClient();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json(
      { message: 'Signature Stripe manquante.' },
      { status: 400 },
    );
  }

  const rawBody = await request.text();

  try {
    const event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      getStripeWebhookSecret(),
    );
    const result = await processStripeWebhookEvent(stripe, event);

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { message: 'Webhook Stripe invalide.' },
      { status: 400 },
    );
  }
}
