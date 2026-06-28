/**
 * @fileoverview Opportunistic Stripe-to-local billing refresh helpers.
 */

import 'server-only';

import type Stripe from 'stripe';

import { getServerEnv } from '@/lib/config/server-env';

import {
  BILLING_PLANS,
  getIntervalForStripePriceId,
  getPlanForStripePriceId,
  type BillingInterval,
  type BillingPlan,
} from './billing-plans';
import { findBillingSubscriptionByProfileId } from './billing-repository';
import { getStripeClient } from './stripe';
import { findLatestOpenStripeSubscriptionForCustomer } from './stripe-subscription-lookup';
import { syncBillingSubscriptionFromStripeSubscription } from './stripe-sync';

export type ScheduledBillingPlanChange = {
  currentInterval: BillingInterval | null;
  currentPlan: BillingPlan;
  effectiveAt: Date;
  targetInterval: BillingInterval | null;
  targetPlan: BillingPlan;
};

export type BillingSubscriptionRefreshResult = {
  refreshed: boolean;
  scheduledPlanChange: ScheduledBillingPlanChange | null;
};

/**
 * Refreshes a profile subscription from Stripe when a subscription id is known
 * locally, or when a Stripe customer has an open subscription that has not been
 * persisted yet.
 *
 * This is intentionally best-effort for UI freshness: webhooks remain the
 * canonical async synchronization path, while billing settings can still show
 * recent portal changes such as scheduled cancellation immediately.
 *
 * @param profileId Profile identifier whose billing state should be refreshed.
 * @returns Refresh outcome and any scheduled plan change Stripe exposes.
 */
export async function refreshBillingSubscriptionFromStripeForProfile(
  profileId: string,
): Promise<BillingSubscriptionRefreshResult> {
  const subscription = await findBillingSubscriptionByProfileId(profileId);

  if (!subscription?.stripeSubscriptionId && !subscription?.stripeCustomerId) {
    return { refreshed: false, scheduledPlanChange: null };
  }

  try {
    const stripe = getStripeClient();
    const stripeCustomerId = subscription.stripeCustomerId;
    const stripeSubscription = subscription.stripeSubscriptionId
      ? await stripe.subscriptions.retrieve(subscription.stripeSubscriptionId)
      : stripeCustomerId
        ? await findLatestOpenStripeSubscriptionForCustomer(
            stripe,
            stripeCustomerId,
            profileId,
          )
        : null;

    if (!stripeSubscription) {
      return { refreshed: false, scheduledPlanChange: null };
    }

    await syncBillingSubscriptionFromStripeSubscription(
      stripeSubscription,
      profileId,
    );

    return {
      refreshed: true,
      scheduledPlanChange: await findScheduledPlanChange({
        currentInterval: getIntervalForStripePriceId(
          subscription.priceId,
          getServerEnv(),
        ),
        currentPlan: subscription.plan,
        schedule: stripeSubscription.schedule,
        stripe,
      }),
    };
  } catch {
    return { refreshed: false, scheduledPlanChange: null };
  }
}

async function findScheduledPlanChange({
  currentInterval,
  currentPlan,
  schedule,
  stripe,
}: {
  currentInterval: BillingInterval | null;
  currentPlan: BillingPlan;
  schedule: Stripe.SubscriptionSchedule | string | null;
  stripe: Stripe;
}): Promise<ScheduledBillingPlanChange | null> {
  const scheduleId = getStripeId(schedule);

  if (!scheduleId || currentPlan === BILLING_PLANS.free) {
    return null;
  }

  const subscriptionSchedule =
    typeof schedule === 'string'
      ? await stripe.subscriptionSchedules.retrieve(scheduleId)
      : schedule;

  if (!subscriptionSchedule) {
    return null;
  }

  const currentPhaseEnd = subscriptionSchedule.current_phase?.end_date;

  if (typeof currentPhaseEnd !== 'number') {
    return null;
  }

  const nextPhase = subscriptionSchedule.phases.find(
    (phase) => phase.start_date >= currentPhaseEnd,
  );
  const targetPlan = getPlanForStripePriceId(
    getSchedulePhasePriceId(nextPhase),
    getServerEnv(),
  );
  const targetInterval = getIntervalForStripePriceId(
    getSchedulePhasePriceId(nextPhase),
    getServerEnv(),
  );

  if (
    !targetPlan ||
    (targetPlan === currentPlan && targetInterval === currentInterval)
  ) {
    return null;
  }

  return {
    currentInterval,
    currentPlan,
    effectiveAt: new Date(currentPhaseEnd * 1000),
    targetInterval,
    targetPlan,
  };
}

function getSchedulePhasePriceId(
  phase: Stripe.SubscriptionSchedule.Phase | undefined,
) {
  const price = phase?.items[0]?.price;

  if (typeof price === 'string') {
    return price;
  }

  return price?.id ?? null;
}

function getStripeId(value: string | { id: string } | null) {
  if (typeof value === 'string') {
    return value;
  }

  return value?.id ?? null;
}
