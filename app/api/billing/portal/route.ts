/**
 * @fileoverview Authenticated Stripe Customer Portal endpoint.
 */

import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { z } from 'zod';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { BILLING_PLANS, isPaidBillingPlan } from '@/lib/billing/billing-plans';
import { BILLING_SUBSCRIPTION_STATUSES } from '@/lib/billing/billing-entitlements';
import { findBillingSubscriptionByProfileId } from '@/lib/billing/billing-repository';
import { getStripeClient } from '@/lib/billing/stripe';
import { APP_ROUTES } from '@/lib/constants/routes';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { findCurrentLegalAcceptance } from '@/lib/legal/legal-acceptance-repository';
import { captureServerError } from '@/lib/observability/server-error-tracking';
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
 * updates between the monthly and annual Essentiel/Pro Price IDs. When a paid
 * plan is provided, the session deep-links to the subscription update flow so
 * Stripe displays the allowed plan choices directly.
 *
 * @param request Incoming same-origin request.
 * @returns Portal redirect URL, or a response-safe error.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isLegacyBillingEnabled()) {
    return NextResponse.json(
      { message: 'Les paiements ne sont pas disponibles.' },
      { status: 410 },
    );
  }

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

  if (
    subscription.subscriptionStatus === BILLING_SUBSCRIPTION_STATUSES.trialing
  ) {
    const legalAcceptance = await findCurrentLegalAcceptance({
      profileId: currentProfile.profile.id,
      userId: currentProfile.userId,
    });

    if (!legalAcceptance) {
      return NextResponse.json(
        {
          message:
            "Acceptez les conditions d'abonnement avant d'ajouter un moyen de paiement.",
        },
        { status: 403 },
      );
    }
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
            flow_data: getSubscriptionUpdateFlowData({
              request,
              stripeSubscriptionId: subscription.stripeSubscriptionId,
            }),
          }
        : {}),
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    captureServerError(error, {
      event: 'billing.portal_failed',
      operation: 'createStripeCustomerPortalSession',
      route: '/api/billing/portal',
    });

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

function getSubscriptionUpdateFlowData(input: {
  request: Request;
  stripeSubscriptionId: string | null;
}): NonNullable<Stripe.BillingPortal.SessionCreateParams['flow_data']> {
  if (!input.stripeSubscriptionId) {
    throw new Error('Missing Stripe subscription for plan update.');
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
    subscription_update: {
      subscription: input.stripeSubscriptionId,
    },
    type: 'subscription_update',
  };
}

function getPortalErrorMessage(error: unknown) {
  if (error instanceof Error) {
    if (error.message.includes('Missing Stripe subscription')) {
      return 'Aucun abonnement Stripe actif ne permet encore de changer de plan.';
    }
  }

  return 'Impossible d’ouvrir le portail Stripe.';
}
