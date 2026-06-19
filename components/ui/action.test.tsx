import { describe, expect, it } from '@jest/globals';
import { ArrowRight, LogOut } from 'lucide-react';
import { render, screen } from '@testing-library/react';

import { ActionArrowLink, ActionButton, ActionLink, BackLink } from './action';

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
    expect(button.className).toContain('border-input');
    expect(button.className).toContain('bg-secondary');
    expect(screen.getByTestId('start-icon')).toBeInTheDocument();
    expect(screen.getByTestId('end-icon')).toBeInTheDocument();
  });

  it('renders the destructive ActionButton variant', () => {
    render(
      <ActionButton type="button" variant="destructive" size="compact">
        Supprimer
      </ActionButton>,
    );

    const button = screen.getByRole('button', { name: 'Supprimer' });

    expect(button.className).toContain('border-transparent');
    expect(button.className).toContain('bg-app-danger-surface');
    expect(button.className).toContain('text-app-danger-text');
    expect(button.className).toContain('py-[0.5625rem]');
  });

  it('renders ActionLink variants with the provided href', () => {
    const { rerender } = render(
      <ActionLink href="/admin/allowlist">Ouvrir la page admin</ActionLink>,
    );

    let link = screen.getByRole('link', { name: 'Ouvrir la page admin' });

    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/admin/allowlist');
    expect(link.className).toContain('py-[0.6875rem]');

    rerender(
      <ActionLink href="/" variant="primary">
        Retour à l’accueil
      </ActionLink>,
    );

    link = screen.getByRole('link', { name: 'Retour à l’accueil' });
    expect(link).toHaveAttribute('href', '/');
    expect(link.className).toContain('bg-[var(--app-action-primary-surface)]');
    expect(link.className).toContain('hover:bg-app-action-primary-hover');
    expect(link.className).toContain('text-[var(--app-action-primary-text)]');

    rerender(
      <ActionLink href="/dashboard" variant="subtle" size="compact">
        Retour
      </ActionLink>,
    );

    link = screen.getByRole('link', { name: 'Retour' });
    expect(link).toHaveAttribute('href', '/dashboard');
    expect(link.className).toContain('bg-transparent');
    expect(link.className).toContain('hover:bg-muted');
    expect(link.className).toContain('py-[0.5625rem]');
  });

  it('renders ActionArrowLink with the animated forward arrow', () => {
    render(
      <ActionArrowLink href="/accounts">Voir les comptes</ActionArrowLink>,
    );

    const link = screen.getByRole('link', { name: 'Voir les comptes' });

    expect(link).toHaveAttribute('href', '/accounts');
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(link.querySelector('svg')?.className.baseVal).toContain(
      'group-hover:translate-x-0.5',
    );
  });

  it('renders BackLink as a borderless compact navigation link', () => {
    render(<BackLink href="/accounts">Retour aux comptes</BackLink>);

    const link = screen.getByRole('link', { name: 'Retour aux comptes' });

    expect(link).toHaveAttribute('href', '/accounts');
    expect(link.className).toContain('border-transparent');
    expect(link.className).toContain('px-0');
    expect(link.className).toContain('py-[0.5625rem]');
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(link.querySelector('svg')?.className.baseVal).toContain(
      'group-hover:-translate-x-0.5',
    );
  });
});
