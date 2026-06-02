import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { BillingCancellationBanner } from './billing-cancellation-banner';

const fetchMock = jest.fn();

describe('BillingCancellationBanner', () => {
  const redirectToPortalMock = jest.fn();

  beforeEach(() => {
    redirectToPortalMock.mockReset();
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('opens the Stripe portal so the user can keep the subscription', async () => {
    fetchMock.mockResolvedValue(
      createJsonResponse({ url: 'https://billing.stripe.test/session' }, true),
    );

    render(
      <BillingCancellationBanner
        expiresOnLabel="15/08/2026"
        planLabel="Pro"
        redirectToPortal={redirectToPortalMock}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Conserver mon abonnement' }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/billing/portal', {
        method: 'POST',
      });
    });
    await waitFor(() => {
      expect(redirectToPortalMock).toHaveBeenCalledWith(
        'https://billing.stripe.test/session',
      );
    });
  });

  it('shows the portal error when Stripe portal creation fails', async () => {
    fetchMock.mockResolvedValue(
      createJsonResponse(
        { message: 'Impossible d’ouvrir le portail Stripe.' },
        false,
      ),
    );

    render(
      <BillingCancellationBanner
        expiresOnLabel="15/08/2026"
        planLabel="Pro"
        redirectToPortal={redirectToPortalMock}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Conserver mon abonnement' }),
    );

    expect(
      await screen.findByText('Impossible d’ouvrir le portail Stripe.'),
    ).toBeTruthy();
    expect(redirectToPortalMock).not.toHaveBeenCalled();
  });
});

function createJsonResponse(body: Record<string, unknown>, ok: boolean) {
  return {
    ok,
    text: async () => JSON.stringify(body),
  } as Response;
}
