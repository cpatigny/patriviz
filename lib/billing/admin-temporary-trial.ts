/**
 * @fileoverview Owner-only helper for granting temporary Stripe trial subscriptions.
 */

import 'server-only';

import type Stripe from 'stripe';
import {
  BillingPlan as PrismaBillingPlan,
  BillingSubscriptionStatus,
} from '@/lib/generated/prisma/client';
import { getServerEnv, type ServerEnv } from '@/lib/config/server-env';
import { USER_STATUSES } from '@/lib/constants/auth';
import { prisma } from '@/lib/prisma';
import { captureServerError } from '@/lib/observability/server-error-tracking';

import {
  createAdminBillingOperation,
  hasPendingAdminDeleteBillingOperation,
  updateAdminBillingOperation,
  type AdminBillingOperationSummary,
} from './admin-billing-operation-repository';
import {
  BILLING_INTERVALS,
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

export const GRANT_TEMPORARY_TRIAL_ERRORS = {
  alreadyPaid: 'ALREADY_PAID',
  configurationMissing: 'CONFIGURATION_MISSING',
  deletedOrDisabled: 'DELETED_OR_DISABLED',
  existingStripePaymentMethod: 'EXISTING_STRIPE_PAYMENT_METHOD',
  existingStripeSubscription: 'EXISTING_STRIPE_SUBSCRIPTION',
  localBillingInconsistent: 'LOCAL_BILLING_INCONSISTENT',
  notFound: 'NOT_FOUND',
  pendingDeletion: 'PENDING_DELETION',
  stripeFailure: 'STRIPE_FAILURE',
  syncFailure: 'SYNC_FAILURE',
} as const;

type GrantTemporaryTrialInput = {
  adminUserId: string;
  internalNote: string;
  plan: PaidBillingPlan;
  trialDays: number;
  userId: string;
};

type GrantTemporaryTrialResult =
  | { ok: true }
  | {
      code:
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.alreadyPaid
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.configurationMissing
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.deletedOrDisabled
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.existingStripePaymentMethod
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.existingStripeSubscription
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.localBillingInconsistent
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.notFound
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.pendingDeletion
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.stripeFailure
        | typeof GRANT_TEMPORARY_TRIAL_ERRORS.syncFailure;
      ok: false;
    };

type TrialBillingTarget = NonNullable<
  Awaited<ReturnType<typeof findTrialBillingTarget>>
>;

const LOCAL_OPEN_SUBSCRIPTION_STATUSES = new Set<BillingSubscriptionStatus>([
  BillingSubscriptionStatus.ACTIVE,
  BillingSubscriptionStatus.INCOMPLETE,
  BillingSubscriptionStatus.PAST_DUE,
  BillingSubscriptionStatus.PAUSED,
  BillingSubscriptionStatus.TRIALING,
  BillingSubscriptionStatus.UNPAID,
]);

const TERMINAL_STRIPE_SUBSCRIPTION_STATUSES =
  new Set<Stripe.Subscription.Status>(['canceled', 'incomplete_expired']);

/**
 * Grants one target user a temporary monthly Stripe trial without Checkout.
 *
 * @param input Target persisted user, paid plan, trial length, and audit note.
 * @returns Success or a stable error code for admin UI copy.
 */
export async function grantTemporaryTrialToUser(
  input: GrantTemporaryTrialInput,
): Promise<GrantTemporaryTrialResult> {
  const env = getServerEnv();
  const priceId = getGrantTemporaryTrialPriceId(input.plan, env);

  if (!priceId) {
    return {
      code: GRANT_TEMPORARY_TRIAL_ERRORS.configurationMissing,
      ok: false,
    };
  }

  const eligibility = await findEligibleTrialGrantTarget(input.userId);

  if (!eligibility.ok) {
    return eligibility;
  }

  const { existingSubscription, target } = eligibility;

  let operation: AdminBillingOperationSummary | null = null;

  try {
    operation = await createAdminBillingOperation({
      action: 'GRANT_TEMPORARY_TRIAL',
      adminUserId: input.adminUserId,
      internalNote: input.internalNote,
      refundPolicy: 'NOT_APPLICABLE',
      targetProfileId: target.profile.id,
      targetUserId: target.id,
    });
    const stripe = getStripeClient();
    const stripeCustomerId =
      existingSubscription?.stripeCustomerId ??
      (await createStripeCustomerForTrialTarget({ operation, stripe, target }));

    await validateNoOpenStripeSubscription({
      existingSubscription,
      stripe,
      stripeCustomerId,
    });

    if (existingSubscription?.stripeCustomerId) {
      await validateExistingStripeCustomerHasNoPaymentMethod({
        stripe,
        stripeCustomerId,
      });
    }

    await persistStripeCustomerIdIfNeeded({
      existingSubscription,
      profileId: target.profile.id,
      stripeCustomerId,
    });

    const grantResult = await createAndSyncTrialStripeSubscription({
      operation,
      plan: input.plan,
      priceId,
      stripe,
      stripeCustomerId,
      target,
      trialDays: input.trialDays,
    });

    if (grantResult.syncedPlan !== input.plan) {
      await updateAdminBillingOperation(operation.id, {
        errorCode: GRANT_TEMPORARY_TRIAL_ERRORS.syncFailure,
        errorMessage:
          'Stripe subscription sync did not grant the requested trial plan.',
        status: 'FAILED',
      });

      return { code: GRANT_TEMPORARY_TRIAL_ERRORS.syncFailure, ok: false };
    }

    await updateAdminBillingOperation(operation.id, {
      status: 'COMPLETED',
      stripeCustomerId,
      stripeSubscriptionId: grantResult.stripeSubscriptionId,
    });

    return { ok: true };
  } catch (error) {
    const code = getGrantTemporaryTrialFailureCode(error);

    captureServerError(error, {
      event: 'billing.admin_temporary_trial_failed',
      operation: 'grantTemporaryTrialToUser',
    });

    if (operation) {
      await updateAdminBillingOperation(operation.id, {
        errorCode: code,
        errorMessage:
          error instanceof Error ? error.message : 'Unknown Stripe failure.',
        status: 'FAILED',
      });
    }

    return { code, ok: false };
  }
}

function getGrantTemporaryTrialFailureCode(error: unknown) {
  if (error instanceof ExistingStripeSubscriptionError) {
    return GRANT_TEMPORARY_TRIAL_ERRORS.existingStripeSubscription;
  }

  if (error instanceof ExistingStripePaymentMethodError) {
    return GRANT_TEMPORARY_TRIAL_ERRORS.existingStripePaymentMethod;
  }

  if (error instanceof LocalBillingInconsistentError) {
    return GRANT_TEMPORARY_TRIAL_ERRORS.localBillingInconsistent;
  }

  return GRANT_TEMPORARY_TRIAL_ERRORS.stripeFailure;
}

async function validateExistingStripeCustomerHasNoPaymentMethod({
  stripe,
  stripeCustomerId,
}: {
  stripe: ReturnType<typeof getStripeClient>;
  stripeCustomerId: string;
}) {
  const customer = await stripe.customers.retrieve(stripeCustomerId);

  if ('deleted' in customer && customer.deleted) {
    throw new LocalBillingInconsistentError(
      'Local Stripe customer reference points to a deleted customer.',
    );
  }

  if (
    customer.invoice_settings.default_payment_method ||
    customer.default_source
  ) {
    throw new ExistingStripePaymentMethodError(
      'Stripe customer already has a default payment method.',
    );
  }

  const paymentMethods = await stripe.paymentMethods.list({
    customer: stripeCustomerId,
    limit: 1,
    type: 'card',
  });

  if (paymentMethods.data.length > 0) {
    throw new ExistingStripePaymentMethodError(
      'Stripe customer already has an attached card payment method.',
    );
  }
}

async function findTrialBillingTarget(userId: string) {
  return prisma.user.findFirst({
    select: {
      deletedAt: true,
      email: true,
      id: true,
      name: true,
      profile: {
        select: {
          deletedAt: true,
          id: true,
        },
      },
      status: true,
    },
    where: { id: userId },
  });
}

async function findEligibleTrialGrantTarget(userId: string): Promise<
  | {
      existingSubscription: Awaited<
        ReturnType<typeof findBillingSubscriptionByProfileId>
      >;
      ok: true;
      target: TrialBillingTarget;
    }
  | Exclude<GrantTemporaryTrialResult, { ok: true }>
> {
  const target = await findTrialBillingTarget(userId);

  if (!target) {
    return { code: GRANT_TEMPORARY_TRIAL_ERRORS.notFound, ok: false };
  }

  if (target.deletedAt || target.profile.deletedAt) {
    return { code: GRANT_TEMPORARY_TRIAL_ERRORS.deletedOrDisabled, ok: false };
  }

  if (target.status !== USER_STATUSES.active) {
    return { code: GRANT_TEMPORARY_TRIAL_ERRORS.deletedOrDisabled, ok: false };
  }

  if (await hasPendingAdminDeleteBillingOperation(target.id)) {
    return { code: GRANT_TEMPORARY_TRIAL_ERRORS.pendingDeletion, ok: false };
  }

  const existingSubscription = await findBillingSubscriptionByProfileId(
    target.profile.id,
  );

  if (hasOpenLocalBillingSubscription(existingSubscription)) {
    return { code: GRANT_TEMPORARY_TRIAL_ERRORS.alreadyPaid, ok: false };
  }

  if (hasInconsistentLocalBillingState(existingSubscription)) {
    return {
      code: GRANT_TEMPORARY_TRIAL_ERRORS.localBillingInconsistent,
      ok: false,
    };
  }

  return { existingSubscription, ok: true, target };
}

function getGrantTemporaryTrialPriceId(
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
    return getStripePriceIdForPlan(plan, env, BILLING_INTERVALS.monthly);
  } catch {
    return null;
  }
}

