/** @jest-environment node */
import type Stripe from 'stripe';
const recordEvent = jest.fn();
const applyRefund = jest.fn();
const transactionMock = jest.fn((fn: (tx: unknown) => unknown) =>
  fn({ tx: true }),
);
jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: (fn: (tx: unknown) => unknown) => transactionMock(fn),
  },
}));
jest.mock('./billing-repository', () => ({
  createStripeWebhookEventInTransaction: (...args: unknown[]) =>
    recordEvent(...args),
}));
jest.mock('./withdrawal-refund-event-repository', () => ({
  applyWithdrawalRefundEvent: (...args: unknown[]) => applyRefund(...args),
}));
import { processWithdrawalRefundEvent } from './withdrawal-refund-sync';
const retrieve = jest.fn();
const stripe = { refunds: { retrieve } } as unknown as Stripe;
const event = {
  type: 'refund.updated',
  id: 'evt_1',
  created: 1700000000,
  data: { object: { id: 're_1', amount: 900000 } },
} as unknown as Stripe.Event;
const remote = {
  id: 're_1',
  charge: 'ch_1',
  payment_intent: 'pi_1',
  amount: 500,
  currency: 'eur',
  status: 'succeeded',
  metadata: { withdrawal_id: 'request-1', withdrawal_refund_id: 'refund-1' },
};
beforeEach(() => {
  jest.clearAllMocks();
  retrieve.mockResolvedValue(remote);
  recordEvent.mockResolvedValue(true);
  applyRefund.mockResolvedValue(true);
});
it('uses retrieved payment state rather than amount/status in the event snapshot', async () => {
  expect(await processWithdrawalRefundEvent(stripe, event)).toEqual({
    ignored: false,
    processed: true,
  });
  expect(applyRefund).toHaveBeenCalledWith(
    { tx: true },
    expect.objectContaining({
      amount: 500,
      chargeId: 'ch_1',
      status: 'succeeded',
    }),
    new Date(1700000000000),
  );
});
it('does not apply duplicate Stripe event IDs', async () => {
  recordEvent.mockResolvedValue(false);
  expect(await processWithdrawalRefundEvent(stripe, event)).toEqual({
    ignored: true,
    processed: false,
  });
  expect(applyRefund).not.toHaveBeenCalled();
});
it.each([
  { amount: -1 },
  { id: 're_other' },
  { payment_intent: null },
  { status: 'unknown' },
  { currency: 'bad currency' },
])('rejects malformed or mismatched remote refund %#', async (change) => {
  retrieve.mockResolvedValue({ ...remote, ...change });
  expect(await processWithdrawalRefundEvent(stripe, event)).toEqual({
    ignored: true,
    processed: false,
  });
  expect(recordEvent).not.toHaveBeenCalled();
});
it('leaves provider failures retryable without marking the event handled', async () => {
  retrieve.mockRejectedValue(new Error('temporary unavailable'));
  await expect(processWithdrawalRefundEvent(stripe, event)).rejects.toThrow(
    'temporary unavailable',
  );
  expect(recordEvent).not.toHaveBeenCalled();
});
