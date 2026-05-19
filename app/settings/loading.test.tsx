import { render } from '@testing-library/react';

import SettingsLoading from './loading';

describe('SettingsLoading', () => {
  it('uses the same constrained page frame as the settings page', () => {
    const { container } = render(<SettingsLoading />);

    expect(container.querySelector('.max-w-4xl')).not.toBeNull();
    expect(container.querySelector('.max-w-3xl')).not.toBeNull();
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(4);
    expect(
      container.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(20);
  });
});
