/**
 * @fileoverview Authenticated Stripe Checkout endpoint for paid plans.
 */

import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { z } from 'zod';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  BILLING_INTERVALS,
  BILLING_PLANS,
  getStripePriceIdForPlan,
  isBillingInterval,
  isPaidBillingPlan,
} from '@/lib/billing/billing-plans';
import {
  findBillingSubscriptionByProfileId,
  upsertBillingSubscription,
} from '@/lib/billing/billing-repository';
import { getStripeClient } from '@/lib/billing/stripe';
import {
  SERVICE_CONSENT_NOTICE,
  SERVICE_CONSENT_NOTICE_VERSION,
} from '@/lib/billing/service-consent-copy';
import { createServiceConsent } from '@/lib/billing/withdrawal-repository';
import {
  findLatestOpenStripeSubscriptionForCustomer,
  isOpenStripeSubscription,
  isStripeSubscriptionOwnedByProfile,
} from '@/lib/billing/stripe-subscription-lookup';
import { syncBillingSubscriptionFromStripeSubscription } from '@/lib/billing/stripe-sync';
import { getServerEnv } from '@/lib/config/server-env';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { APP_ROUTES } from '@/lib/constants/routes';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import {
  findCurrentLegalAcceptance,
  recordCurrentLegalAcceptance,
} from '@/lib/legal/legal-acceptance-repository';
import { createLegalAcceptanceRequestEvidence } from '@/lib/legal/legal-acceptance-evidence';
import { CURRENT_LEGAL_DOCUMENTS } from '@/lib/legal/legal-documents';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const checkoutBodySchema = z
  .object({
    acceptedTerms: z.literal(true).optional(),
    immediateServiceConsent: z.literal(true),
    billingInterval: z
      .enum([BILLING_INTERVALS.monthly, BILLING_INTERVALS.annual])
      .optional(),
    plan: z.enum([BILLING_PLANS.essential, BILLING_PLANS.pro]),
  })
  .strict();

/**
 * Creates a Stripe Checkout Session for an authenticated profile.
 *
 * @param request Incoming JSON request containing a paid plan, interval and express consent.
 * @returns Checkout redirect URL, or a response-safe error.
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

  try {
    const legalAcceptance = await findCurrentLegalAcceptance({
      profileId: currentProfile.profile.id,
      userId: currentProfile.userId,
    });

    if (!legalAcceptance && body.acceptedTerms !== true) {
      return NextResponse.json(
        {
          code: 'LEGAL_ACCEPTANCE_REQUIRED',
          message:
            'Veuillez accepter les conditions avant de continuer vers le paiement.',
        },
        { status: 400 },
      );
    }

    if (!legalAcceptance) {
      await recordCurrentLegalAcceptance({
        ...createLegalAcceptanceRequestEvidence(request.headers),
        profileId: currentProfile.profile.id,
        userId: currentProfile.userId,
      });
    }

    const env = getServerEnv();
    const billingInterval = body.billingInterval ?? BILLING_INTERVALS.monthly;
    const priceId = getStripePriceIdForPlan(body.plan, env, billingInterval);
    const stripe = getStripeClient();
    const subscription = await findBillingSubscriptionByProfileId(
      currentProfile.profile.id,
    );
    const customerId = await getOrCreateStripeCustomer({
      currentProfile,
      stripe,
      subscription,
    });
    const existingStripeSubscription =
      await findExistingStripeSubscriptionForCheckout({
        customerId,
        profileId: currentProfile.profile.id,
        stripe,
        subscription,
      });

    if (existingStripeSubscription) {
      await syncBillingSubscriptionFromStripeSubscription(
        existingStripeSubscription,
        currentProfile.profile.id,
      );

      return NextResponse.json(
        {
          code: 'CHECKOUT_ACTIVATION_PENDING',
          message:
            'Un abonnement Stripe est déjà en cours d’activation pour ce compte. Actualisez la page Facturation dans quelques instants.',
        },
        { status: 409 },
      );
    }

    const serviceConsent = await createServiceConsent({
      customerId,
      noticeText: SERVICE_CONSENT_NOTICE,
      noticeVersion: SERVICE_CONSENT_NOTICE_VERSION,
      profileId: currentProfile.profile.id,
      termsHash: CURRENT_LEGAL_DOCUMENTS.subscriptionTermsHash,
      termsVersion: CURRENT_LEGAL_DOCUMENTS.subscriptionTermsVersion,
      userId: currentProfile.userId,
    });

    const session = await stripe.checkout.sessions.create({
      allow_promotion_codes: true,
      billing_address_collection: 'required',
      cancel_url: new URL(
        `${APP_ROUTES.settingsBilling}?checkout=cancelled`,
        request.url,
      ).toString(),
      client_reference_id: currentProfile.profile.id,
      customer: customerId,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      metadata: {
        billingInterval,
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
          billingInterval,
          profileId: currentProfile.profile.id,
          service_consent_id: serviceConsent.id,
          selectedPlan: body.plan,
          userId: currentProfile.userId,
        },
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    captureServerError(error, {
      event: 'billing.checkout_failed',
      operation: 'createStripeCheckoutSession',
      route: '/api/billing/checkout',
    });

    return NextResponse.json(
      { message: getCheckoutErrorMessage(error) },
      { status: 502 },
    );
  }
}

async function parseCheckoutRequestBody(request: Request) {
  const body = checkoutBodySchema.safeParse(
    await request.json().catch(() => null),
  );

  return body.success &&
    isPaidBillingPlan(body.data.plan) &&
    (!body.data.billingInterval || isBillingInterval(body.data.billingInterval))
    ? body.data
    : null;
}

/**
 * Checks the stored subscription, then the customer's history if it is stale.
 * Only a confirmed missing subscription is recoverable; other Stripe failures
 * must block checkout because the absence of an existing subscription is unknown.
 *
 * @param input Authenticated profile, local billing references and Stripe client.
 * @returns An owned open subscription that must prevent a new checkout, or null.
 * @throws When Stripe cannot reliably verify the customer's subscriptions.
 */
