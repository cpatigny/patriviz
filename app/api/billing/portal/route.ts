/**
 * @fileoverview Authenticated Stripe Customer Portal endpoint.
 */

import { NextResponse } from 'next/server';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { findBillingSubscriptionByProfileId } from '@/lib/billing/billing-repository';
import { getStripeClient } from '@/lib/billing/stripe';
import { APP_ROUTES } from '@/lib/constants/routes';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

/**
 * Creates a Stripe Customer Portal session for subscription management.
 *
 * Stripe Customer Portal must be configured in Stripe to allow subscription
 * updates only between STRIPE_ESSENTIAL_PRICE_ID and STRIPE_PRO_PRICE_ID.
 *
 * @param request Incoming same-origin request.
 * @returns Portal redirect URL, or a response-safe error.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const sameOrigin = validateRouteHandlerSameOrigin(request);

  if (!sameOrigin.ok) {
    return NextResponse.json(
      { message: sameOrigin.message },
      { status: sameOrigin.status },
    );
  }

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.billingMutation,
    route: '/api/billing/portal',
  });

  if (!rateLimit.ok) {
    return createRateLimitResponse(rateLimit);
  }

  const subscription = await findBillingSubscriptionByProfileId(
    currentProfile.profile.id,
  );

  if (!subscription?.stripeCustomerId) {
    return NextResponse.json(
      { message: 'Aucun abonnement Stripe n’est encore associé à ce profil.' },
      { status: 404 },
    );
  }

  const stripe = getStripeClient();
  const session = await stripe.billingPortal.sessions.create({
    customer: subscription.stripeCustomerId,
    return_url: new URL(APP_ROUTES.settingsBilling, request.url).toString(),
  });

  return NextResponse.json({ url: session.url });
}
