import {
  BILLING_INTERVALS,
  BILLING_PLAN_ANNUAL_PRICES,
  BILLING_PLAN_MONTHLY_PRICES,
  BILLING_PLAN_QUOTAS,
  BILLING_PLANS,
  formatBillingPrice,
  getIntervalForStripePriceId,
  getPlanForStripePriceId,
  getStripePriceIdForPlan,
  isPaidBillingPlan,
} from './billing-plans';
import { PORTFOLIO_SAFETY_CAPS } from './portfolio-safety-caps';

const env = {
  STRIPE_ESSENTIAL_ANNUAL_PRICE_ID: 'price_essential_annual',
  STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
  STRIPE_PRO_ANNUAL_PRICE_ID: 'price_pro_annual',
  STRIPE_PRO_PRICE_ID: 'price_pro',
};

describe('billing plans', () => {
  it('maps paid plan enums to server-side Stripe Price IDs', () => {
    expect(getStripePriceIdForPlan(BILLING_PLANS.essential, env)).toBe(
      'price_essential',
    );
    expect(getStripePriceIdForPlan(BILLING_PLANS.pro, env)).toBe('price_pro');
    expect(
      getStripePriceIdForPlan(
        BILLING_PLANS.essential,
        env,
        BILLING_INTERVALS.annual,
      ),
    ).toBe('price_essential_annual');
    expect(
      getStripePriceIdForPlan(BILLING_PLANS.pro, env, BILLING_INTERVALS.annual),
    ).toBe('price_pro_annual');
  });

  it('maps allowed Stripe Price IDs back to local plans', () => {
    expect(getPlanForStripePriceId('price_essential', env)).toBe(
      BILLING_PLANS.essential,
    );
    expect(getPlanForStripePriceId('price_essential_annual', env)).toBe(
      BILLING_PLANS.essential,
    );
    expect(getPlanForStripePriceId('price_pro', env)).toBe(BILLING_PLANS.pro);
    expect(getPlanForStripePriceId('price_pro_annual', env)).toBe(
      BILLING_PLANS.pro,
    );
  });

  it('maps allowed Stripe Price IDs back to billing intervals', () => {
    expect(getIntervalForStripePriceId('price_essential', env)).toBe(
      BILLING_INTERVALS.monthly,
    );
    expect(getIntervalForStripePriceId('price_pro', env)).toBe(
      BILLING_INTERVALS.monthly,
    );
    expect(getIntervalForStripePriceId('price_essential_annual', env)).toBe(
      BILLING_INTERVALS.annual,
    );
    expect(getIntervalForStripePriceId('price_pro_annual', env)).toBe(
      BILLING_INTERVALS.annual,
    );
    expect(getIntervalForStripePriceId('price_attacker', env)).toBeNull();
  });

  it('defines monthly and annual public prices for each plan', () => {
    expect(BILLING_PLAN_MONTHLY_PRICES).toEqual({
      FREE: 0,
      ESSENTIAL: 4.99,
      PRO: 6.99,
    });
    expect(BILLING_PLAN_ANNUAL_PRICES).toEqual({
      FREE: 0,
      ESSENTIAL: 48,
      PRO: 69,
    });
    expect(formatBillingPrice(4.99)).toBe('4,99');
  });

  it('rejects arbitrary Stripe Price IDs and non-paid client values', () => {
    expect(getPlanForStripePriceId('price_attacker', env)).toBeNull();
    expect(isPaidBillingPlan(BILLING_PLANS.free)).toBe(false);
    expect(isPaidBillingPlan('price_essential')).toBe(false);
  });

  it('defines the public quota matrix for each plan', () => {
    expect(BILLING_PLAN_QUOTAS[BILLING_PLANS.free]).toEqual({
      portfolioAccountLimit: 1,
      portfolioImportsIncluded: false,
      positionLimit: 10,
      taxHistoryEntryLimit: 100,
      taxImportsIncluded: false,
      transactionLimit: 50,
      valuationLimit: 10,
    });
    expect(BILLING_PLAN_QUOTAS[BILLING_PLANS.essential]).toEqual({
      portfolioAccountLimit: 5,
      portfolioImportsIncluded: true,
      positionLimit: 500,
      taxHistoryEntryLimit: 1_000,
      taxImportsIncluded: true,
      transactionLimit: 5_000,
      valuationLimit: 10_000,
    });
    expect(BILLING_PLAN_QUOTAS[BILLING_PLANS.pro]).toEqual({
      portfolioAccountLimit: PORTFOLIO_SAFETY_CAPS.portfolioAccounts,
      portfolioImportsIncluded: true,
      positionLimit: PORTFOLIO_SAFETY_CAPS.positions,
      taxHistoryEntryLimit: PORTFOLIO_SAFETY_CAPS.taxHistoryEntries,
      taxImportsIncluded: true,
      transactionLimit: PORTFOLIO_SAFETY_CAPS.transactions,
      valuationLimit: PORTFOLIO_SAFETY_CAPS.valuations,
    });
  });
});
