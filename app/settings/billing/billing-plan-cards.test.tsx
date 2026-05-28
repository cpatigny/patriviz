import { render, screen } from '@testing-library/react';

import { BILLING_PLANS } from '@/lib/billing/billing-plans';

import { BillingPlanCards } from './billing-plan-cards';

describe('BillingPlanCards', () => {
  it('highlights the free plan and links paid plans to checkout for new customers', () => {
    render(
      <BillingPlanCards
        currentPlan={BILLING_PLANS.free}
        hasPaidAccess={false}
        hasStripeCustomer={false}
      />,
    );

    expect(screen.getByText('Gratuit')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Plan actuel' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      screen
        .getByRole('link', { name: 'Choisir Essentiel' })
        .getAttribute('href'),
    ).toBe('/checkout/plan?plan=ESSENTIAL');
    expect(
      screen.getByRole('link', { name: 'Choisir Pro' }).getAttribute('href'),
    ).toBe('/checkout/plan?plan=PRO');
  });

  it('still sends free users with a Stripe customer to checkout', () => {
    render(
      <BillingPlanCards
        currentPlan={BILLING_PLANS.free}
        hasPaidAccess={false}
        hasStripeCustomer={true}
      />,
    );

    expect(
      screen
        .getByRole('link', { name: 'Choisir Essentiel' })
        .getAttribute('href'),
    ).toBe('/checkout/plan?plan=ESSENTIAL');
    expect(
      screen.queryByRole('button', { name: 'Changer dans Stripe' }),
    ).toBeNull();
  });

  it('uses the Stripe portal for subscribed customers changing plans', () => {
    render(
      <BillingPlanCards
        currentPlan={BILLING_PLANS.pro}
        hasPaidAccess={true}
        hasStripeCustomer={true}
      />,
    );

    expect(screen.getAllByText('Actuel')).toHaveLength(1);
    expect(
      (screen.getByRole('button', { name: 'Plan actuel' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      screen.getAllByRole('button', { name: 'Changer dans Stripe' }).length,
    ).toBeGreaterThan(0);
  });
});
