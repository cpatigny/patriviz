/**
 * @fileoverview Authenticated Stripe Customer Portal endpoint.
 */

import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { z } from 'zod';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  BILLING_PLANS,
  getStripePriceIdForPlan,
  isPaidBillingPlan,
} from '@/lib/billing/billing-plans';
import { findBillingSubscriptionByProfileId } from '@/lib/billing/billing-repository';
import { getStripeClient } from '@/lib/billing/stripe';
import { getServerEnv } from '@/lib/config/server-env';
import { APP_ROUTES } from '@/lib/constants/routes';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const portalBodySchema = z
  .object({
    plan: z.enum([BILLING_PLANS.essential, BILLING_PLANS.pro]).optional(),
  })
  .strict();

/**
 * Creates a Stripe Customer Portal session for subscription management.
 *
 * Stripe Customer Portal must be configured in Stripe to allow subscription
 * updates between STRIPE_ESSENTIAL_PRICE_ID and STRIPE_PRO_PRICE_ID. When a
 * paid plan is provided, the session deep-links to the subscription update
 * confirmation flow for that plan.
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

  const body = await parsePortalRequestBody(request);
  const stripe = getStripeClient();

  try {
    const returnUrl = new URL(
      APP_ROUTES.settingsBilling,
      request.url,
    ).toString();
    const session = await stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: returnUrl,
      ...(body?.plan
        ? {
            flow_data: await getSubscriptionUpdateFlowData({
              plan: body.plan,
              request,
              stripe,
              stripeSubscriptionId: subscription.stripeSubscriptionId,
            }),
          }
        : {}),
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('Unable to create Stripe Customer Portal session.', error);

    return NextResponse.json(
      { message: getPortalErrorMessage(error) },
      { status: 502 },
    );
  }
}

async function parsePortalRequestBody(request: Request) {
  const contentType = request.headers.get('content-type') ?? '';

  if (!contentType.includes('application/json')) {
    return null;
  }

  const body = portalBodySchema.safeParse(
    await request.json().catch(() => null),
  );

  return body.success && (!body.data.plan || isPaidBillingPlan(body.data.plan))
    ? body.data
    : null;
}

async function getSubscriptionUpdateFlowData(input: {
  plan: typeof BILLING_PLANS.essential | typeof BILLING_PLANS.pro;
  request: Request;
  stripe: ReturnType<typeof getStripeClient>;
  stripeSubscriptionId: string | null;
}): Promise<
  NonNullable<Stripe.BillingPortal.SessionCreateParams['flow_data']>
> {
  if (!input.stripeSubscriptionId) {
    throw new Error('Missing Stripe subscription for plan update.');
  }

  const stripeSubscription = await input.stripe.subscriptions.retrieve(
    input.stripeSubscriptionId,
  );
  const subscriptionItem = stripeSubscription.items.data[0];

  if (!subscriptionItem || stripeSubscription.items.data.length !== 1) {
    throw new Error('Stripe subscription is not eligible for portal updates.');
  }

  return {
    after_completion: {
      redirect: {
        return_url: new URL(
          APP_ROUTES.settingsBilling,
          input.request.url,
        ).toString(),
      },
      type: 'redirect',
    },
    subscription_update_confirm: {
      items: [
        {
          id: subscriptionItem.id,
          price: getStripePriceIdForPlan(input.plan, getServerEnv()),
        },
      ],
      subscription: input.stripeSubscriptionId,
    },
    type: 'subscription_update_confirm',
  };
}

function getPortalErrorMessage(error: unknown) {
  if (error instanceof Error) {
    if (error.message.includes('Stripe price is not configured')) {
      return 'La configuration Stripe est incomplète : prix du plan manquant.';
    }

    if (error.message.includes('Missing Stripe subscription')) {
      return 'Aucun abonnement Stripe actif ne permet encore de changer de plan.';
    }

    if (error.message.includes('not eligible for portal updates')) {
      return 'Cet abonnement Stripe ne peut pas être modifié depuis le portail.';
    }
  }

  return 'Impossible d’ouvrir le portail Stripe.';
}
