import {
  BILLING_PLANS,
  getPlanForStripePriceId,
  getStripePriceIdForPlan,
  isPaidBillingPlan,
} from './billing-plans';

const env = {
  STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
  STRIPE_PRO_PRICE_ID: 'price_pro',
};

describe('billing plans', () => {
  it('maps paid plan enums to server-side Stripe Price IDs', () => {
    expect(getStripePriceIdForPlan(BILLING_PLANS.essential, env)).toBe(
      'price_essential',
    );
    expect(getStripePriceIdForPlan(BILLING_PLANS.pro, env)).toBe('price_pro');
  });

  it('maps allowed Stripe Price IDs back to local plans', () => {
    expect(getPlanForStripePriceId('price_essential', env)).toBe(
      BILLING_PLANS.essential,
    );
    expect(getPlanForStripePriceId('price_pro', env)).toBe(BILLING_PLANS.pro);
  });

  it('rejects arbitrary Stripe Price IDs and non-paid client values', () => {
    expect(getPlanForStripePriceId('price_attacker', env)).toBeNull();
    expect(isPaidBillingPlan(BILLING_PLANS.free)).toBe(false);
    expect(isPaidBillingPlan('price_essential')).toBe(false);
  });
});