async function findExistingStripeSubscriptionForCheckout(input: {
  customerId: string;
  profileId: string;
  stripe: ReturnType<typeof getStripeClient>;
  subscription: Awaited<ReturnType<typeof findBillingSubscriptionByProfileId>>;
}) {
  if (input.subscription?.stripeSubscriptionId) {
    const stripeSubscription = await input.stripe.subscriptions
      .retrieve(input.subscription.stripeSubscriptionId)
      .catch((error: unknown) => {
        if (
          error instanceof Stripe.errors.StripeInvalidRequestError &&
          error.code === 'resource_missing' &&
          error.statusCode === 404
        ) {
          return null;
        }

        throw error;
      });

    if (
      stripeSubscription &&
      isOpenStripeSubscription(stripeSubscription) &&
      isStripeSubscriptionOwnedByProfile(stripeSubscription, input.profileId)
    ) {
      return stripeSubscription;
    }
  }

  return findLatestOpenStripeSubscriptionForCustomer(
    input.stripe,
    input.customerId,
    input.profileId,
  );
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

function getCheckoutErrorMessage(error: unknown) {
  const genericMessage =
    'Le paiement est temporairement indisponible. Réessayez dans quelques instants.';

  if (isProductionRuntime()) {
    return genericMessage;
  }

  if (!(error instanceof Error)) {
    return genericMessage;
  }

  if (error.message.includes('Stripe secret key is not configured')) {
    return 'La configuration Stripe est incomplète : clé secrète manquante.';
  }

  if (error.message.includes('LEGAL_AUDIT_SECRET is not configured')) {
    return 'La configuration légale est incomplète : secret d’audit manquant.';
  }

  if (error.message.includes('Stripe price is not configured')) {
    return 'La configuration Stripe est incomplète : prix du plan manquant.';
  }

  if (error.message.includes('No such price')) {
    return 'Le prix Stripe configuré est introuvable en mode test. Vérifiez le Price ID du plan.';
  }

  if (error.message.includes('Invalid API Key')) {
    return 'La clé Stripe configurée est invalide pour cet environnement.';
  }

  return genericMessage;
}

function isProductionRuntime() {
  return (
    getRuntimeEnvValue('VERCEL_ENV') === 'production' ||
    getRuntimeEnvValue('NODE_ENV') === 'production'
  );
}

function getRuntimeEnvValue(key: string) {
  const runtimeEnv = Reflect.get(process, 'env') as Record<
    string,
    string | undefined
  >;
  return runtimeEnv[key];
}
