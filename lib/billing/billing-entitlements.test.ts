import {
  canCreatePortfolioAccount,
  canCreateValuations,
  getBillingEntitlements,
} from './billing-entitlements';
import { BILLING_PLANS } from './billing-plans';

describe('billing entitlements', () => {
  it('applies free, essential, and pro quotas', () => {
    expect(getBillingEntitlements(null)).toMatchObject({
      accessPlan: BILLING_PLANS.free,
      portfolioImportsIncluded: false,
      portfolioAccountLimit: 1,
      valuationLimit: 10,
    });
    expect(
      getBillingEntitlements({
        plan: BILLING_PLANS.essential,
        subscriptionStatus: 'ACTIVE',
      }),
    ).toMatchObject({
      accessPlan: BILLING_PLANS.essential,
      portfolioImportsIncluded: true,
      portfolioAccountLimit: 5,
      valuationLimit: 500,
    });
    expect(
      getBillingEntitlements({
        plan: BILLING_PLANS.pro,
        subscriptionStatus: 'ACTIVE',
      }),
    ).toMatchObject({
      accessPlan: BILLING_PLANS.pro,
      portfolioImportsIncluded: true,
      portfolioAccountLimit: null,
      valuationLimit: null,
    });
  });

  it('keeps paid access while Stripe reports past_due', () => {
    expect(
      getBillingEntitlements({
        plan: BILLING_PLANS.pro,
        subscriptionStatus: 'PAST_DUE',
      }),
    ).toMatchObject({
      accessPlan: BILLING_PLANS.pro,
      hasPaidAccess: true,
      isPaymentPastDue: true,
    });
  });

  it('falls back to free for terminal or non-active statuses', () => {
    for (const subscriptionStatus of [
      'UNPAID',
      'CANCELED',
      'INCOMPLETE_EXPIRED',
      'PAUSED',
    ] as const) {
      expect(
        getBillingEntitlements({
          plan: BILLING_PLANS.pro,
          subscriptionStatus,
        }),
      ).toMatchObject({
        accessPlan: BILLING_PLANS.free,
        hasPaidAccess: false,
      });
    }
  });

  it('checks account and valuation creation limits', () => {
    const free = getBillingEntitlements(null);
    const pro = getBillingEntitlements({
      plan: BILLING_PLANS.pro,
      subscriptionStatus: 'ACTIVE',
    });

    expect(canCreatePortfolioAccount(free, 0)).toBe(true);
    expect(canCreatePortfolioAccount(free, 1)).toBe(false);
    expect(canCreateValuations(free, 9, 1)).toBe(true);
    expect(canCreateValuations(free, 10, 1)).toBe(false);
    expect(canCreatePortfolioAccount(pro, 100)).toBe(true);
    expect(canCreateValuations(pro, 10_000, 500)).toBe(true);
  });
});
