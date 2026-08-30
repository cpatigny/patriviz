import { render, screen } from '@testing-library/react';

import { AccountDetailLoadingShell } from './account-detail-loading-shell';

describe('AccountDetailLoadingShell', () => {
  it('keeps the loading regions in the same order as the account workspace', () => {
    const { container } = render(<AccountDetailLoadingShell />);

    expect(screen.getByRole('status')).toHaveAccessibleName(
      'Chargement du compte',
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');

    const regionOrder = Array.from(
      container.querySelectorAll('[data-account-detail-loading-region]'),
      (region) => region.getAttribute('data-account-detail-loading-region'),
    );

    expect(regionOrder).toEqual([
      'header',
      'summary',
      'overview',
      'navigation',
      'register',
    ]);
  });

  it('uses one adaptive summary strip instead of a fixed KPI-card grid', () => {
    const { container } = render(<AccountDetailLoadingShell />);

    const summary = screen.getByTestId('account-summary-strip-skeleton');

    expect(summary.querySelectorAll('[data-slot="card"]')).toHaveLength(0);
    expect(
      container.querySelector('[class*="grid-cols-4"]'),
    ).not.toBeInTheDocument();
  });

  it('keeps analysis above navigation and the active register', () => {
    const { container } = render(<AccountDetailLoadingShell />);

    const overview = screen.getByTestId('account-overview-skeleton');
    const navigation = screen.getByTestId('account-navigation-skeleton');
    const register = screen.getByTestId('account-register-skeleton');

    expect(
      overview.compareDocumentPosition(navigation) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      navigation.compareDocumentPosition(register) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('provides the compact selector skeleton alongside the larger-screen tabs', () => {
    render(<AccountDetailLoadingShell />);

    expect(screen.getByTestId('account-navigation-tabs-skeleton')).toHaveClass(
      'hidden',
      'sm:flex',
    );
    expect(
      screen.getByTestId('account-navigation-compact-selector-skeleton'),
    ).toHaveClass('sm:hidden');
  });
});
