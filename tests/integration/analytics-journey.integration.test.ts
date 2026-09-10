/** @jest-environment node */
import '../../scripts/load-test-env.mjs';
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
jest.mock('server-only', () => ({}));
import { prisma } from '@/lib/prisma';
import {
  claimJourneyMilestones,
  recordNewUserJourney,
} from '@/lib/analytics/journey-repository';
import { ANALYTICS_CONSENT_VERSION } from '@/lib/analytics/consent';
import {
  recordBillingFirstPaymentInTransaction,
  upsertBillingSubscription,
} from '@/lib/billing/billing-repository';
import {
  disconnectTestDb,
  resetTestAuthState,
  seedUser,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioValuationSnapshot,
} from '../support/test-auth-db';

describe('durable consented profile milestones', () => {
  beforeEach(resetTestAuthState);
  afterAll(async () => {
    await prisma.$disconnect();
    await disconnectTestDb();
  });

  it('claims a true signup at most once across concurrent tabs and repeat logins', async () => {
    const user = await seedUser({ email: 'journey@example.test' });
    await recordNewUserJourney(user.id, ANALYTICS_CONSENT_VERSION);
    const claims = await Promise.all(
      Array.from({ length: 4 }, () =>
        claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
      ),
    );
    expect(claims.flat()).toEqual(['signup_completed']);
    await recordNewUserJourney(user.id, ANALYTICS_CONSENT_VERSION);
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
  });

  it('baselines historical data but observes a later first valuation on an empty profile', async () => {
    const historical = await seedUser({ email: 'historical@example.test' });
    await addValuation(historical.profileId);
    expect(
      await claimJourneyMilestones(
        historical.profileId,
        ANALYTICS_CONSENT_VERSION,
      ),
    ).toEqual([]);
    const empty = await seedUser({ email: 'empty@example.test' });
    expect(
      await claimJourneyMilestones(empty.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
    await addValuation(empty.profileId);
    expect(
      await claimJourneyMilestones(empty.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual(['portfolio_activated']);
    expect(
      await claimJourneyMilestones(empty.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
  });

  it('does not use another profile or archived-account valuations as activation', async () => {
    const owner = await seedUser({ email: 'owner-journey@example.test' });
    const other = await seedUser({ email: 'other-journey@example.test' });
    await claimJourneyMilestones(owner.profileId, ANALYTICS_CONSENT_VERSION);
    await addValuation(other.profileId);
    await addValuation(owner.profileId, true);
    expect(
      await claimJourneyMilestones(owner.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
  });

  it('does not count trial or active-plan access as payment and keeps earliest payment through updates', async () => {
    const user = await seedUser({ email: 'paid-journey@example.test' });
    await recordNewUserJourney(user.id, ANALYTICS_CONSENT_VERSION);
    await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION);
    await upsertBillingSubscription({
      profileId: user.profileId,
      plan: 'PRO',
      subscriptionStatus: 'TRIALING',
    });
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
    await upsertBillingSubscription({
      profileId: user.profileId,
      plan: 'PRO',
      subscriptionStatus: 'ACTIVE',
    });
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
    const first = new Date('2026-06-01T00:00:00Z');
    const earlier = new Date('2026-05-01T00:00:00Z');
    await prisma.$transaction(async (transaction) => {
      expect(
        await recordBillingFirstPaymentInTransaction(transaction, {
          profileId: user.profileId,
          paidAt: first,
        }),
      ).toBe(true);
      expect(
        await recordBillingFirstPaymentInTransaction(transaction, {
          profileId: user.profileId,
          paidAt: first,
        }),
      ).toBe(false);
      expect(
        await recordBillingFirstPaymentInTransaction(transaction, {
          profileId: user.profileId,
          paidAt: earlier,
        }),
      ).toBe(true);
    });
    await upsertBillingSubscription({
      profileId: user.profileId,
      plan: 'FREE',
      subscriptionStatus: 'CANCELED',
    });
    expect(
      (
        await prisma.billingSubscription.findUniqueOrThrow({
          where: { profileId: user.profileId },
        })
      ).firstPaidAt,
    ).toEqual(earlier);
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual(['subscription_paid']);
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
  });

  it('suppresses renewals on legacy subscribers that consent after subscribing', async () => {
    const user = await seedUser({ email: 'legacy-paid@example.test' });
    await upsertBillingSubscription({
      profileId: user.profileId,
      plan: 'PRO',
      subscriptionStatus: 'ACTIVE',
      stripeSubscriptionId: 'sub_legacy',
    });
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
    await prisma.$transaction((transaction) =>
      recordBillingFirstPaymentInTransaction(transaction, {
        profileId: user.profileId,
        paidAt: new Date(),
      }),
    );
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
  });

  it('rebaselines after consent version changes and refuses deleted profiles', async () => {
    const user = await seedUser({ email: 'reconsent@example.test' });
    await recordNewUserJourney(user.id, 'older-consent');
    await addValuation(user.profileId);
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
    await prisma.profile.update({
      where: { id: user.profileId },
      data: { deletedAt: new Date() },
    });
    await prisma.analyticsJourney.deleteMany({
      where: { profileId: user.profileId },
    });
    await recordNewUserJourney(user.id, ANALYTICS_CONSENT_VERSION);
    expect(
      await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
    ).toEqual([]);
    expect(
      await prisma.analyticsJourney.count({
        where: { profileId: user.profileId },
      }),
    ).toBe(0);
  });

  it('rebaselines valuations and payment after a new grant within the same consent version', async () => {
    const user = await seedUser({ email: 'consent-cycle@example.test' });
    const firstScope = `${ANALYTICS_CONSENT_VERSION}:a39fc6d8-0045-4810-9bcd-082a1ee50d27`;
    const secondScope = `${ANALYTICS_CONSENT_VERSION}:b39fc6d8-0045-4810-9bcd-082a1ee50d27`;
    await recordNewUserJourney(user.id, firstScope);
    expect(await claimJourneyMilestones(user.profileId, firstScope)).toEqual([
      'signup_completed',
    ]);
    // Portfolio and billing can change while analytics is refused; no analytics call occurs then.
    await addValuation(user.profileId);
    await upsertBillingSubscription({
      profileId: user.profileId,
      plan: 'PRO',
      subscriptionStatus: 'ACTIVE',
    });
    await prisma.$transaction((transaction) =>
      recordBillingFirstPaymentInTransaction(transaction, {
        profileId: user.profileId,
        paidAt: new Date(),
      }),
    );
    expect(await claimJourneyMilestones(user.profileId, secondScope)).toEqual(
      [],
    );
    const state = await prisma.analyticsJourney.findUniqueOrThrow({
      where: { profileId: user.profileId },
    });
    expect(state).toMatchObject({
      signupClaimed: true,
      activationBaseline: true,
      paymentBaseline: true,
      consentVersion: secondScope,
    });
  });

  it.each([
    'TRIALING',
    'INCOMPLETE',
    'INCOMPLETE_EXPIRED',
    'PAUSED',
    'NONE',
    'gift',
  ] as const)(
    'keeps first payment eligible when consent starts during unpaid %s access',
    async (status) => {
      const user = await seedUser({ email: `unpaid-${status}@example.test` });
      await upsertBillingSubscription({
        profileId: user.profileId,
        plan: 'PRO',
        subscriptionStatus: status === 'gift' ? 'ACTIVE' : status,
        ...(status === 'gift' ? {} : { stripeSubscriptionId: `sub_${status}` }),
      });
      expect(
        await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
      ).toEqual([]);
      await prisma.$transaction((transaction) =>
        recordBillingFirstPaymentInTransaction(transaction, {
          profileId: user.profileId,
          paidAt: new Date(),
        }),
      );
      expect(
        await claimJourneyMilestones(user.profileId, ANALYTICS_CONSENT_VERSION),
      ).toEqual(['subscription_paid']);
    },
  );
});

async function addValuation(profileId: string, isArchived = false) {
  const account = await seedPortfolioAccount({
    profileId,
    name: 'Compte test',
    kind: 'PEA',
    isArchived,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Support test',
    assetType: 'ETF',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    value: '100.00',
    valuedAt: new Date('2026-06-01'),
  });
}
