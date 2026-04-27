import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { Badge } from './badge';
import { Card, CardDescription, CardHeader, CardTitle } from './card';
import { CardLabel } from './card-label';

describe('shared UI primitives', () => {
  it('renders the badge variants', () => {
    const { rerender } = render(<Badge>Actif</Badge>);

    let badge = screen.getByText('Actif');

    expect(badge).toHaveAttribute('data-slot', 'badge');
    expect(badge.className).toContain('bg-app-accent-muted');
    expect(badge.className).toContain('text-app-accent-soft');

    rerender(<Badge variant="neutral">Actif</Badge>);

    badge = screen.getByText('Actif');
    expect(badge.className).toContain('bg-app-fill-subtle');
    expect(badge.className).toContain('text-app-text-muted');

    rerender(<Badge variant="danger">Actif</Badge>);

    badge = screen.getByText('Actif');
    expect(badge.className).toContain('bg-[#241315]');
    expect(badge.className).toContain('text-red-400');

    rerender(
      <Badge variant="surface" size="pill">
        Actif
      </Badge>,
    );

    badge = screen.getByText('Actif');
    expect(badge.className).toContain('border-app-border-strong');
    expect(badge.className).toContain('bg-app-fill-soft');
    expect(badge.className).toContain('uppercase');
  });

  it('renders the card variants', () => {
    const { rerender } = render(<Card>Contenu</Card>);

    let card = screen.getByText('Contenu');

    expect(card).toHaveAttribute('data-slot', 'card');
    expect(card.className).toContain('bg-app-panel');

    rerender(<Card variant="subtle">Contenu</Card>);

    card = screen.getByText('Contenu');
    expect(card.className).toContain('bg-app-fill-subtle');

    rerender(<Card variant="interactive">Contenu</Card>);

    card = screen.getByText('Contenu');
    expect(card.className).toContain('hover:border-app-border-hover');
    expect(card.className).toContain('hover:bg-app-fill-subtle');
  });

  it('renders card header, title, description, and card label variants', () => {
    render(
      <Card>
        <CardHeader layout="split">
          <CardLabel size="md">Administration</CardLabel>
          <CardTitle size="xl">Comptes autorisés</CardTitle>
          <CardDescription size="lg">Texte secondaire</CardDescription>
        </CardHeader>
      </Card>,
    );

    const label = screen.getByText('Administration');
    const title = screen.getByText('Comptes autorisés');
    const description = screen.getByText('Texte secondaire');
    const header = title.parentElement;

    expect(label).toHaveAttribute('data-slot', 'card-label');
    expect(label.className).toContain('text-sm');
    expect(label.className).toContain('tracking-[0.18em]');

    expect(title).toHaveAttribute('data-slot', 'card-title');
    expect(title.className).toContain('text-2xl');

    expect(description).toHaveAttribute('data-slot', 'card-description');
    expect(description.className).toContain('text-base');
    expect(description.className).toContain('leading-7');

    expect(header).toHaveAttribute('data-slot', 'card-header');
    expect(header?.className).toContain('justify-between');
  });
});
