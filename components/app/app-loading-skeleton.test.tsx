import { render } from '@testing-library/react';

import {
  AppLoadingCardGrid,
  AppLoadingHeader,
  AppLoadingShell,
  AppLoadingTable,
} from './app-loading-skeleton';

describe('app loading skeletons', () => {
  it('renders a protected app loading frame with skeleton placeholders', () => {
    const { container } = render(
      <AppLoadingShell>
        <AppLoadingHeader action />
        <AppLoadingCardGrid count={2} />
      </AppLoadingShell>,
    );

    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      21,
    );
  });

  it('renders table placeholder rows for database-backed lists', () => {
    const { container } = render(<AppLoadingTable rows={3} />);

    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      20,
    );
  });
});
