/** @jest-environment node */
import {
  getWithdrawalPreview,
  submitWithdrawal,
  resumeWithdrawal,
} from './withdrawal-workflow';
import {
  findWithdrawalIdentity,
  findOwnedWithdrawal,
  findMatchingServiceConsent,
  acceptWithdrawal,
  claimWithdrawal,
  findWithdrawalById,
  saveWithdrawalPaymentPlan,
  updateWithdrawalOperation,
  updateWithdrawalRefund,
  finalizeWithdrawalOperation,
  type WithdrawalRecord,
} from './withdrawal-repository';
import { getStripeClient } from './stripe';
jest.mock('./withdrawal-repository');
jest.mock('./stripe');
const identity = { profileId: 'profile', userId: 'user' };
const retrieve = jest.fn();
const customer = jest.fn();
beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getStripeClient).mockReturnValue({
    subscriptions: { retrieve },
    customers: { retrieve: customer },
  } as never);
  jest.mocked(findWithdrawalIdentity).mockResolvedValue({
    email: 'user@example.com',
    profile: {
      billingSubscription: {
        stripeCustomerId: 'cus_1',
        stripeSubscriptionId: 'sub_1',
      },
    },
  } as never);
  jest.mocked(findOwnedWithdrawal).mockResolvedValue(null);
  jest.mocked(findMatchingServiceConsent).mockResolvedValue(null);
  retrieve.mockResolvedValue({
    id: 'sub_1',
    created: Math.floor(Date.now() / 1000) - 86400,
    customer: 'cus_1',
    metadata: { profileId: 'profile' },
    status: 'active',
    trial_end: null,
  });
  customer.mockResolvedValue({
    id: 'cus_1',
    metadata: { profileId: 'profile' },
  });
});
it('uses subscription creation rather than trial conversion or renewal periods', async () => {
  retrieve.mockResolvedValue({
    id: 'sub_1',
    created: Math.floor(Date.now() / 1000) - 86400 * 30,
    customer: 'cus_1',
    metadata: { profileId: 'profile' },
    status: 'active',
    trial_end: Math.floor(Date.now() / 1000),
    current_period_start: Math.floor(Date.now() / 1000),
  });
  expect((await getWithdrawalPreview(identity)).status).toBe('expired');
});
it('fails closed on another customer or metadata identity', async () => {
  customer.mockResolvedValue({
    id: 'cus_1',
    metadata: { profileId: 'victim' },
  });
  expect((await getWithdrawalPreview(identity)).status).toBe('unavailable');
  expect(acceptWithdrawal).not.toHaveBeenCalled();
});
it('rejects forged contact email before persisting or paying', async () => {
  expect(
    await submitWithdrawal(identity, {
      name: 'Alice',
      email: 'attacker@example.com',
      contractReference: 'sub_1',
    }),
  ).toEqual({ ok: false, code: 'INVALID_IDENTITY' });
  expect(acceptWithdrawal).not.toHaveBeenCalled();
});
it('rejects malformed subscription dates rather than inventing an anchor', async () => {
  retrieve.mockResolvedValue({
    id: 'sub_1',
    created: NaN,
    customer: 'cus_1',
    metadata: { profileId: 'profile' },
  });
  expect((await getWithdrawalPreview(identity)).status).toBe('unavailable');
});
it('legacy subscriptions do not fabricate immediate-service consent', async () => {
  expect(await getWithdrawalPreview(identity)).toMatchObject({
    status: 'eligible',
    consentProrata: false,
    contractReference: 'sub_1',
  });
});

it('distinguishes no contract from provider failure and preserves history for a replacement contract', async () => {
  retrieve.mockRejectedValueOnce(new Error('Provider unavailable'));
  expect((await getWithdrawalPreview(identity)).status).toBe('unavailable');
  jest.mocked(findOwnedWithdrawal).mockResolvedValue({
    id: 'old-receipt',
    subscriptionId: 'sub_old',
  } as never);
  expect(await getWithdrawalPreview(identity)).toMatchObject({
    status: 'eligible',
    hasHistory: true,
    receipt: null,
    contractReference: 'sub_1',
  });
  retrieve.mockRejectedValueOnce(new Error('Provider unavailable'));
  expect(await getWithdrawalPreview(identity)).toMatchObject({
    status: 'unavailable',
    hasHistory: true,
  });
  jest.mocked(findOwnedWithdrawal).mockResolvedValue(null);
  jest.mocked(findWithdrawalIdentity).mockResolvedValue({
    email: 'user@example.com',
    profile: { billingSubscription: null },
  } as never);
  expect(await getWithdrawalPreview(identity)).toMatchObject({
    status: 'no_contract',
    hasHistory: false,
  });
});

