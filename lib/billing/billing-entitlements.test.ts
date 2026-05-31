import {
  canCreatePortfolioAccount,
  canCreatePortfolioPositions,
  canCreatePortfolioTransactions,
  canCreateTaxHistoryEntries,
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
      positionLimit: 10,
      taxHistoryEntryLimit: 100,
      taxImportsIncluded: false,
      transactionLimit: 50,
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
      positionLimit: null,
      taxHistoryEntryLimit: null,
      taxImportsIncluded: true,
      transactionLimit: null,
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
      positionLimit: null,
      taxHistoryEntryLimit: null,
      taxImportsIncluded: true,
      transactionLimit: null,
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

  it('checks free creation limits', () => {
    const free = getBillingEntitlements(null);

    expect(canCreatePortfolioAccount(free, 0)).toBe(true);
    expect(canCreatePortfolioAccount(free, 1)).toBe(false);
    expect(canCreatePortfolioPositions(free, 9, 1)).toBe(true);
    expect(canCreatePortfolioPositions(free, 10, 1)).toBe(false);
    expect(canCreatePortfolioTransactions(free, 49, 1)).toBe(true);
    expect(canCreatePortfolioTransactions(free, 49, 2)).toBe(false);
    expect(canCreateTaxHistoryEntries(free, 99, 1)).toBe(true);
    expect(canCreateTaxHistoryEntries(free, 100, 1)).toBe(false);
    expect(canCreateValuations(free, 9, 1)).toBe(true);
    expect(canCreateValuations(free, 10, 1)).toBe(false);
  });

  it('treats unlimited pro quotas as always creatable', () => {
    const pro = getBillingEntitlements({
      plan: BILLING_PLANS.pro,
      subscriptionStatus: 'ACTIVE',
    });

    expect(canCreatePortfolioAccount(pro, 100)).toBe(true);
    expect(canCreatePortfolioPositions(pro, 10_000, 500)).toBe(true);
    expect(canCreatePortfolioTransactions(pro, 10_000, 500)).toBe(true);
    expect(canCreateTaxHistoryEntries(pro, 10_000, 500)).toBe(true);
    expect(canCreateValuations(pro, 10_000, 500)).toBe(true);
  });
});
