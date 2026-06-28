import { render, screen } from '@testing-library/react';

import { BILLING_PLANS } from '@/lib/billing/billing-plans';

import { CheckoutPlanSelector } from './checkout-plan-selector';

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({
    children,
    href,
    scroll,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    scroll?: boolean;
  }) => (
    <a
      data-scroll={scroll === false ? 'false' : undefined}
      href={href}
      {...props}
    >
      {children}
    </a>
  ),
}));

describe('CheckoutPlanSelector', () => {
  it('keeps plan selection primary and billing interval secondary', () => {
    render(
      <CheckoutPlanSelector
        selectedInterval="annual"
        selectedPlan={BILLING_PLANS.essential}
      />,
    );

    expect(screen.getByText('Choisissez votre formule')).toBeTruthy();
    expect(screen.getByText('Facturation')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: /Essentiel/u })
        .getAttribute('aria-current'),
    ).toBe('true');
    expect(
      screen.getByRole('link', { name: /Essentiel/u }).getAttribute('href'),
    ).toBe('/checkout/plan?interval=annual&plan=ESSENTIAL');
    expect(
      screen.getByRole('link', { name: /Pro/u }).getAttribute('href'),
    ).toBe('/checkout/plan?interval=annual&plan=PRO');
    expect(
      screen.getByRole('link', { name: /Pro/u }).getAttribute('data-scroll'),
    ).toBe('false');
    expect(
      screen
        .getByRole('link', { name: /Mensuel/u })
        .getAttribute('aria-current'),
    ).toBeNull();
    expect(
      screen
        .getByRole('link', { name: /Mensuel/u })
        .getAttribute('data-scroll'),
    ).toBe('false');
    expect(screen.queryByText('Sans engagement annuel')).toBeNull();
    expect(
      screen
        .getByRole('link', { name: /Annuel/u })
        .getAttribute('aria-current'),
    ).toBe('true');
    expect(
      screen.getByRole('link', { name: /Annuel Économisez 11,88 €/u }),
    ).toBeTruthy();
    expect(screen.queryByText(/48 € \/ an/u)).toBeNull();
    expect(screen.queryByText(/soit 4 € \/ mois/u)).toBeNull();
    expect(screen.queryByText(/≈/u)).toBeNull();
  });
});