it('rejects a stale declaration replay after the user subscribes to a different contract', async () => {
  jest.mocked(findWithdrawalIdentity).mockResolvedValue({
    email: 'user@example.com',
    profile: {
      billingSubscription: {
        stripeCustomerId: 'cus_1',
        stripeSubscriptionId: 'sub_2',
      },
    },
  } as never);
  expect(
    await submitWithdrawal(identity, {
      name: 'Alice',
      email: 'user@example.com',
      contractReference: 'sub_1',
    }),
  ).toEqual({ ok: false, code: 'NOT_ELIGIBLE' });
  expect(acceptWithdrawal).not.toHaveBeenCalled();
  expect(claimWithdrawal).not.toHaveBeenCalled();
  expect(retrieve).not.toHaveBeenCalled();
});

describe('durable money processing', () => {
  const now = Math.floor(Date.now() / 1000);
  let record: WithdrawalRecord;
  const refundList = jest.fn();
  const refundCreate = jest.fn();
  const refundRetrieve = jest.fn();
  const cancel = jest.fn();
  const chargeRetrieve = jest.fn();
  beforeEach(() => {
    record = {
      id: 'request',
      ...identity,
      subscriptionId: 'sub_1',
      customerId: 'cus_1',
      concludedAt: new Date((now - 86400) * 1000),
      submittedAt: new Date(now * 1000),
      consentId: null,
      claimToken: 'token',
      paymentPlanAt: null,
      refunds: [],
    } as never;
    retrieve.mockResolvedValue({
      id: 'sub_1',
      created: now - 86400,
      customer: 'cus_1',
      metadata: { profileId: 'profile' },
      status: 'active',
      trial_end: null,
    });
    const invoice = {
      id: 'in_1',
      customer: 'cus_1',
      parent: { subscription_details: { subscription: 'sub_1' } },
      amount_paid: 1000,
      status: 'paid',
      total: 1000,
      currency: 'eur',
      starting_balance: 0,
      ending_balance: 0,
      pre_payment_credit_notes_amount: 0,
      post_payment_credit_notes_amount: 0,
      lines: {
        has_more: false,
        data: [
          {
            amount: 1000,
            parent: {
              subscription_item_details: {
                subscription: 'sub_1',
                proration: false,
              },
            },
            period: { start: now - 86400, end: now + 86400 * 29 },
          },
        ],
      },
    };
    const payment = {
      invoice: 'in_1',
      amount_paid: 1000,
      currency: 'eur',
      payment: { type: 'payment_intent', payment_intent: 'pi_1' },
    };
    chargeRetrieve.mockResolvedValue({
      id: 'ch_1',
      customer: 'cus_1',
      payment_intent: 'pi_1',
      paid: true,
      captured: true,
      disputed: false,
      amount: 1000,
      amount_refunded: 0,
      currency: 'eur',
    });
    refundList.mockResolvedValue({ has_more: false, data: [] });
    refundCreate.mockImplementation(async () => ({
      id: 're_1',
      charge: 'ch_1',
      amount: record.refunds[0]?.amountCents,
      currency: 'eur',
      status: 'succeeded',
      metadata: { withdrawal_refund_id: 'local-refund' },
    }));
    jest.mocked(getStripeClient).mockReturnValue({
      subscriptions: { retrieve, cancel },
      customers: { retrieve: customer },
      invoices: {
        list: () => ({
          async *[Symbol.asyncIterator]() {
            yield invoice;
          },
        }),
      },
      invoicePayments: {
        list: jest.fn().mockResolvedValue({ has_more: false, data: [payment] }),
      },
      paymentIntents: {
        retrieve: jest.fn().mockResolvedValue({
          customer: 'cus_1',
          status: 'succeeded',
          amount_received: 1000,
          currency: 'eur',
          latest_charge: 'ch_1',
        }),
      },
      charges: { retrieve: chargeRetrieve },
      refunds: {
        list: refundList,
        create: refundCreate,
        retrieve: refundRetrieve,
      },
    } as never);
    jest.mocked(claimWithdrawal).mockImplementation(async () => record);
    jest.mocked(findWithdrawalById).mockImplementation(async () => record);
    jest
      .mocked(saveWithdrawalPaymentPlan)
      .mockImplementation(async (_record, payments) => {
        record.paymentPlanAt = new Date();
        record.refunds = payments.map((payment, index) => ({
          ...payment,
          id: index === 0 ? 'local-refund' : `local-refund-${index}`,
          withdrawalId: record.id,
          idempotencyKey: 'stable',
          attemptedAt: null,
          stripeRefundId: null,
          status: 'planned',
          lastEventAt: null,
        }));
        return record;
      });
    jest.mocked(updateWithdrawalRefund).mockImplementation(async (id, data) => {
      const refund = record.refunds.find((item) => item.id === id)!;
      Object.assign(refund, data);
      return refund;
    });
    jest
      .mocked(updateWithdrawalOperation)
      .mockImplementation(async (_record, data) => {
        Object.assign(record, data);
        return 1;
      });
    jest.mocked(finalizeWithdrawalOperation).mockImplementation(async () => {
      record.status = record.refunds.every(
        (refund) => refund.status === 'succeeded',
      )
        ? 'COMPLETED'
        : 'PENDING_REFUND';
      return record;
    });
  });
  it('persists the entire cash plan before issuing a legacy full refund and cancels without credit', async () => {
    await resumeWithdrawal('request');
    expect(cancel).toHaveBeenCalledWith(
      'sub_1',
      { invoice_now: false, prorate: false },
      { idempotencyKey: 'withdrawal/request/cancel' },
    );
    expect(saveWithdrawalPaymentPlan).toHaveBeenCalledWith(expect.anything(), [
      expect.objectContaining({ amountCents: 1000, chargeId: 'ch_1' }),
    ]);
    expect(
      jest.mocked(saveWithdrawalPaymentPlan).mock.invocationCallOrder[0],
    ).toBeLessThan(refundCreate.mock.invocationCallOrder[0]!);
    expect(record.status).toBe('COMPLETED');
  });
  it('keeps pending refunds pending and does not claim payment completion', async () => {
    refundCreate.mockResolvedValue({
      id: 're_1',
      charge: 'ch_1',
      amount: 1000,
      currency: 'eur',
      status: 'pending',
      metadata: { withdrawal_refund_id: 'local-refund' },
    });
    await resumeWithdrawal('request');
    expect(record.status).toBe('PENDING_REFUND');
  });
  it('rejects a different customer charge without moving money', async () => {
    chargeRetrieve.mockResolvedValue({
      customer: 'victim',
      payment_intent: 'pi_1',
      paid: true,
      captured: true,
      amount: 1000,
      currency: 'eur',
    });
    await resumeWithdrawal('request');
    expect(record.status).toBe('MANUAL_REVIEW');
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('recovers an uncertain old request by remote metadata without issuing another refund', async () => {
    record.paymentPlanAt = new Date();
    record.refunds = [
      {
        id: 'local-refund',
        withdrawalId: 'request',
        invoiceId: 'in_1',
        chargeId: 'ch_1',
        paymentIntentId: 'pi_1',
        currency: 'eur',
        amountCents: 1000,
        priorRefundAmountCents: 0,
        status: 'planned',
        stripeRefundId: null,
        attemptedAt: new Date(Date.now() - 86400000 * 2),
        idempotencyKey: 'stable',
        lastEventAt: null,
      },
    ];
    refundList.mockResolvedValue({
      has_more: false,
      data: [
        {
          id: 're_1',
          charge: 'ch_1',
          amount: 1000,
          currency: 'eur',
          status: 'succeeded',
          metadata: { withdrawal_refund_id: 'local-refund' },
        },
      ],
    });
    await resumeWithdrawal('request');
    expect(refundCreate).not.toHaveBeenCalled();
    expect(record.status).toBe('COMPLETED');
  });
  it('does not recreate an uncertain refund after the Stripe idempotency lifetime', async () => {
    record.paymentPlanAt = new Date();
    record.refunds = [
      {
        id: 'local-refund',
        withdrawalId: 'request',
        invoiceId: 'in_1',
        chargeId: 'ch_1',
        paymentIntentId: 'pi_1',
        currency: 'eur',
        amountCents: 1000,
        priorRefundAmountCents: 0,
        status: 'planned',
        stripeRefundId: null,
        attemptedAt: new Date(Date.now() - 86400000 * 2),
        idempotencyKey: 'stable',
        lastEventAt: null,
      },
    ];
    await resumeWithdrawal('request');
    expect(refundCreate).not.toHaveBeenCalled();
    expect(record.status).toBe('MANUAL_REVIEW');
  });
  it('does not create a refund when the operation claim belongs to another worker', async () => {
    jest.mocked(claimWithdrawal).mockResolvedValue(null);
    await resumeWithdrawal('request');
    expect(cancel).not.toHaveBeenCalled();
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('keeps accepted operations resumable after a cancellation timeout', async () => {
    cancel.mockRejectedValue(new Error('timeout'));
    await resumeWithdrawal('request');
    expect(record.status).toBe('ACCEPTED');
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('allows a previously accepted withdrawal to finish after customer deletion', async () => {
    customer.mockResolvedValue({ id: 'cus_1', deleted: true });
    await resumeWithdrawal('request');
    expect(record.status).toBe('COMPLETED');
    expect(refundCreate).toHaveBeenCalled();
  });
  it('refuses to freeze an empty refund plan while an invoice could still collect payment', async () => {
    const stripe = getStripeClient();
    stripe.invoices.list = jest.fn(() => ({
      async *[Symbol.asyncIterator]() {
        yield {
          id: 'in_open',
          status: 'open',
          customer: 'cus_1',
          parent: { subscription_details: { subscription: 'sub_1' } },
          amount_paid: 0,
        };
      },
    })) as never;
    await resumeWithdrawal('request');
    expect(record.status).toBe('MANUAL_REVIEW');
    expect(saveWithdrawalPaymentPlan).not.toHaveBeenCalled();
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('requires manual reconciliation when another refund appears after the plan was persisted', async () => {
    refundList
      .mockResolvedValueOnce({ has_more: false, data: [] })
      .mockResolvedValue({
        has_more: false,
        data: [
          {
            id: 'external',
            charge: 'ch_1',
            amount: 10,
            currency: 'eur',
            status: 'succeeded',
            metadata: {},
          },
        ],
      });
    record.consentId = 'consent';
    await resumeWithdrawal('request');
    expect(record.status).toBe('MANUAL_REVIEW');
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('uses actual discounted cash and prior refunds when consent authorizes prorata', async () => {
    record.consentId = 'consent';
    await resumeWithdrawal('request');
    expect(refundCreate).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 967 }),
      expect.anything(),
    );
  });
  it('does not automate split invoice payments', async () => {
    jest
      .mocked(getStripeClient().invoicePayments.list)
      .mockResolvedValue({ has_more: false, data: [] } as never);
    await resumeWithdrawal('request');
    expect(record.status).toBe('MANUAL_REVIEW');
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('cancels but leaves money to manual review when another app refund already owns the operation', async () => {
    record.errorCode = 'ADMIN_REFUND_IN_PROGRESS';
    await resumeWithdrawal('request');
    expect(cancel).toHaveBeenCalled();
    expect(record.status).toBe('MANUAL_REVIEW');
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('preserves an admin refund conflict through a cancellation timeout', async () => {
    record.errorCode = 'ADMIN_REFUND_IN_PROGRESS';
    cancel.mockRejectedValue(new Error('timeout'));
    await resumeWithdrawal('request');
    expect(record.errorCode).toBe('ADMIN_REFUND_IN_PROGRESS');
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('requires review for credit/proration upgrade invoice lines', async () => {
    const stripe = getStripeClient();
    stripe.invoices.list = jest.fn(() => ({
      async *[Symbol.asyncIterator]() {
        yield {
          id: 'in_upgrade',
          status: 'paid',
          customer: 'cus_1',
          parent: { subscription_details: { subscription: 'sub_1' } },
          amount_paid: 1000,
          total: 1000,
          starting_balance: 0,
          ending_balance: 0,
          pre_payment_credit_notes_amount: 0,
          post_payment_credit_notes_amount: 0,
          lines: {
            has_more: false,
            data: [
              {
                amount: 1000,
                parent: {
                  subscription_item_details: {
                    subscription: 'sub_1',
                    proration: true,
                  },
                },
                period: { start: now, end: now + 1000 },
              },
            ],
          },
        };
      },
    })) as never;
    await resumeWithdrawal('request');
    expect(record.status).toBe('MANUAL_REVIEW');
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('requires reconciliation of another pending refund instead of permanently deducting money that could fail', async () => {
    refundList.mockResolvedValue({
      has_more: false,
      data: [
        {
          id: 'external',
          charge: 'ch_1',
          amount: 100,
          currency: 'eur',
          status: 'pending',
          metadata: {},
        },
      ],
    });
    await resumeWithdrawal('request');
    expect(record.status).toBe('MANUAL_REVIEW');
    expect(saveWithdrawalPaymentPlan).not.toHaveBeenCalled();
    expect(refundCreate).not.toHaveBeenCalled();
  });
  it('rejects a malformed existing cash refund before moving money', async () => {
    refundList.mockResolvedValue({
      has_more: false,
      data: [
        {
          id: 'bad',
          charge: 'ch_1',
          amount: -10,
          currency: 'eur',
          status: 'succeeded',
        },
      ],
    });
    await resumeWithdrawal('request');
    expect(record.status).toBe('MANUAL_REVIEW');
    expect(refundCreate).not.toHaveBeenCalled();
  });
});
