import { render, screen } from '@testing-library/react';

import { BILLING_PLANS } from '@/lib/billing/billing-plans';

import { CheckoutPlanSelector } from './checkout-plan-selector';

describe('CheckoutPlanSelector', () => {
  it('marks the selected plan and links to both paid plans', () => {
    render(<CheckoutPlanSelector selectedPlan={BILLING_PLANS.essential} />);

    expect(
      screen
        .getByRole('link', { name: /Essentiel/u })
        .getAttribute('aria-current'),
    ).toBe('true');
    expect(
      screen.getByRole('link', { name: /Essentiel/u }).getAttribute('href'),
    ).toBe('/checkout/plan?plan=ESSENTIAL');
    expect(
      screen.getByRole('link', { name: /Pro/u }).getAttribute('href'),
    ).toBe('/checkout/plan?plan=PRO');
  });
});
