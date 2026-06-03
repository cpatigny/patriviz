/**
 * @fileoverview Owner-only helper for granting permanent free Stripe subscriptions.
 */

import 'server-only';

import {
  BillingPlan as PrismaBillingPlan,
  BillingSubscriptionStatus,
} from '@/lib/generated/prisma/client';
import { getServerEnv, type ServerEnv } from '@/lib/config/server-env';
import { prisma } from '@/lib/prisma';

import {
  BILLING_PLANS,
  getStripePriceIdForPlan,
  type PaidBillingPlan,
} from './billing-plans';
import {
  findBillingSubscriptionByProfileId,
  upsertBillingSubscription,
} from './billing-repository';
import { getStripeClient } from './stripe';
import { syncBillingSubscriptionFromStripeSubscription } from './stripe-sync';

export const GRANT_FREE_SUBSCRIPTION_ERRORS = {
  alreadyPaid: 'ALREADY_PAID',
  configurationMissing: 'CONFIGURATION_MISSING',
  notFound: 'NOT_FOUND',
  stripeFailure: 'STRIPE_FAILURE',
  syncFailure: 'SYNC_FAILURE',
} as const;

type GrantFreeSubscriptionInput = {
  plan: PaidBillingPlan;
  userId: string;
};

type GrantFreeSubscriptionResult =
  | { ok: true }
  | {
      code:
        | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.alreadyPaid
        | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.configurationMissing
        | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.notFound
        | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.stripeFailure
        | typeof GRANT_FREE_SUBSCRIPTION_ERRORS.syncFailure;
      ok: false;
    };

type GrantableBillingTarget = NonNullable<
  Awaited<ReturnType<typeof findGrantableBillingTarget>>
>;

const ACTIVE_PAID_SUBSCRIPTION_STATUSES = new Set<BillingSubscriptionStatus>([
  BillingSubscriptionStatus.ACTIVE,
  BillingSubscriptionStatus.PAST_DUE,
  BillingSubscriptionStatus.TRIALING,
]);

/**
 * Grants one target user a permanent 100%-discounted Stripe subscription.
 *
 * @param input Target persisted user and paid plan to grant.
 * @returns Success or a stable error code for admin UI copy.
 */
export async function grantPermanentFreeSubscriptionToUser(
  input: GrantFreeSubscriptionInput,
): Promise<GrantFreeSubscriptionResult> {
  const env = getServerEnv();
  const priceId = getGrantFreeSubscriptionPriceId(input.plan, env);

  if (!env.STRIPE_FREE_FOREVER_COUPON_ID || !priceId) {
    return {
      code: GRANT_FREE_SUBSCRIPTION_ERRORS.configurationMissing,
      ok: false,
    };
  }

  const target = await findGrantableBillingTarget(input.userId);

  if (!target) {
    return { code: GRANT_FREE_SUBSCRIPTION_ERRORS.notFound, ok: false };
  }

  const existingSubscription = await findBillingSubscriptionByProfileId(
    target.profile.id,
  );

  if (hasActivePaidSubscription(existingSubscription)) {
    return { code: GRANT_FREE_SUBSCRIPTION_ERRORS.alreadyPaid, ok: false };
  }

  try {
    const stripe = getStripeClient();
    const stripeCustomerId =
      existingSubscription?.stripeCustomerId ??
      (await createStripeCustomerForTarget({ stripe, target }));

    await persistStripeCustomerIdIfNeeded({
      existingSubscription,
      profileId: target.profile.id,
      stripeCustomerId,
    });

    const syncedPlan = await createAndSyncFreeStripeSubscription({
      couponId: env.STRIPE_FREE_FOREVER_COUPON_ID,
      plan: input.plan,
      priceId,
      stripe,
      stripeCustomerId,
      target,
    });

    return syncedPlan === input.plan
      ? { ok: true }
      : { code: GRANT_FREE_SUBSCRIPTION_ERRORS.syncFailure, ok: false };
  } catch (error) {
    console.error('Unable to grant permanent free Stripe subscription.', error);

    return { code: GRANT_FREE_SUBSCRIPTION_ERRORS.stripeFailure, ok: false };
  }
}

async function findGrantableBillingTarget(userId: string) {
  return prisma.user.findFirst({
    select: {
      email: true,
      id: true,
      name: true,
      profile: {
        select: {
          id: true,
        },
      },
    },
    where: {
      deletedAt: null,
      id: userId,
    },
  });
}

function getGrantFreeSubscriptionPriceId(
  plan: PaidBillingPlan,
  env: Pick<ServerEnv, 'STRIPE_ESSENTIAL_PRICE_ID' | 'STRIPE_PRO_PRICE_ID'>,
) {
  try {
    return getStripePriceIdForPlan(plan, env);
  } catch {
    return null;
  }
}

function hasActivePaidSubscription(
  subscription: Awaited<ReturnType<typeof findBillingSubscriptionByProfileId>>,
) {
  return (
    subscription?.plan !== undefined &&
    subscription.plan !== BILLING_PLANS.free &&
    ACTIVE_PAID_SUBSCRIPTION_STATUSES.has(subscription.subscriptionStatus)
  );
}

async function persistStripeCustomerIdIfNeeded({
  existingSubscription,
  profileId,
  stripeCustomerId,
}: {
  existingSubscription: Awaited<
    ReturnType<typeof findBillingSubscriptionByProfileId>
  >;
  profileId: string;
  stripeCustomerId: string;
}) {
  if (existingSubscription?.stripeCustomerId) {
    return;
  }

  await upsertBillingSubscription({
    plan: existingSubscription?.plan ?? PrismaBillingPlan.FREE,
    profileId,
    stripeCustomerId,
    subscriptionStatus:
      existingSubscription?.subscriptionStatus ??
      BillingSubscriptionStatus.NONE,
  });
}

async function createStripeCustomerForTarget({
  stripe,
  target,
}: {
  stripe: ReturnType<typeof getStripeClient>;
  target: GrantableBillingTarget;
}) {
  const customerPayload = {
    metadata: {
      profileId: target.profile.id,
      userId: target.id,
    },
    ...(target.email ? { email: target.email } : {}),
    ...(target.name ? { name: target.name } : {}),
  };
  const customer = await stripe.customers.create(customerPayload);

  return customer.id;
}

async function createAndSyncFreeStripeSubscription({
  couponId,
  plan,
  priceId,
  stripe,
  stripeCustomerId,
  target,
}: {
  couponId: string;
  plan: PaidBillingPlan;
  priceId: string;
  stripe: ReturnType<typeof getStripeClient>;
  stripeCustomerId: string;
  target: GrantableBillingTarget;
}) {
  const subscription = await stripe.subscriptions.create({
    customer: stripeCustomerId,
    discounts: [{ coupon: couponId }],
    items: [{ price: priceId }],
    metadata: {
      grantedBy: 'ADMIN_FREE_FOREVER',
      profileId: target.profile.id,
      selectedPlan: plan,
      userId: target.id,
    },
  });
  const synced = await syncBillingSubscriptionFromStripeSubscription(
    subscription,
    target.profile.id,
  );

  return synced?.plan ?? null;
}
