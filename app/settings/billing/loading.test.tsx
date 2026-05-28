import { render } from '@testing-library/react';

import BillingSettingsLoading from './loading';

describe('BillingSettingsLoading', () => {
  it('uses a route-specific billing skeleton without the sensitive zone card', () => {
    const { container } = render(<BillingSettingsLoading />);

    expect(container.querySelector('.max-w-4xl')).not.toBeNull();
    expect(container.querySelector('.max-w-3xl')).not.toBeNull();
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(2);
    expect(container.querySelector('.border-red-500\\/50')).toBeNull();
    expect(
      container.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(15);
  });
});
