import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import CalculationMethodPage, { metadata } from './page';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => <div data-testid="public-header" />,
}));

describe('CalculationMethodPage', () => {
  it('sets clear expectations around estimates and limits', async () => {
    render(await CalculationMethodPage());

    expect(metadata.title).toBe('Méthode de calcul');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Des chiffres utiles, à lire comme des estimations.',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/Les calculs partent de ce que vous ajoutez/u),
    ).toBeVisible();
    expect(screen.getByText(/pas à décider à votre place/u)).toBeVisible();
    expect(
      screen.getByText(/ne remplacent pas les documents officiels/u),
    ).toBeVisible();
    expect(screen.queryByText(/endpoint/u)).toBeNull();
    expect(
      document.querySelector('script[type="application/ld+json"]'),
    ).toHaveTextContent('BreadcrumbList');
  });
});
