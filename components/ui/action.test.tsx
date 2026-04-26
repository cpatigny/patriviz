import { describe, expect, it } from '@jest/globals';
import { ArrowRight, LogOut } from 'lucide-react';
import { render, screen } from '@testing-library/react';

import { ActionButton, ActionLink } from './action';

describe('Action components', () => {
  it('renders ActionButton as a button with optional icons', () => {
    render(
      <ActionButton
        type="button"
        iconStart={<LogOut data-testid="start-icon" aria-hidden="true" />}
        iconEnd={<ArrowRight data-testid="end-icon" aria-hidden="true" />}
      >
        Se déconnecter
      </ActionButton>,
    );

    const button = screen.getByRole('button', { name: 'Se déconnecter' });

    expect(button).toBeInTheDocument();
    expect(screen.getByTestId('start-icon')).toBeInTheDocument();
    expect(screen.getByTestId('end-icon')).toBeInTheDocument();
  });

  it('renders ActionLink as a link with the provided href', () => {
    render(
      <ActionLink href="/admin/allowlist">Ouvrir la page admin</ActionLink>,
    );

    const link = screen.getByRole('link', { name: 'Ouvrir la page admin' });

    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/admin/allowlist');
  });
});
