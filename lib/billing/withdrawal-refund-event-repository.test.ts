/** @jest-environment node */
import type { Prisma } from '@/lib/generated/prisma/client';
import { applyWithdrawalRefundEvent } from './withdrawal-refund-event-repository';

const occurredAt = new Date('2026-09-12T12:00:00Z');
const refund = {
  id: 're_own',
  localId: 'refund-1',
  withdrawalId: 'withdrawal-1',
  chargeId: 'ch_own',
  paymentIntentId: 'pi_own',
  amount: 500,
  currency: 'eur',
  status: 'succeeded' as const,
};
const stored = {
  id: 'refund-1',
  withdrawalId: 'withdrawal-1',
  chargeId: 'ch_own',
  paymentIntentId: 'pi_own',
  amountCents: 500,
  currency: 'eur',
  stripeRefundId: null,
  status: 'pending',
  lastEventAt: null,
};
function transaction(record: unknown = stored) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'withdrawal-1' }]),
    billingWithdrawalRefund: {
      findFirst: jest.fn().mockResolvedValue(record),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn().mockResolvedValue([{ status: 'succeeded' }]),
    },
    billingWithdrawal: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  return { tx, prisma: tx as unknown as Prisma.TransactionClient };
}
it('ignores unrelated refunds even with plausible metadata', async () => {
  const { tx, prisma } = transaction(null);
  expect(await applyWithdrawalRefundEvent(prisma, refund, occurredAt)).toBe(
    false,
  );
  expect(tx.billingWithdrawalRefund.updateMany).not.toHaveBeenCalled();
});
it.each([
  { chargeId: 'ch_victim' },
  { paymentIntentId: 'pi_victim' },
  { amount: 600 },
  { currency: 'usd' },
  { withdrawalId: 'other' },
  { id: 're_other' },
])('rejects refund/charge binding mismatch %#', async (changes) => {
  const { tx, prisma } = transaction({ ...stored, stripeRefundId: 're_own' });
  expect(
    await applyWithdrawalRefundEvent(
      prisma,
      { ...refund, ...changes },
      occurredAt,
    ),
  ).toBe(false);
  expect(tx.billingWithdrawalRefund.updateMany).not.toHaveBeenCalled();
});
it('can bind a verified refund arriving before the create response is persisted', async () => {
  const { tx, prisma } = transaction();
  expect(await applyWithdrawalRefundEvent(prisma, refund, occurredAt)).toBe(
    true,
  );
  expect(tx.billingWithdrawalRefund.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      data: {
        stripeRefundId: 're_own',
        status: 'succeeded',
        lastEventAt: occurredAt,
      },
    }),
  );
});
it('ignores older events', async () => {
  const { tx, prisma } = transaction({
    ...stored,
    lastEventAt: new Date(occurredAt.getTime() + 1000),
  });
  expect(await applyWithdrawalRefundEvent(prisma, refund, occurredAt)).toBe(
    false,
  );
  expect(tx.billingWithdrawalRefund.updateMany).not.toHaveBeenCalled();
});
it.each(['failed', 'canceled', 'succeeded'])(
  'never regresses terminal %s to pending',
  async (status) => {
    const { tx, prisma } = transaction({ ...stored, status });
    expect(
      await applyWithdrawalRefundEvent(
        prisma,
        { ...refund, status: 'pending' },
        occurredAt,
      ),
    ).toBe(false);
    expect(tx.billingWithdrawalRefund.updateMany).not.toHaveBeenCalled();
  },
);
it('records a later bank failure after a previously successful refund', async () => {
  const { tx, prisma } = transaction({ ...stored, status: 'succeeded' });
  tx.billingWithdrawalRefund.findMany.mockResolvedValue([{ status: 'failed' }]);
  expect(
    await applyWithdrawalRefundEvent(
      prisma,
      { ...refund, status: 'failed' },
      occurredAt,
    ),
  ).toBe(true);
  expect(tx.billingWithdrawal.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ status: 'MANUAL_REVIEW' }),
    }),
  );
});
