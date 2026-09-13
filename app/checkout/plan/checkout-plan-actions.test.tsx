import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { CheckoutPlanActions } from './checkout-plan-actions';

const fetchMock = jest.fn<typeof fetch>();

describe('CheckoutPlanActions', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
    global.PointerEvent = MouseEvent as typeof PointerEvent;
  });

  it('requires legal acceptance before checkout when current versions are missing', async () => {
    render(
      <CheckoutPlanActions
        billingInterval="monthly"
        plan="ESSENTIAL"
        requiresLegalAcceptance={true}
      />,
    );

    const checkoutButton = screen.getByRole('button', {
      name: /Continuer vers le paiement/,
    });

    expect(screen.getByText(/J’ai lu et j’accepte les/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: 'Conditions générales d’utilisation',
      }),
    ).toHaveAttribute('href', '/terms');
    expect(
      screen.getByRole('link', { name: 'Conditions générales de vente' }),
    ).toHaveAttribute('href', '/subscription-terms');
    expect(
      screen.getByRole('link', { name: 'Politique de confidentialité' }),
    ).toHaveAttribute('href', '/privacy-policy');
    expect(checkoutButton).toBeDisabled();
    expect(
      screen.getByRole('checkbox', { name: /exécution immédiate/i }),
    ).not.toBeChecked();
  });

  it('sends an explicit acceptance declaration when the checkbox is checked', async () => {
    fetchMock.mockResolvedValue(
      createJsonResponse({ message: 'Test response' }),
    );

    render(
      <CheckoutPlanActions
        billingInterval="annual"
        plan="PRO"
        requiresLegalAcceptance={true}
      />,
    );

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /Accepter les conditions avant paiement/,
      }),
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: /exécution immédiate/i }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Continuer vers le paiement/ }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/billing/checkout',
        expect.objectContaining({
          body: JSON.stringify({
            acceptedTerms: true,
            billingInterval: 'annual',
            immediateServiceConsent: true,
            plan: 'PRO',
          }),
        }),
      );
    });
  });

  it('does not send acceptedTerms when current legal versions are already accepted', async () => {
    fetchMock.mockResolvedValue(
      createJsonResponse({ message: 'Test response' }),
    );

    render(
      <CheckoutPlanActions
        billingInterval="monthly"
        plan="ESSENTIAL"
        requiresLegalAcceptance={false}
      />,
    );

    const checkoutButton = screen.getByRole('button', {
      name: /Continuer vers le paiement/,
    });
    expect(checkoutButton).toBeDisabled();
    fireEvent.click(
      screen.getByRole('checkbox', { name: /exécution immédiate/i }),
    );
    fireEvent.click(checkoutButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/billing/checkout',
        expect.objectContaining({
          body: JSON.stringify({
            billingInterval: 'monthly',
            immediateServiceConsent: true,
            plan: 'ESSENTIAL',
          }),
        }),
      );
    });
    expect(
      screen.queryByRole('checkbox', {
        name: 'Accepter les conditions avant paiement',
      }),
    ).not.toBeInTheDocument();
  });

  it('explains the prorated amount before a separate express consent', () => {
    render(
      <CheckoutPlanActions
        billingInterval="monthly"
        plan="PRO"
        requiresLegalAcceptance={false}
      />,
    );

    expect(
      screen.getByText(/montant proportionnel au service fourni/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/prix réellement payé/i)).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: /exécution immédiate/i }),
    ).not.toBeChecked();
  });
});

function createJsonResponse(body: Record<string, unknown>) {
  return {
    ok: false,
    text: async () => JSON.stringify(body),
  } as Response;
}
