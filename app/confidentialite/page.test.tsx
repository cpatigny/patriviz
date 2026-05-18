import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import PrivacyPolicyPage from './page';

describe('PrivacyPolicyPage', () => {
  it('renders the public privacy policy content', () => {
    render(<PrivacyPolicyPage />);

    expect(
      screen.getByRole('heading', { name: 'Politique de confidentialité' }),
    ).toBeVisible();
    expect(screen.getByText('Analytics et cookies')).toBeVisible();
    expect(
      screen.getByText(/Patriviz n’utilise pas d’analytics/u),
    ).toBeVisible();
  });
});
