import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import PrivacyPolicyPage from './page';

describe('PrivacyPolicyPage', () => {
  it('renders the public privacy policy content', () => {
    render(<PrivacyPolicyPage />);

    expect(
      screen.getByRole('heading', { name: 'Politique de confidentialité' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Retour à l’accueil' }),
    ).toHaveAttribute('href', '/');
    expect(screen.getByText('Responsable et contact')).toBeVisible();
    expect(screen.getByText(/support@patriviz\.com/u)).toBeVisible();
    expect(screen.getByText('Analytics et cookies')).toBeVisible();
    expect(
      screen.getByText(/Patriviz n’utilise pas d’analytics/u),
    ).toBeVisible();
    expect(
      screen.getByText(/décrits dans la présente politique/u),
    ).toBeVisible();
    expect(screen.getByText(/opposition, la limitation/u)).toBeVisible();
    expect(screen.getByText(/sauf prolongation permise/u)).toBeVisible();
  });
});
