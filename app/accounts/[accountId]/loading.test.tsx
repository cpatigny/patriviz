import { render } from '@testing-library/react';

import AccountDetailLoading from './loading';

describe('AccountDetailLoading', () => {
  it('renders a four-card account summary skeleton matching the account detail layout', () => {
    const { container } = render(<AccountDetailLoading />);

    const summarySkeletonGrid = container.querySelector(
      'section.grid.items-stretch.gap-4.lg\\:grid-cols-4',
    );

    expect(summarySkeletonGrid).not.toBeNull();
    expect(
      summarySkeletonGrid?.querySelectorAll('[data-slot="card"]'),
    ).toHaveLength(4);
  });

  it('renders global chart skeletons without the first-position onboarding skeleton', () => {
    const { container } = render(<AccountDetailLoading />);

    const cards = container.querySelectorAll('[data-slot="card"]');

    expect(cards).toHaveLength(8);
  });
});
