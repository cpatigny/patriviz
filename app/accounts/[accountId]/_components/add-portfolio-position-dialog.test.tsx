import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';

const refreshMock = jest.fn();
const mockAddPortfolioPositionForm = jest.fn(
  ({
    onSuccess,
  }: {
    onSuccess: (state: {
      position: {
        assetType: string;
        createdAt: Date;
        id: string;
        isin: null;
        label: string;
        symbol: string;
        updatedAt: Date;
      };
      status: 'success';
    }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onSuccess({
          position: {
            assetType: 'CRYPTO',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            id: 'position-1',
            isin: null,
            label: 'Bitcoin',
            symbol: 'BTC',
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
          status: 'success',
        })
      }
    >
      Confirmer le support
    </button>
  ),
);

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
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL&interval=annual');
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO&interval=annual',
    );
    expect(
      screen.queryByRole('button', { name: 'Confirmer le support' }),
    ).not.toBeInTheDocument();
  });

  it('refreshes the route after local optimistic position creation', async () => {
    const { AddPortfolioPositionDialog } =
      await import('./add-portfolio-position-dialog');
    const onPositionCreated = jest.fn();

    render(
      <AddPortfolioPositionDialog
        accountId="account-1"
        accountKind={PORTFOLIO_ACCOUNT_KINDS.crypto}
        onPositionCreated={onPositionCreated}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /ajouter un support/i }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirmer le support' }),
    );

    expect(onPositionCreated).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'position-1',
        label: 'Bitcoin',
      }),
    );
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });
});
