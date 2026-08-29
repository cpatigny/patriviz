import { render } from '@testing-library/react';

import {
  AppLoadingCardGrid,
  AppLoadingHeader,
  AppLoadingShell,
  AppLoadingTable,
} from './app-loading-skeleton';

describe('app loading skeletons', () => {
  it('renders a protected app loading frame shaped like the current sidebar shell', () => {
    const { container } = render(
      <AppLoadingShell>
        <AppLoadingHeader action />
        <AppLoadingCardGrid count={2} />
      </AppLoadingShell>,
    );

    expect(
      container.querySelector('[data-slot="app-loading-sidebar"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="app-loading-mobile-header"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="app-loading-desktop-header"]'),
    ).toBeNull();
    expect(
      container.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(20);
  });

  it('renders table placeholder rows for database-backed lists', () => {
    const { container } = render(<AppLoadingTable rows={3} />);

    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      20,
    );
  });
});
