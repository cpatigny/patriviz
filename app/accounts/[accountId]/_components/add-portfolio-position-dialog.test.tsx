import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

const refreshMock = jest.fn();
const mockAddPortfolioPositionForm = jest.fn(() => (
  <button type="button">Confirmer le support</button>
));

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

jest.mock('next/dynamic', () => ({
  __esModule: true,
  default: () => mockAddPortfolioPositionForm,
}));

describe('AddPortfolioPositionDialog', () => {
  beforeEach(() => {
    refreshMock.mockReset();
    mockAddPortfolioPositionForm.mockClear();
  });

  it('opens upgrade choices instead of the support form when the quota is reached', async () => {
    const { AddPortfolioPositionDialog } =
      await import('./add-portfolio-position-dialog');

    render(
      <AddPortfolioPositionDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.lifeInsurance}
        positionLimitReached
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /ajouter un support/i }),
    );

    expect(await screen.findByText('Limite du plan')).toBeVisible();
    expect(screen.getByText('Limite de supports atteinte')).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL');
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO',
    );
    expect(
      screen.queryByRole('button', { name: 'Confirmer le support' }),
    ).not.toBeInTheDocument();
  });
});
