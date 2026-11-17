import {
  canCreatePortfolioAccount,
  canCreatePortfolioPositions,
  canCreatePortfolioTransactions,
  canCreateTaxHistoryEntries,
  canCreateValuations,
  getBillingEntitlements,
  getPrivateAppEntitlements,
} from './billing-entitlements';
import { BILLING_PLANS } from './billing-plans';
import { PORTFOLIO_SAFETY_CAPS } from './portfolio-safety-caps';

describe('private application entitlements', () => {
  it('grants Pro features and safety caps without paid status or a subscription', () => {
    expect(getPrivateAppEntitlements()).toMatchObject({
      accessPlan: 'PRO',
      hasPaidAccess: false,
      portfolioImportsIncluded: true,
      taxImportsIncluded: true,
      portfolioAccountLimit: PORTFOLIO_SAFETY_CAPS.portfolioAccounts,
    });
  });
});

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
      positionLimit: 500,
      taxHistoryEntryLimit: 1_000,
      taxImportsIncluded: true,
      transactionLimit: 5_000,
      valuationLimit: 10_000,
    });
    expect(
      getBillingEntitlements({
        plan: BILLING_PLANS.pro,
        subscriptionStatus: 'ACTIVE',
      }),
    ).toMatchObject({
      accessPlan: BILLING_PLANS.pro,
      portfolioImportsIncluded: true,
      portfolioAccountLimit: PORTFOLIO_SAFETY_CAPS.portfolioAccounts,
      positionLimit: PORTFOLIO_SAFETY_CAPS.positions,
      taxHistoryEntryLimit: PORTFOLIO_SAFETY_CAPS.taxHistoryEntries,
      taxImportsIncluded: true,
      transactionLimit: PORTFOLIO_SAFETY_CAPS.transactions,
      valuationLimit: PORTFOLIO_SAFETY_CAPS.valuations,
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

  it('treats pro quotas as high but bounded technical caps', () => {
    const pro = getBillingEntitlements({
      plan: BILLING_PLANS.pro,
      subscriptionStatus: 'ACTIVE',
    });

    expect(
      canCreatePortfolioAccount(
        pro,
        PORTFOLIO_SAFETY_CAPS.portfolioAccounts - 1,
      ),
    ).toBe(true);
    expect(
      canCreatePortfolioAccount(pro, PORTFOLIO_SAFETY_CAPS.portfolioAccounts),
    ).toBe(false);
    expect(canCreatePortfolioPositions(pro, 4_000, 500)).toBe(true);
    expect(
      canCreatePortfolioPositions(pro, PORTFOLIO_SAFETY_CAPS.positions, 1),
    ).toBe(false);
    expect(canCreatePortfolioTransactions(pro, 10_000, 500)).toBe(true);
    expect(
      canCreatePortfolioTransactions(
        pro,
        PORTFOLIO_SAFETY_CAPS.transactions,
        1,
      ),
    ).toBe(false);
    expect(canCreateTaxHistoryEntries(pro, 4_000, 500)).toBe(true);
    expect(
      canCreateTaxHistoryEntries(
        pro,
        PORTFOLIO_SAFETY_CAPS.taxHistoryEntries,
        1,
      ),
    ).toBe(false);
    expect(canCreateValuations(pro, 10_000, 500)).toBe(true);
    expect(canCreateValuations(pro, PORTFOLIO_SAFETY_CAPS.valuations, 1)).toBe(
      false,
    );
  });
});
