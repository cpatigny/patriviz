import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import type { PortfolioAccountFormState } from './actions';

const pushMock = jest.fn();
const refreshMock = jest.fn();
const mockAddPortfolioAccountForm = jest.fn(
  ({
    onSuccess,
    successMode,
  }: {
    onSuccess?: ((state: PortfolioAccountFormState) => void) | undefined;
    successMode?: 'close' | 'reset' | undefined;
  }) => (
    <button
      type="button"
      data-success-mode={successMode}
      onClick={() =>
        onSuccess?.({
          accountId: 'account-created',
          focusField: null,
          message: 'PEA ajouté.',
          nameError: null,
          openedAtError: null,
          status: 'success',
        })
      }
    >
      Confirmer le compte
    </button>
  ),
);

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

jest.mock('next/dynamic', () => ({
  __esModule: true,
  default: () => mockAddPortfolioAccountForm,
}));

jest.mock('./actions', () => ({
  createPortfolioAccountAction: jest.fn(),
}));

describe('AddPortfolioAccountDialog', () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    mockAddPortfolioAccountForm.mockClear();
  });

  it('redirects to the created account after a successful creation', async () => {
    const { AddPortfolioAccountDialog } =
      await import('./add-portfolio-account-dialog');

    render(<AddPortfolioAccountDialog />);

    fireEvent.click(screen.getByRole('button', { name: /ajouter un compte/i }));

    const confirmButton = await screen.findByRole('button', {
      name: 'Confirmer le compte',
    });

    expect(confirmButton).toHaveAttribute('data-success-mode', 'close');

    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/accounts/account-created');
    });
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('opens upgrade choices instead of the account form when the quota is reached', async () => {
    const { AddPortfolioAccountDialog } =
      await import('./add-portfolio-account-dialog');

    render(<AddPortfolioAccountDialog portfolioAccountLimitReached />);

    fireEvent.click(screen.getByRole('button', { name: /ajouter un compte/i }));

    expect(await screen.findByText('Limite du plan')).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Choisir Essentiel/i }),
    ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL&interval=annual');
    expect(screen.getByRole('link', { name: /Choisir Pro/i })).toHaveAttribute(
      'href',
      '/checkout/plan?plan=PRO&interval=annual',
    );
    expect(
      screen.queryByRole('button', { name: 'Confirmer le compte' }),
    ).not.toBeInTheDocument();
  });
});
