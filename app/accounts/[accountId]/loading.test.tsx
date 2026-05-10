import { render } from '@testing-library/react';

import AccountDetailLoading from './loading';

describe('AccountDetailLoading', () => {
  it('renders a four-card account summary skeleton matching the account detail layout', () => {
    const { container } = render(<AccountDetailLoading />);

    const summarySkeletonGrid = container.querySelector(
      'section.grid.items-stretch.gap-4.lg\\:grid-cols-2',
    );

    expect(summarySkeletonGrid).not.toBeNull();
    expect(
      summarySkeletonGrid?.querySelectorAll('[data-slot="card"]'),
    ).toHaveLength(4);
  });
});
