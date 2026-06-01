import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { BillingCancellationBanner } from './billing-cancellation-banner';

const refreshMock = jest.fn();
const fetchMock = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

describe('BillingCancellationBanner', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    refreshMock.mockReset();
    global.fetch = fetchMock;
  });

  it('resumes the scheduled cancellation and refreshes billing state', async () => {
    fetchMock.mockResolvedValue(createJsonResponse({ ok: true }, true));

    render(
      <BillingCancellationBanner expiresOnLabel="15/08/2026" planLabel="Pro" />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ne pas annuler' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/billing/subscription/resume',
        { method: 'POST' },
      );
    });
    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it('shows the server error when the resume request fails', async () => {
    fetchMock.mockResolvedValue(
      createJsonResponse(
        { message: 'Aucune annulation n’est programmée pour cet abonnement.' },
        false,
      ),
    );

    render(
      <BillingCancellationBanner expiresOnLabel="15/08/2026" planLabel="Pro" />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ne pas annuler' }));

    expect(
      await screen.findByText(
        'Aucune annulation n’est programmée pour cet abonnement.',
      ),
    ).toBeTruthy();
    expect(refreshMock).not.toHaveBeenCalled();
  });
});

function createJsonResponse(body: Record<string, unknown>, ok: boolean) {
  return {
    ok,
    text: async () => JSON.stringify(body),
  } as Response;
}