function hasOpenLocalBillingSubscription(
  subscription: Awaited<ReturnType<typeof findBillingSubscriptionByProfileId>>,
) {
  return (
    subscription !== null &&
    LOCAL_OPEN_SUBSCRIPTION_STATUSES.has(subscription.subscriptionStatus)
  );
}

function hasInconsistentLocalBillingState(
  subscription: Awaited<ReturnType<typeof findBillingSubscriptionByProfileId>>,
) {
  if (!subscription) {
    return false;
  }

  const hasPaidPlan = subscription.plan !== BILLING_PLANS.free;
  const hasOpenStatus = LOCAL_OPEN_SUBSCRIPTION_STATUSES.has(
    subscription.subscriptionStatus,
  );

  return (
    (hasPaidPlan && !subscription.stripeSubscriptionId) ||
    (Boolean(subscription.stripeSubscriptionId) &&
      !subscription.stripeCustomerId) ||
    (hasOpenStatus && subscription.plan === BILLING_PLANS.free)
  );
}

async function validateNoOpenStripeSubscription({
  existingSubscription,
  stripe,
  stripeCustomerId,
}: {
  existingSubscription: Awaited<
    ReturnType<typeof findBillingSubscriptionByProfileId>
  >;
  stripe: ReturnType<typeof getStripeClient>;
  stripeCustomerId: string;
}) {
  const subscriptions = await stripe.subscriptions.list({
    customer: stripeCustomerId,
    limit: 100,
    status: 'all',
  });

  if (subscriptions.has_more) {
    throw new ExistingStripeSubscriptionError(
      'Stripe customer has more subscriptions than can be safely reviewed.',
    );
  }

  const openSubscription = subscriptions.data.find(
    (subscription) =>
      !TERMINAL_STRIPE_SUBSCRIPTION_STATUSES.has(subscription.status),
  );

  if (openSubscription) {
    throw new ExistingStripeSubscriptionError(
      `Stripe customer already has a non-terminal subscription: ${openSubscription.id}.`,
    );
  }

  if (
    existingSubscription?.stripeSubscriptionId &&
    subscriptions.data.length > 0 &&
    !subscriptions.data.some(
      (subscription) =>
        subscription.id === existingSubscription.stripeSubscriptionId,
    )
  ) {
    throw new LocalBillingInconsistentError(
      'Local Stripe subscription reference is not attached to the customer.',
    );
  }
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

async function createStripeCustomerForTrialTarget({
  operation,
  stripe,
  target,
}: {
  operation: AdminBillingOperationSummary;
  stripe: ReturnType<typeof getStripeClient>;
  target: TrialBillingTarget;
}) {
  const customer = await stripe.customers.create(
    {
      metadata: {
        adminBillingOperationId: operation.id,
        profileId: target.profile.id,
        userId: target.id,
      },
      ...(target.email ? { email: target.email } : {}),
      ...(target.name ? { name: target.name } : {}),
    },
    { idempotencyKey: `${operation.idempotencyKey}:customer` },
  );

  return customer.id;
}

async function createAndSyncTrialStripeSubscription({
  operation,
  plan,
  priceId,
  stripe,
  stripeCustomerId,
  target,
  trialDays,
}: {
  operation: AdminBillingOperationSummary;
  plan: PaidBillingPlan;
  priceId: string;
  stripe: ReturnType<typeof getStripeClient>;
  stripeCustomerId: string;
  target: TrialBillingTarget;
  trialDays: number;
}) {
  const subscription = await stripe.subscriptions.create(
    {
      customer: stripeCustomerId,
      items: [{ price: priceId }],
      metadata: {
        adminBillingOperationId: operation.id,
        grantedBy: 'ADMIN_TEMPORARY_TRIAL',
        profileId: target.profile.id,
        selectedPlan: plan,
        trialDays: String(trialDays),
        userId: target.id,
      },
      payment_settings: {
        save_default_payment_method: 'on_subscription',
      },
      trial_period_days: trialDays,
      trial_settings: {
        end_behavior: {
          missing_payment_method: 'cancel',
        },
      },
    },
    { idempotencyKey: `${operation.idempotencyKey}:subscription` },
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

class ExistingStripeSubscriptionError extends Error {}

class ExistingStripePaymentMethodError extends Error {}

class LocalBillingInconsistentError extends Error {}
