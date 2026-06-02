import { render, screen } from '@testing-library/react';

import { BillingCancellationBanner } from './billing-cancellation-banner';

describe('BillingCancellationBanner', () => {
  it('shows the scheduled cancellation state with a portal action', () => {
    render(
      <BillingCancellationBanner expiresOnLabel="15/08/2026" planLabel="Pro" />,
    );

    expect(
      screen.getByText('Abonnement programmé pour annulation'),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Votre plan Pro reste actif jusqu’au 15/08/2026. Après cette date, les limites gratuites s’appliqueront automatiquement.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Conserver mon abonnement' }),
    ).toBeTruthy();
  });
});
