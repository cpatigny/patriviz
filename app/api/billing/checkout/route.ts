/**
 * @fileoverview Authenticated Stripe Checkout endpoint for paid plans.
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  BILLING_PLANS,
  getStripePriceIdForPlan,
  isPaidBillingPlan,
} from '@/lib/billing/billing-plans';
import {
  findBillingSubscriptionByProfileId,
  upsertBillingSubscription,
} from '@/lib/billing/billing-repository';
import { getStripeClient } from '@/lib/billing/stripe';
import { getServerEnv } from '@/lib/config/server-env';
import { APP_ROUTES } from '@/lib/constants/routes';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const checkoutBodySchema = z
  .object({
    acceptedTerms: z.literal(true),
    plan: z.enum([BILLING_PLANS.essential, BILLING_PLANS.pro]),
  })
  .strict();

/**
 * Creates a Stripe Checkout Session for an authenticated profile.
 *
 * @param request Incoming JSON request containing only a paid plan enum.
 * @returns Checkout redirect URL, or a response-safe error.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const sameOrigin = validateRouteHandlerSameOrigin(request);

  if (!sameOrigin.ok) {
    return NextResponse.json(
      { message: sameOrigin.message },
      { status: sameOrigin.status },
    );
  }

  const currentProfile = await requireCurrentProfile();
  const rateLimit = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.billingMutation,
    route: '/api/billing/checkout',
  });

  if (!rateLimit.ok) {
    return createRateLimitResponse(rateLimit);
  }

  const body = await parseCheckoutRequestBody(request);

  if (!body) {
    return NextResponse.json(
      { message: 'Plan de facturation invalide.' },
      { status: 400 },
    );
  }

  const env = getServerEnv();
  const priceId = getStripePriceIdForPlan(body.plan, env);
  const stripe = getStripeClient();
  const subscription = await findBillingSubscriptionByProfileId(
    currentProfile.profile.id,
  );
  const customerId = await getOrCreateStripeCustomer({
    currentProfile,
    stripe,
    subscription,
  });

  const session = await stripe.checkout.sessions.create({
    cancel_url: new URL(APP_ROUTES.settingsBilling, request.url).toString(),
    client_reference_id: currentProfile.profile.id,
    customer: customerId,
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    metadata: {
      profileId: currentProfile.profile.id,
      selectedPlan: body.plan,
      userId: currentProfile.userId,
    },
    mode: 'subscription',
    success_url: new URL(
      `${APP_ROUTES.settingsBilling}?checkout=success`,
      request.url,
    ).toString(),
    subscription_data: {
      metadata: {
        profileId: currentProfile.profile.id,
        selectedPlan: body.plan,
        userId: currentProfile.userId,
      },
    },
  });

  return NextResponse.json({ url: session.url });
}

async function parseCheckoutRequestBody(request: Request) {
  const body = checkoutBodySchema.safeParse(
    await request.json().catch(() => null),
  );

  return body.success && isPaidBillingPlan(body.data.plan) ? body.data : null;
}

async function getOrCreateStripeCustomer(input: {
  currentProfile: Awaited<ReturnType<typeof requireCurrentProfile>>;
  stripe: ReturnType<typeof getStripeClient>;
  subscription: Awaited<ReturnType<typeof findBillingSubscriptionByProfileId>>;
}) {
  if (input.subscription?.stripeCustomerId) {
    return input.subscription.stripeCustomerId;
  }

  const customer = await input.stripe.customers.create({
    email: input.currentProfile.email,
    metadata: {
      profileId: input.currentProfile.profile.id,
      userId: input.currentProfile.userId,
    },
  });

  await upsertBillingSubscription({
    plan: input.subscription?.plan ?? 'FREE',
    profileId: input.currentProfile.profile.id,
    stripeCustomerId: customer.id,
    subscriptionStatus: input.subscription?.subscriptionStatus ?? 'NONE',
  });

  return customer.id;
}
