import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { WithdrawalForm } from './withdrawal-form';
import type {
  WithdrawalPreview,
  WithdrawalReceipt,
} from '@/lib/types/withdrawal';

const preview: WithdrawalPreview = {
  status: 'eligible',
  concludedAt: new Date('2026-09-01T10:00:00Z'),
  deadlineAt: new Date('2026-09-15T21:59:59Z'),
  consentProrata: true,
  contractReference: 'sub_own',
  receipt: null,
};
const receipt: WithdrawalReceipt = {
  id: 'withdrawal-1',
  status: 'PENDING_REFUND',
  name: 'Camille Dupont',
  email: 'camille@example.com',
  submittedAt: new Date('2026-09-10T10:00:00Z'),
  concludedAt: preview.concludedAt!,
  deadlineAt: preview.deadlineAt!,
  receiptText: 'Déclaration de rétractation',
  refundAmountCents: 400,
  refundCurrency: 'eur',
  emailStatus: 'PENDING',
  contractReference: 'sub_own',
};
const fetchMock = jest.fn();
const refreshMock = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));
beforeEach(() => {
  fetchMock.mockReset();
  refreshMock.mockReset();
  global.fetch = fetchMock;
});
function show(input: WithdrawalPreview = preview) {
  return render(
    <WithdrawalForm
      preview={input}
      name="Camille Dupont"
      email="camille@example.com"
    />,
  );
}
it('identifies the contract and requires explicit confirmation before submission', () => {
  show();
  expect(screen.getByText('sub_own')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Confirmer la rétractation' }),
  ).toBeDisabled();
  expect(fetchMock).not.toHaveBeenCalled();
});
it('sends declaration fields only and shows a pending refund honestly with downloadable receipt', async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => JSON.parse(JSON.stringify({ withdrawal: receipt })),
  });
  show();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirmer la rétractation' }),
  );
  await screen.findByText('Rétractation enregistrée');
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
    confirmed: true,
    name: 'Camille Dupont',
    email: 'camille@example.com',
    contractReference: 'sub_own',
  });
  expect(screen.getByText(/remboursement est en cours/i)).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: /Télécharger l’accusé/ }),
  ).toHaveAttribute('href', '/api/billing/withdrawal/receipt?id=withdrawal-1');
});
it('does not expose the confirmation action for an expired contract', () => {
  show({ ...preview, status: 'expired' });
  expect(
    screen.queryByRole('button', { name: 'Confirmer la rétractation' }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/délai.*expiré/i)).toBeInTheDocument();
});
it('keeps the declaration visible with a retryable error if the server rejects stale eligibility', async () => {
  fetchMock.mockResolvedValue({
    ok: false,
    json: async () => ({ message: 'Le délai de rétractation est expiré.' }),
  });
  show();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirmer la rétractation' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Le délai de rétractation est expiré.',
  );
  expect(
    screen.queryByText('Rétractation enregistrée'),
  ).not.toBeInTheDocument();
});
it('does not present malformed success as an accepted withdrawal', async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ withdrawal: { id: 'other' } }),
  });
  show();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirmer la rétractation' }),
  );
  await screen.findByRole('alert');
  expect(
    screen.queryByText('Rétractation enregistrée'),
  ).not.toBeInTheDocument();
});
it('disables double submission while awaiting the server', async () => {
  let resolveResponse: (value: unknown) => void = () => {};
  fetchMock.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveResponse = resolve;
      }),
  );
  show();
  fireEvent.click(screen.getByRole('checkbox'));
  const button = screen.getByRole('button', {
    name: 'Confirmer la rétractation',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  resolveResponse({
    ok: true,
    json: async () => JSON.parse(JSON.stringify({ withdrawal: receipt })),
  });
  await waitFor(() =>
    expect(screen.getByText('Rétractation enregistrée')).toBeInTheDocument(),
  );
});
it('shows a stored receipt after expiry without reopening the withdrawal action', () => {
  show({ ...preview, status: 'accepted', receipt });
  expect(screen.getByText('Rétractation enregistrée')).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Confirmer la rétractation' }),
  ).not.toBeInTheDocument();
});

it('shows updated payment and email states from refreshed server props', () => {
  const { rerender } = show({ ...preview, status: 'accepted', receipt });
  rerender(
    <WithdrawalForm
      preview={{
        ...preview,
        status: 'accepted',
        receipt: { ...receipt, status: 'COMPLETED', emailStatus: 'sent' },
      }}
      name={receipt.name}
      email={receipt.email}
    />,
  );
  expect(screen.getByText(/Stripe a confirmé le remboursement/)).toBeVisible();
  expect(screen.queryByText(/remboursement est en cours/)).toBeNull();
  expect(screen.getByText(/transmis au service d’envoi/)).toBeVisible();
});

it('keeps the POST acknowledgment when same-contract props refresh during submission', async () => {
  let resolveResponse: (value: unknown) => void = () => {};
  fetchMock.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveResponse = resolve;
      }),
  );
  const { rerender } = show();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirmer la rétractation' }),
  );
  rerender(
    <WithdrawalForm
      preview={{ ...preview }}
      name={receipt.name}
      email={receipt.email}
    />,
  );
  resolveResponse({
    ok: true,
    json: async () => JSON.parse(JSON.stringify({ withdrawal: receipt })),
  });
  expect(await screen.findByText('Rétractation enregistrée')).toBeVisible();
  rerender(
    <WithdrawalForm
      preview={{ ...preview, contractReference: 'sub_new' }}
      name={receipt.name}
      email={receipt.email}
    />,
  );
  expect(screen.queryByText('Rétractation enregistrée')).toBeNull();
});

it('allows manual refresh and bounds automatic refresh while waiting', () => {
  jest.useFakeTimers();
  try {
    const { unmount } = show({ ...preview, status: 'accepted', receipt });
    fireEvent.click(
      screen.getByRole('button', { name: 'Actualiser le suivi' }),
    );
    expect(refreshMock).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(15_000));
    expect(refreshMock).toHaveBeenCalledTimes(2);
    act(() => jest.advanceTimersByTime(15_000 * 100));
    const calls = refreshMock.mock.calls.length;
    expect(calls).toBeLessThanOrEqual(21);
    act(() => jest.advanceTimersByTime(60_000));
    expect(refreshMock).toHaveBeenCalledTimes(calls);
    unmount();
  } finally {
    jest.useRealTimers();
  }
});

it('does not poll settled payment and email or keep polling after unmount', () => {
  jest.useFakeTimers();
  try {
    const { unmount } = show({
      ...preview,
      status: 'accepted',
      receipt: { ...receipt, status: 'COMPLETED', emailStatus: 'sent' },
    });
    act(() => jest.advanceTimersByTime(60_000));
    expect(refreshMock).not.toHaveBeenCalled();
    unmount();
    const pending = show({ ...preview, status: 'accepted', receipt });
    pending.unmount();
    act(() => jest.advanceTimersByTime(60_000));
    expect(refreshMock).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});
