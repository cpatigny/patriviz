import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { Badge } from './badge';
import { Card, CardDescription, CardHeader, CardTitle } from './card';
import { CardLabel } from './card-label';
import { CurrencyInput } from './currency-input';
import { Skeleton } from './skeleton';
import { ReliabilitySummaryCard } from '../app/reliability-summary-card';

describe('shared UI primitives', () => {
  it('renders the badge variants', () => {
    const { rerender } = render(<Badge>Actif</Badge>);

    let badge = screen.getByText('Actif');

    expect(badge).toHaveAttribute('data-slot', 'badge');
    expect(badge.className).toContain('bg-app-accent-muted');
    expect(badge.className).toContain('text-app-accent-soft');

    rerender(<Badge variant="neutral">Actif</Badge>);

    badge = screen.getByText('Actif');
    expect(badge.className).toContain('bg-muted');
    expect(badge.className).toContain('text-muted-foreground');

    rerender(<Badge variant="danger">Actif</Badge>);

    badge = screen.getByText('Actif');
    expect(badge.className).toContain('bg-app-danger-icon-surface');
    expect(badge.className).toContain('text-red-400');

    rerender(
      <Badge variant="surface" size="pill">
        Actif
      </Badge>,
    );

    badge = screen.getByText('Actif');
    expect(badge.className).toContain('border-input');
    expect(badge.className).toContain('bg-secondary');
    expect(badge.className).toContain('uppercase');
  });

  it('renders the card variants', () => {
    const { rerender } = render(<Card>Contenu</Card>);

    let card = screen.getByText('Contenu');

    expect(card).toHaveAttribute('data-slot', 'card');
    expect(card.className).toContain('bg-card');

    rerender(<Card variant="subtle">Contenu</Card>);

    card = screen.getByText('Contenu');
    expect(card.className).toContain('bg-muted');

    rerender(<Card variant="interactive">Contenu</Card>);

    card = screen.getByText('Contenu');
    expect(card.className).toContain('hover:border-app-border-hover');
    expect(card.className).toContain('hover:bg-muted');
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
    expect(label.className).toContain('text-accent');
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

  it('renders skeletons as phrasing-safe block placeholders', () => {
    render(
      <p>
        Chargement
        <Skeleton className="h-4 w-16" />
      </p>,
    );

    const skeleton = screen
      .getByText('Chargement')
      .querySelector('[data-slot="skeleton"]');

    expect(skeleton?.tagName).toBe('SPAN');
    expect(skeleton?.className).toContain('block');
  });

  it('renders currency inputs as numeric fields with a trailing symbol', () => {
    render(<CurrencyInput aria-label="Montant" name="amount" />);

    const input = screen.getByRole('spinbutton', { name: 'Montant' });

    expect(input).toHaveAttribute('type', 'number');
    expect(input).toHaveAttribute('inputmode', 'decimal');
    expect(input.className).toContain('pr-12');
    expect(screen.getByText('\u20ac')).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders reliability summary without a separator when there is no description', () => {
    render(
      <ReliabilitySummaryCard
        amountLabel="Plus-value nette estimée"
        amountValue="2 092,30 €"
        reliability="low"
        reliabilityLabel="Fiabilité basse"
      />,
    );

    const amountLabel = screen.getByText('Plus-value nette estimée');
    const amountBlock = amountLabel.parentElement;
    const summary = amountLabel.closest('section');

    expect(screen.getByText('Fiabilité basse').className).toContain(
      'bg-[var(--app-reliability-low-surface)]',
    );
    expect(amountLabel.className).toContain(
      'text-[var(--app-reliability-low-label-text)]',
    );
    expect(summary?.className).toContain(
      'border-[var(--app-reliability-low-border)]',
    );
    expect(amountBlock?.className).not.toContain('border-t');
  });

  it('renders reliability summary with a separator when there is a description', () => {
    render(
      <ReliabilitySummaryCard
        amountLabel="Après fiscalité estimée"
        amountValue="9 058,00 €"
        reliability="medium"
        reliabilityLabel="Fiabilité moyenne"
      >
        Le calcul donne un ordre de grandeur exploitable.
      </ReliabilitySummaryCard>,
    );

    const amountLabel = screen.getByText('Après fiscalité estimée');
    const amountBlock = amountLabel.parentElement;

    expect(
      screen.getByText('Le calcul donne un ordre de grandeur exploitable.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Fiabilité moyenne').className).toContain(
      'bg-[var(--app-reliability-medium-surface)]',
    );
    expect(amountLabel.className).toContain(
      'text-[var(--app-reliability-medium-label-text)]',
    );
    expect(amountBlock?.className).toContain('border-t');
    expect(amountBlock?.className).toContain(
      'border-[var(--app-reliability-medium-border)]',
    );
  });
});
