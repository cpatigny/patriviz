import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

jest.mock('./legal-acceptance-gate-actions', () => ({
  acceptCombinedLegalDocumentsAction: jest.fn(),
  acceptGlobalLegalDocumentsAction: jest.fn(),
  acceptSubscriptionLegalDocumentsAction: jest.fn(),
}));

describe('LegalAcceptanceGate', () => {
  it('uses first-access copy for users without prior app-wide acceptance', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(<LegalAcceptanceGate globalMode="initial" scope="global" />);

    expect(
      screen.getByRole('heading', { name: 'Acceptation requise' }),
    ).toBeVisible();
    expect(screen.getByText(/Avant d'accéder à Patriviz/u)).toBeVisible();
    expect(
      screen.queryByRole('link', { name: 'Conditions générales de vente' }),
    ).not.toBeInTheDocument();
  });

  it('uses update copy for users with prior app-wide acceptance', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(<LegalAcceptanceGate globalMode="update" scope="global" />);

    expect(
      screen.getByRole('heading', { name: 'Documents légaux mis à jour' }),
    ).toBeVisible();
    expect(
      screen.getByText(/Pour continuer à utiliser Patriviz/u),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Exercer mon droit de rétractation' }),
    ).toHaveAttribute('href', '/settings/billing/withdrawal');
  });

  it('enables the confirmation action only after explicit checkbox acceptance', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(<LegalAcceptanceGate globalMode="initial" scope="global" />);

    const button = screen.getByRole('button', {
      name: 'Confirmer et accéder à Patriviz',
    });

    expect(button).toBeDisabled();
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /J'ai lu et j'accepte/u,
      }),
    );
    expect(button).toBeEnabled();
  });

  it('resets explicit acceptance when switching from global to subscription terms', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    const { rerender } = render(
      <LegalAcceptanceGate globalMode="initial" scope="global" />,
    );
    const button = screen.getByRole('button', {
      name: 'Confirmer et accéder à Patriviz',
    });

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /J'ai lu et j'accepte/u,
      }),
    );
    expect(button).toBeEnabled();

    rerender(
      <LegalAcceptanceGate scope="subscription" subscriptionMode="initial" />,
    );

    expect(
      screen.getByRole('checkbox', {
        name: /Conditions générales de vente/u,
      }),
    ).not.toBeChecked();
    expect(
      screen.getByRole('button', {
        name: 'Confirmer et accéder à Patriviz',
      }),
    ).toBeDisabled();
  });

  it('renders subscription terms copy and link for paid-account acceptance', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(
      <LegalAcceptanceGate scope="subscription" subscriptionMode="update" />,
    );

    expect(
      screen.getByRole('heading', {
        name: "Documents d'abonnement mis à jour",
      }),
    ).toBeVisible();
    expect(
      screen.getAllByText(/documents légaux d'abonnement/u).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', {
        name: 'Conditions générales de vente',
      }),
    ).toHaveAttribute('href', '/subscription-terms');
    expect(
      screen.getByRole('link', {
        name: /Conditions générales d'utilisation/u,
      }),
    ).toHaveAttribute('href', '/terms');
    expect(
      screen.getByRole('link', {
        name: 'Politique de confidentialité',
      }),
    ).toHaveAttribute('href', '/privacy-policy');
    expect(
      screen.getByRole('link', { name: 'Exercer mon droit de rétractation' }),
    ).toHaveAttribute('href', '/settings/billing/withdrawal');
  });

  it('keeps withdrawal accessible while a paid user has not accepted updated documents', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(
      <LegalAcceptanceGate scope="subscription" subscriptionMode="update" />,
    );

    expect(
      screen.getByRole('button', { name: 'Confirmer et accéder à Patriviz' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('link', { name: 'Exercer mon droit de rétractation' }),
    ).toHaveAttribute('href', '/settings/billing/withdrawal');
  });

  it('renders one combined paid gate when app-wide and subscription documents are due', async () => {
    const { LegalAcceptanceGate } = await import('./legal-acceptance-gate');

    render(
      <LegalAcceptanceGate
        globalMode="update"
        scope="combined"
        subscriptionMode="update"
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Documents légaux mis à jour' }),
    ).toBeVisible();
    expect(
      screen.getByText(/Pour continuer à utiliser votre abonnement Patriviz/u),
    ).toBeVisible();
    expect(
      screen.getByRole('checkbox', {
        name: /Conditions générales de vente.+Conditions générales d'utilisation.+Politique de confidentialité/u,
      }),
    ).toBeVisible();
  });
});
