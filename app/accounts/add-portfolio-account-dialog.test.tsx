import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import type { PortfolioAccountFormState } from './actions';

const pushMock = jest.fn();
const refreshMock = jest.fn();
const captureAnalyticsEventMock = jest.fn();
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
          accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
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

jest.mock('@/lib/analytics/client', () => ({
  ANALYTICS_EVENTS: {
    accountAdded: 'account_added',
    onboardingStepCompleted: 'onboarding_step_completed',
    portfolioCreated: 'portfolio_created',
  },
  ANALYTICS_ONBOARDING_STEPS: {
    account: 'account',
  },
  ANALYTICS_SOURCES: {
    accounts: 'accounts',
    onboarding: 'onboarding',
  },
  captureAnalyticsEvent: (...args: unknown[]) =>
    captureAnalyticsEventMock(...args),
}));

describe('AddPortfolioAccountDialog', () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    captureAnalyticsEventMock.mockReset();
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
    expect(captureAnalyticsEventMock).toHaveBeenCalledWith('account_added', {
      account_kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      onboarding_step: 'account',
      source: 'accounts',
    });
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('tracks portfolio creation from onboarding account creation', async () => {
    const { AddPortfolioAccountDialog } =
      await import('./add-portfolio-account-dialog');

    render(
      <AddPortfolioAccountDialog
        analyticsSource="onboarding"
        trackPortfolioCreated
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /ajouter un compte/i }));
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Confirmer le compte',
      }),
    );

    expect(captureAnalyticsEventMock).toHaveBeenCalledWith(
      'portfolio_created',
      {
        onboarding_step: 'account',
        source: 'onboarding',
      },
    );
    expect(captureAnalyticsEventMock).toHaveBeenCalledWith(
      'onboarding_step_completed',
      {
        onboarding_step: 'account',
        source: 'onboarding',
      },
    );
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
