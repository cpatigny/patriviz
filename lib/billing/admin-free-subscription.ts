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
import { captureServerError } from '@/lib/observability/server-error-tracking';

import {
  createAdminBillingOperation,
  updateAdminBillingOperation,
  type AdminBillingOperationSummary,
} from './admin-billing-operation-repository';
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
  adminUserId: string;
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

  let operation: AdminBillingOperationSummary | null = null;

  try {
    operation = await createAdminBillingOperation({
      action: 'GRANT_FREE_FOREVER',
      adminUserId: input.adminUserId,
      refundPolicy: 'NOT_APPLICABLE',
      targetProfileId: target.profile.id,
      targetUserId: target.id,
    });
    const stripe = getStripeClient();
    const stripeCustomerId =
      existingSubscription?.stripeCustomerId ??
      (await createStripeCustomerForTarget({ operation, stripe, target }));

    await persistStripeCustomerIdIfNeeded({
      existingSubscription,
      profileId: target.profile.id,
      stripeCustomerId,
    });

    const grantResult = await createAndSyncFreeStripeSubscription({
      couponId: env.STRIPE_FREE_FOREVER_COUPON_ID,
      operation,
      plan: input.plan,
      priceId,
      stripe,
      stripeCustomerId,
      target,
    });

    if (grantResult.syncedPlan !== input.plan) {
      await updateAdminBillingOperation(operation.id, {
        errorCode: GRANT_FREE_SUBSCRIPTION_ERRORS.syncFailure,
        errorMessage:
          'Stripe subscription sync did not grant the requested plan.',
        status: 'FAILED',
      });

      return { code: GRANT_FREE_SUBSCRIPTION_ERRORS.syncFailure, ok: false };
    }

    await updateAdminBillingOperation(operation.id, {
      status: 'COMPLETED',
      stripeCustomerId,
      stripeSubscriptionId: grantResult.stripeSubscriptionId,
    });

    return { ok: true };
  } catch (error) {
    captureServerError(error, {
      event: 'billing.admin_free_subscription_failed',
      operation: 'grantPermanentFreeSubscriptionToUser',
    });
    if (operation) {
      await updateAdminBillingOperation(operation.id, {
        errorCode: GRANT_FREE_SUBSCRIPTION_ERRORS.stripeFailure,
        errorMessage:
          error instanceof Error ? error.message : 'Unknown Stripe failure.',
        status: 'FAILED',
      });
    }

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
  env: Pick<
    ServerEnv,
    | 'STRIPE_ESSENTIAL_ANNUAL_PRICE_ID'
    | 'STRIPE_ESSENTIAL_PRICE_ID'
    | 'STRIPE_PRO_ANNUAL_PRICE_ID'
    | 'STRIPE_PRO_PRICE_ID'
  >,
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
  operation,
  stripe,
  target,
}: {
  operation: AdminBillingOperationSummary;
  stripe: ReturnType<typeof getStripeClient>;
  target: GrantableBillingTarget;
}) {
  const customerPayload = {
    metadata: {
      adminBillingOperationId: operation.id,
      profileId: target.profile.id,
      userId: target.id,
    },
    ...(target.email ? { email: target.email } : {}),
    ...(target.name ? { name: target.name } : {}),
  };
  const customer = await stripe.customers.create(customerPayload, {
    idempotencyKey: `${operation.idempotencyKey}:customer`,
  });

  return customer.id;
}

async function createAndSyncFreeStripeSubscription({
  couponId,
  operation,
  plan,
  priceId,
  stripe,
  stripeCustomerId,
  target,
}: {
  couponId: string;
  operation: AdminBillingOperationSummary;
  plan: PaidBillingPlan;
  priceId: string;
  stripe: ReturnType<typeof getStripeClient>;
  stripeCustomerId: string;
  target: GrantableBillingTarget;
}) {
  const subscription = await stripe.subscriptions.create(
    {
      customer: stripeCustomerId,
      discounts: [{ coupon: couponId }],
      items: [{ price: priceId }],
      metadata: {
        adminBillingOperationId: operation.id,
        grantedBy: 'ADMIN_FREE_FOREVER',
        profileId: target.profile.id,
        selectedPlan: plan,
        userId: target.id,
      },
    },
    {
      idempotencyKey: `${operation.idempotencyKey}:subscription`,
    },
  );
  await updateAdminBillingOperation(operation.id, {
    status: 'PENDING',
    stripeCustomerId,
    stripeSubscriptionId: subscription.id,
  });
  const synced = await syncBillingSubscriptionFromStripeSubscription(
    subscription,
    target.profile.id,
  );

  return {
    stripeSubscriptionId: subscription.id,
    syncedPlan: synced?.plan ?? null,
  };
}
