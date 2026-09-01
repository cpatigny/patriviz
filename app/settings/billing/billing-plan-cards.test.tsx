import { beforeEach, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { BILLING_INTERVALS, BILLING_PLANS } from '@/lib/billing/billing-plans';

import { BillingPlanCards } from './billing-plan-cards';

const fetchMock = jest.fn<typeof fetch>();

describe('BillingPlanCards', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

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
    ).toBe('/checkout/plan?plan=ESSENTIAL&interval=annual');
    expect(
      screen.getByRole('link', { name: 'Choisir Pro' }).getAttribute('href'),
    ).toBe('/checkout/plan?plan=PRO&interval=annual');
    expect(
      screen.getAllByText(/Jusqu’à 5\s?000 supports/u).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('ou 48 € / an')).toBeTruthy();
    expect(screen.getByText('soit 4 € / mois')).toBeTruthy();
    expect(screen.getByText('ou 69 € / an')).toBeTruthy();
    expect(screen.getByText('soit 5,75 € / mois')).toBeTruthy();
    expect(screen.getByText('Jusqu’à 100 comptes suivis')).toBeTruthy();
    expect(
      screen.getByRole('listitem', {
        name: 'Non inclus : Imports CSV',
      }),
    ).toBeTruthy();
    expect(
      screen.queryByText(new RegExp(['illi', 'mit'].join(''), 'i')),
    ).toBeNull();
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
    ).toBe('/checkout/plan?plan=ESSENTIAL&interval=annual');
    expect(
      screen.queryByRole('button', { name: 'Changer dans Stripe' }),
    ).toBeNull();
  });

  it('blocks paid plan checkout while Stripe activation is pending', () => {
    render(
      <BillingPlanCards
        currentPlan={BILLING_PLANS.free}
        hasPaidAccess={false}
        hasStripeCustomer={true}
        isCheckoutActivationPending={true}
      />,
    );

    expect(
      screen.queryByRole('link', { name: 'Choisir Essentiel' }),
    ).toBeNull();
    expect(screen.queryByRole('link', { name: 'Choisir Pro' })).toBeNull();
    expect(
      screen.getAllByRole('button', { name: 'Activation en attente' }),
    ).toHaveLength(2);
    expect(
      screen.getAllByText(
        'Paiement reçu. Patriviz attend la confirmation Stripe avant tout nouveau choix de plan.',
      ),
    ).toHaveLength(2);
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
      screen.getByRole('button', { name: 'Passer à Essentiel' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Passer au gratuit' }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Votre abonnement reste actif jusqu’à la fin de la période déjà payée.',
      ),
    ).toBeTruthy();
  });

  it('shows the current annual interval and annual price on the active plan', () => {
    render(
      <BillingPlanCards
        currentPlan={BILLING_PLANS.pro}
        currentPlanInterval={BILLING_INTERVALS.annual}
        hasPaidAccess={true}
        hasStripeCustomer={true}
      />,
    );

    expect(screen.getByText('Actuel · Annuel')).toBeTruthy();
    expect(screen.getByText('69 €')).toBeTruthy();
    expect(screen.getByText('/ an')).toBeTruthy();
    expect(screen.getByText('soit 5,75 € / mois')).toBeTruthy();
  });

  it('shows the current monthly interval on monthly paid subscriptions', () => {
    render(
      <BillingPlanCards
        currentPlan={BILLING_PLANS.pro}
        currentPlanInterval={BILLING_INTERVALS.monthly}
        hasPaidAccess={true}
        hasStripeCustomer={true}
      />,
    );

    expect(screen.getByText('Actuel · Mensuel')).toBeTruthy();
    expect(screen.getByText('6,99 €')).toBeTruthy();
    expect(screen.getAllByText('/ mois').length).toBeGreaterThan(0);
  });

  it('sends the target paid plan when opening the Stripe change flow', async () => {
    fetchMock.mockResolvedValue(
      createJsonResponse({ message: 'Portal unavailable' }),
    );

    render(
      <BillingPlanCards
        currentPlan={BILLING_PLANS.essential}
        hasPaidAccess={true}
        hasStripeCustomer={true}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Passer à Pro' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/billing/portal',
        expect.objectContaining({
          body: JSON.stringify({ plan: BILLING_PLANS.pro }),
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        }),
      );
    });
  });

  it('opens the generic Stripe portal when returning to the free plan', async () => {
    fetchMock.mockResolvedValue(
      createJsonResponse({ message: 'Portal unavailable' }),
    );

    render(
      <BillingPlanCards
        currentPlan={BILLING_PLANS.pro}
        hasPaidAccess={true}
        hasStripeCustomer={true}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Passer au gratuit' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/billing/portal', {
        method: 'POST',
      });
    });
  });
});

function createJsonResponse(body: Record<string, unknown>) {
  return {
    ok: false,
    text: async () => JSON.stringify(body),
  } as Response;
}
