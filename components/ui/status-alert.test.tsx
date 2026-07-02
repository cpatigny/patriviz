import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { StatusAlert } from './status-alert';

describe('StatusAlert', () => {
  it('keeps the info title readable in light theme while preserving dark overrides', () => {
    render(
      <StatusAlert
        title="Impact de la valorisation"
        description="Cette valorisation met à jour la valeur de vos supports."
      />,
    );

    const alert = screen.getByRole('alert');

    expect(alert).toHaveClass('text-foreground');
    expect(alert).toHaveClass('[&_[data-slot=alert-title]]:text-foreground');
    expect(alert).toHaveClass('dark:text-white');
    expect(alert).toHaveClass('dark:[&_[data-slot=alert-title]]:text-white');
    expect(screen.getByText('Impact de la valorisation')).toBeVisible();
  });

  it('renders a titled error alert with its icon and message', () => {
    render(
      <StatusAlert
        variant="error"
        title="Ajout impossible"
        description="L’adresse existe déjà dans les accès autorisés."
      />,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Ajout impossible')).toBeInTheDocument();
    expect(
      screen.getByText('L’adresse existe déjà dans les accès autorisés.'),
    ).toBeInTheDocument();
  });

  it('renders a warning alert with title and description', () => {
    render(
      <StatusAlert
        variant="warning"
        title="Aucune position disponible"
        description="Créez d’abord une position pour enregistrer cette opération."
      />,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Aucune position disponible')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Créez d’abord une position pour enregistrer cette opération.',
      ),
    ).toBeInTheDocument();
  });

  it('renders a notice alert for neutral blue feedback', () => {
    render(
      <StatusAlert
        variant="notice"
        title="Paiement annulé"
        description="Aucun abonnement n’a été activé."
      />,
    );

    const alert = screen.getByRole('alert');

    expect(alert).toHaveClass('border-blue-600/35');
    expect(screen.getByText('Paiement annulé')).toBeInTheDocument();
    expect(
      screen.getByText('Aucun abonnement n’a été activé.'),
    ).toBeInTheDocument();
  });
});
