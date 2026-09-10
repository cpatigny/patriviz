/** @fileoverview Consent-scoped, atomic at-most-once profile acquisition claims. */
import 'server-only';

import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/lib/generated/prisma/client';
import { getJourneyMilestones, type JourneyMilestone } from './journey-policy';

const CLAIM_FIELDS = {
  signup_completed: 'signupClaimed',
  portfolio_activated: 'activationClaimed',
  subscription_paid: 'paymentClaimed',
} as const;

/**
 * Registers an actual Auth.js signup after current consent has been verified.
 * @param userId Persisted Auth.js user id; never emitted to analytics.
 * @param consentVersion Granted policy version and observation cycle from the sign-in cookie.
 * @returns Resolves after registration, preserving any existing journey.
 */
export async function recordNewUserJourney(
  userId: string,
  consentVersion: string,
): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
        status: 'ACTIVE',
        profile: { deletedAt: null },
      },
      select: { profileId: true },
    });
    if (!user) return;
    if (!(await lockActiveJourneyProfile(transaction, user.profileId))) return;
    await transaction.analyticsJourney.createMany({
      data: { profileId: user.profileId, consentVersion, signupPending: true },
      skipDuplicates: true,
    });
  });
}

/**
 * Creates a historical baseline then atomically claims eligible milestones.
 * The caller must validate current consent and session ownership first.
 * Claims are durable before delivery: a lost response can lose an event, but
 * concurrent tabs cannot deliver the same profile milestone twice.
 * @param profileId Authenticated profile scope, never accepted from a payload.
 * @param consentVersion Current granted analytics version and observation cycle.
 * @returns Newly claimed event names only.
 */
export async function claimJourneyMilestones(
  profileId: string,
  consentVersion: string,
): Promise<JourneyMilestone[]> {
  return prisma.$transaction(async (transaction) => {
    if (!(await lockActiveJourneyProfile(transaction, profileId))) return [];
    const facts = await readJourneyFacts(transaction, profileId);
    await transaction.analyticsJourney.createMany({
      data: {
        profileId,
        consentVersion,
        activationBaseline: facts.hasValuation,
        paymentBaseline: facts.paymentBaseline,
      },
      skipDuplicates: true,
    });
    // A new consent version or grant cycle starts a new observation baseline.
    // Claimed milestones remain claimed and signup is never reconstructed.
    await transaction.analyticsJourney.updateMany({
      where: { profileId, consentVersion: { not: consentVersion } },
      data: {
        consentVersion,
        signupPending: false,
        activationBaseline: facts.hasValuation,
        paymentBaseline: facts.paymentBaseline,
      },
    });
    const state = await transaction.analyticsJourney.findUniqueOrThrow({
      where: { profileId },
    });
    const events: JourneyMilestone[] = [];
    for (const event of getJourneyMilestones(state, facts)) {
      const field = CLAIM_FIELDS[event];
      const claim = await transaction.analyticsJourney.updateMany({
        where: { profileId, consentVersion, [field]: false },
        data: { [field]: true },
      });
      if (claim.count === 1) events.push(event);
    }
    return events;
  });
}

/** Serializes claims with profile deletion without modifying profile timestamps. */
async function lockActiveJourneyProfile(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  const profiles = await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "Profile" WHERE "id" = ${profileId} AND "deletedAt" IS NULL FOR UPDATE
  `;
  return profiles.length === 1;
}

async function readJourneyFacts(
  transaction: Prisma.TransactionClient,
  profileId: string,
) {
  const [valuation, subscription] = await Promise.all([
    transaction.portfolioValuationSnapshot.findFirst({
      where: {
        portfolioPosition: {
          isArchived: false,
          portfolioAccount: { profileId, isArchived: false },
        },
      },
      select: { id: true },
    }),
    transaction.billingSubscription.findUnique({
      where: { profileId },
      select: {
        firstPaidAt: true,
        stripeSubscriptionId: true,
        subscriptionStatus: true,
      },
    }),
  ]);
  return {
    hasValuation: Boolean(valuation),
    hasPayment: Boolean(subscription?.firstPaidAt),
    // Legacy Stripe subscriptions may have no invoice timestamp yet. Suppress
    // renewals only for statuses compatible with past payment. Trials,
    // incomplete subscriptions and manually granted plans stay eligible.
    paymentBaseline: Boolean(
      subscription?.firstPaidAt ||
      (subscription?.stripeSubscriptionId &&
        ['ACTIVE', 'PAST_DUE', 'UNPAID', 'CANCELED'].includes(
          subscription.subscriptionStatus,
        )),
    ),
  };
}
