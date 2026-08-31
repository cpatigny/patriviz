import { render, screen } from '@testing-library/react';

import AccountDetailLoading from './loading';

describe('AccountDetailLoading', () => {
  it('renders the shared account workspace loading shell', () => {
    render(<AccountDetailLoading />);

    expect(screen.getByRole('status')).toHaveAccessibleName(
      'Chargement du compte',
    );
    expect(screen.getByTestId('account-overview-skeleton')).toBeVisible();
    expect(
      screen.getByTestId('account-overview-skeleton').children,
    ).toHaveLength(1);
    expect(
      screen.getByRole('region', { name: 'Chargement du graphique' }),
    ).toBeVisible();
    expect(screen.getByTestId('account-navigation-skeleton')).toBeVisible();
    expect(screen.getByTestId('account-register-skeleton')).toBeVisible();
  });
});
