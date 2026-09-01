import { render, screen } from '@testing-library/react';

import { AccountDetailLoadingShell } from './account-detail-loading-shell';

describe('AccountDetailLoadingShell', () => {
  it('keeps the loading regions in the same order as the account workspace', () => {
    const { container } = render(<AccountDetailLoadingShell />);

    const loadingStatus = screen.getByRole('status');
    const analysisLoadingRegion = screen.getByRole('region', {
      name: 'Chargement du graphique',
    });

    expect(loadingStatus).toHaveAccessibleName('Chargement du compte');
    expect(loadingStatus).toHaveAttribute('aria-busy', 'true');
    expect(analysisLoadingRegion).toHaveAttribute('aria-busy', 'true');
    expect(loadingStatus).toHaveClass('flex', 'flex-col', 'gap-8', 'lg:gap-10');
    expect(loadingStatus.children).toHaveLength(3);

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

  it('uses a count-neutral summary strip instead of preallocating metric columns', () => {
    render(<AccountDetailLoadingShell />);

    const summary = screen.getByTestId('account-summary-strip-skeleton');
    const summaryContent = summary.firstElementChild;

    expect(summary.querySelectorAll('[data-slot="card"]')).toHaveLength(0);
    expect(summaryContent).not.toHaveClass('grid');
    expect(summaryContent?.children).toHaveLength(1);
  });

  it('groups loading navigation and register content with the loaded navigation rhythm', () => {
    render(<AccountDetailLoadingShell />);

    const navigation = screen.getByTestId('account-navigation-skeleton');
    const register = screen.getByTestId('account-register-skeleton');
    const contentGroup = navigation.parentElement;

    expect(contentGroup).toContainElement(register);
    expect(contentGroup).toHaveClass('flex', 'flex-col', 'gap-6');
    expect(navigation).not.toHaveClass('mt-6');
    expect(register).not.toHaveClass('mt-6');
  });

  it('keeps analysis above navigation and the active register', () => {
    render(<AccountDetailLoadingShell />);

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
