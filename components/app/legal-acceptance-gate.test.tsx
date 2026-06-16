import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

jest.mock('./legal-acceptance-gate-actions', () => ({
  acceptGlobalLegalDocumentsAction: jest.fn(),
  acceptSubscriptionLegalDocumentsAction: jest.fn(),
}));

describe('LegalAcceptanceGate', () => {
  it('uses first-access copy for users without prior app-wide acceptance', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(<LegalAcceptanceGate mode="initial" scope="global" />);

    expect(
      screen.getByRole('heading', { name: 'Acceptation requise' }),
    ).toBeVisible();
    expect(screen.getByText(/Avant d’accéder à Patriviz/)).toBeVisible();
  });

  it('uses update copy for users with prior app-wide acceptance', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(<LegalAcceptanceGate mode="update" scope="global" />);

    expect(
      screen.getByRole('heading', { name: 'Mise à jour requise' }),
    ).toBeVisible();
    expect(
      screen.getByText(/Pour continuer à utiliser Patriviz/),
    ).toBeVisible();
  });

  it('enables the confirmation action only after explicit checkbox acceptance', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(<LegalAcceptanceGate mode="initial" scope="global" />);

    const button = screen.getByRole('button', {
      name: 'Confirmer et accéder à Patriviz',
    });

    expect(button).toBeDisabled();
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /J’ai lu et j’accepte/,
      }),
    );
    expect(button).toBeEnabled();
  });

  it('resets explicit acceptance when switching from global to subscription terms', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    const { rerender } = render(
      <LegalAcceptanceGate mode="initial" scope="global" />,
    );
    const button = screen.getByRole('button', {
      name: /Confirmer et acc.der . Patriviz/u,
    });

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /J.ai lu et j.accepte/u,
      }),
    );
    expect(button).toBeEnabled();

    rerender(<LegalAcceptanceGate mode="initial" scope="subscription" />);

    expect(
      screen.getByRole('checkbox', {
        name: /Conditions g.n.rales de vente/u,
      }),
    ).not.toBeChecked();
    expect(
      screen.getByRole('button', {
        name: /Confirmer et acc.der . Patriviz/u,
      }),
    ).toBeDisabled();
  });

  it('renders subscription terms copy and link for paid-account acceptance', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(<LegalAcceptanceGate mode="update" scope="subscription" />);

    expect(
      screen.getByRole('heading', {
        name: 'Conditions générales de vente mises à jour',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', {
        name: 'Conditions générales de vente',
      }),
    ).toHaveAttribute('href', '/subscription-terms');
  });
});
