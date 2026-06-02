import { beforeEach, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { BillingPortalButton } from './billing-portal-button';

const fetchMock = jest.fn<typeof fetch>();

describe('BillingPortalButton', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  it('opens the generic Stripe portal', async () => {
    const redirectToPortal = jest.fn();
    fetchMock.mockResolvedValue(
      createJsonResponse({ url: 'https://billing.stripe.test/session' }, true),
    );

    render(<BillingPortalButton redirectToPortal={redirectToPortal} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Gérer mon abonnement' }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/billing/portal', {
        method: 'POST',
      });
      expect(redirectToPortal).toHaveBeenCalledWith(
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

    render(<BillingPortalButton />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Gérer mon abonnement' }),
    );

    expect(
      await screen.findByText('Impossible d’ouvrir le portail Stripe.'),
    ).toBeTruthy();
  });
});

function createJsonResponse(body: Record<string, unknown>, ok: boolean) {
  return {
    ok,
    text: async () => JSON.stringify(body),
  } as Response;
}
