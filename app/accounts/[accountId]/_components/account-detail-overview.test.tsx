import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { AccountDetailOverview } from './account-detail-overview';

describe('AccountDetailOverview', () => {
  it('keeps summary, state, onboarding, and analysis in persistent visual order', () => {
    const { container } = render(
      <AccountDetailOverview
        analysis={<section>Analyse essentielle</section>}
        onboarding={<section>Démarrage du compte</section>}
        state={<section>État du compte</section>}
        summary={<section>Résumé financier</section>}
      />,
    );

    expect(
      screen.getByRole('region', { name: 'Vue d’ensemble du compte' }),
    ).toBeVisible();
    expect(container.textContent).toBe(
      'Résumé financierÉtat du compteDémarrage du compteAnalyse essentielle',
    );
  });

  it('does not render a placeholder when state, onboarding, or analysis are absent', () => {
    const { container } = render(
      <AccountDetailOverview summary={<section>Résumé financier</section>} />,
    );

    expect(container.textContent).toBe('Résumé financier');
    expect(screen.queryByText('Analyse essentielle')).not.toBeInTheDocument();
  });
});
