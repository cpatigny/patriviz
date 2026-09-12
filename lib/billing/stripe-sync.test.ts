/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const createStripeWebhookEventInTransactionMock = jest.fn();
const recordBillingFirstPaymentInTransactionMock = jest.fn();
const findBillingSubscriptionsByStripeReferencesInTransactionMock = jest.fn();
const updateBillingSubscriptionFromStripeEventInTransactionMock = jest.fn();
const upsertBillingSubscriptionMock = jest.fn();
const upsertBillingSubscriptionFromStripeEventInTransactionMock = jest.fn();
const writeServerLogMock = jest.fn();
const processWithdrawalRefundEventMock = jest.fn();

jest.mock('./withdrawal-refund-sync', () => ({
  WITHDRAWAL_REFUND_EVENTS: [
    'refund.created',
    'refund.updated',
    'refund.failed',
  ],
  processWithdrawalRefundEvent: processWithdrawalRefundEventMock,
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: (callback: (transaction: unknown) => unknown) =>
      callback({ transaction: true }),
  },
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
    STRIPE_PRO_PRICE_ID: 'price_pro',
  }),
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

jest.mock('./billing-repository', () => ({
  recordBillingFirstPaymentInTransaction:
    recordBillingFirstPaymentInTransactionMock,
  createStripeWebhookEventInTransaction:
    createStripeWebhookEventInTransactionMock,
  findBillingSubscriptionsByStripeReferencesInTransaction:
    findBillingSubscriptionsByStripeReferencesInTransactionMock,
  updateBillingSubscriptionFromStripeEventInTransaction:
    updateBillingSubscriptionFromStripeEventInTransactionMock,
  upsertBillingSubscription: upsertBillingSubscriptionMock,
  upsertBillingSubscriptionFromStripeEventInTransaction:
    upsertBillingSubscriptionFromStripeEventInTransactionMock,
}));

describe('stripe webhook sync', () => {
  it.each(['refund.created', 'refund.updated', 'refund.failed'])(
    'routes %s through verified withdrawal refund processing',
    async (type) => {
      processWithdrawalRefundEventMock.mockResolvedValue({
        processed: true,
        ignored: false,
      } as never);
      const { processStripeWebhookEvent } = await import('./stripe-sync');
      const event = {
        type,
        id: 'evt_refund',
        created: 123456,
        data: { object: { id: 're_own' } },
      };
      const result = await processStripeWebhookEvent(
        {} as never,
        event as never,
      );
      expect(result).toEqual({ processed: true, ignored: false });
      expect(processWithdrawalRefundEventMock).toHaveBeenCalledWith({}, event);
    },
  );
  const stripeMock = {
    subscriptions: {
      retrieve: jest.fn(),
    },
  };

  beforeEach(() => {
    recordBillingFirstPaymentInTransactionMock.mockReset();
    recordBillingFirstPaymentInTransactionMock.mockResolvedValue(true as never);
    createStripeWebhookEventInTransactionMock.mockReset();
    findBillingSubscriptionsByStripeReferencesInTransactionMock.mockReset();
    updateBillingSubscriptionFromStripeEventInTransactionMock.mockReset();
    upsertBillingSubscriptionMock.mockReset();
    upsertBillingSubscriptionFromStripeEventInTransactionMock.mockReset();
    writeServerLogMock.mockReset();
    stripeMock.subscriptions.retrieve.mockReset();
    createStripeWebhookEventInTransactionMock.mockResolvedValue(true as never);
    findBillingSubscriptionsByStripeReferencesInTransactionMock.mockResolvedValue(
      [] as never,
    );
    updateBillingSubscriptionFromStripeEventInTransactionMock.mockResolvedValue(
      {
        applied: true,
        subscription: {},
      } as never,
    );
    upsertBillingSubscriptionFromStripeEventInTransactionMock.mockResolvedValue(
      {
        applied: true,
        subscription: {},
      } as never,
    );
  });

  it.each([
    {
      amountPaid: 1000,
      type: 'invoice.payment_succeeded' as const,
      paid: true,
    },
    { amountPaid: 0, type: 'invoice.payment_succeeded' as const, paid: false },
    { amountPaid: 1000, type: 'invoice.payment_failed' as const, paid: false },
  ])(
    'records a durable payment only for positive succeeded invoices: $type/$amountPaid',
    async ({ amountPaid, type, paid }) => {
      const { processStripeWebhookEvent } = await import('./stripe-sync');
      stripeMock.subscriptions.retrieve.mockResolvedValue(
        createSubscriptionEvent({
          eventId: 'evt_state',
          metadataProfileId: 'profile-paid',
          priceId: 'price_pro',
          status: 'active',
        }).data.object as never,
      );
      // A newer subscription event already exists; payment history must survive
      // independently from the subscription state ordering guard.
      upsertBillingSubscriptionFromStripeEventInTransactionMock.mockResolvedValue(
        { applied: false } as never,
      );
      await processStripeWebhookEvent(
        stripeMock as never,
        createInvoiceEvent({
          eventId: 'evt_invoice_paid',
          subscriptionId: 'sub_123',
          type,
          amountPaid,
        }) as never,
      );
      if (paid) {
        expect(recordBillingFirstPaymentInTransactionMock).toHaveBeenCalledWith(
          expect.anything(),
          { profileId: 'profile-paid', paidAt: new Date(1_780_000_000 * 1000) },
        );
      } else {
        expect(
          recordBillingFirstPaymentInTransactionMock,
        ).not.toHaveBeenCalled();
      }
    },
  );

  it('ignores duplicate webhook events cleanly', async () => {
    createStripeWebhookEventInTransactionMock.mockResolvedValue(false as never);
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    const result = await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_duplicate',
        priceId: 'price_essential',
        status: 'active',
      }) as never,
    );

    expect(result).toEqual({ ignored: true, processed: false });
    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).not.toHaveBeenCalled();
  });

  it('uses subscription metadata profileId before local Stripe reference fallbacks', async () => {
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_metadata',
        metadataProfileId: 'profile-from-metadata',
        priceId: 'price_pro',
        status: 'active',
      }) as never,
    );

    expect(
      findBillingSubscriptionsByStripeReferencesInTransactionMock,
    ).not.toHaveBeenCalled();
    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        plan: 'PRO',
        profileId: 'profile-from-metadata',
        subscriptionStatus: 'ACTIVE',
      }),
    );
  });

  it('falls back to a known local Stripe subscription id when metadata is absent', async () => {
    findBillingSubscriptionsByStripeReferencesInTransactionMock.mockResolvedValue(
      [
        createBillingSubscriptionSummary({
          profileId: 'profile-from-subscription',
          stripeSubscriptionId: 'sub_123',
        }),
      ] as never,
    );
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_subscription_fallback',
        metadataProfileId: null,
        priceId: 'price_pro',
        status: 'active',
      }) as never,
    );

    expect(
      findBillingSubscriptionsByStripeReferencesInTransactionMock,
    ).toHaveBeenCalledWith(expect.anything(), {
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
    });
    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        profileId: 'profile-from-subscription',
      }),
    );
  });

  it('falls back to a known local Stripe customer id when metadata is absent', async () => {
    findBillingSubscriptionsByStripeReferencesInTransactionMock.mockResolvedValue(
      [
        createBillingSubscriptionSummary({
          profileId: 'profile-from-customer',
          stripeSubscriptionId: null,
        }),
      ] as never,
    );
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_customer_fallback',
        metadataProfileId: null,
        priceId: 'price_essential',
        status: 'active',
      }) as never,
    );

    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        plan: 'ESSENTIAL',
        profileId: 'profile-from-customer',
      }),
    );
  });

  it('logs and ignores supported events that cannot be linked to one profile', async () => {
    findBillingSubscriptionsByStripeReferencesInTransactionMock.mockResolvedValue(
      [
        createBillingSubscriptionSummary({ profileId: 'profile-1' }),
        createBillingSubscriptionSummary({ profileId: 'profile-2' }),
      ] as never,
    );
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    const result = await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_ambiguous',
        metadataProfileId: null,
        priceId: 'price_pro',
        status: 'active',
      }) as never,
    );

    expect(result).toEqual({ ignored: true, processed: false });
    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).not.toHaveBeenCalled();
    expect(writeServerLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'billing.stripe_reference_ambiguous',
        level: 'warn',
      }),
    );
    expect(writeServerLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'billing.stripe_webhook_unresolved',
        level: 'warn',
      }),
    );
  });

  it('syncs upgrade ESSENTIAL to PRO from subscription.updated', async () => {
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_upgrade',
        priceId: 'price_pro',
        status: 'active',
      }) as never,
    );

    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        plan: 'PRO',
        priceId: 'price_pro',
        stripeEventCreatedAt: new Date(1_780_000_000 * 1000),
        subscriptionStatus: 'ACTIVE',
      }),
    );
  });

  it('syncs downgrade PRO to ESSENTIAL from subscription.updated', async () => {
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_downgrade',
        priceId: 'price_essential',
        status: 'active',
      }) as never,
    );

    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        plan: 'ESSENTIAL',
        priceId: 'price_essential',
        subscriptionStatus: 'ACTIVE',
      }),
    );
  });

  it('keeps paid access while Stripe reports past_due', async () => {
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_past_due',
        priceId: 'price_pro',
        status: 'past_due',
      }) as never,
    );

    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        plan: 'PRO',
        subscriptionStatus: 'PAST_DUE',
      }),
    );
  });

  it('syncs a subscription scheduled for cancellation from cancel_at', async () => {
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        cancelAt: 1_782_777_600,
        cancelAtPeriodEnd: false,
        eventId: 'evt_cancel_at',
        omitItemPeriodEnd: true,
        priceId: 'price_pro',
        status: 'active',
      }) as never,
    );

    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        cancelAtPeriodEnd: true,
        currentPeriodEnd: new Date(1_782_777_600 * 1000),
        plan: 'PRO',
        subscriptionStatus: 'ACTIVE',
      }),
    );
  });

  it('falls back to FREE for unpaid and deleted subscriptions', async () => {
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_unpaid',
        priceId: 'price_pro',
        status: 'unpaid',
      }) as never,
    );
    await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        eventId: 'evt_deleted',
        priceId: 'price_pro',
        status: 'canceled',
        type: 'customer.subscription.deleted',
      }) as never,
    );

    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      expect.objectContaining({
        plan: 'FREE',
        subscriptionStatus: 'UNPAID',
      }),
    );
    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.objectContaining({
        cancelAtPeriodEnd: false,
        plan: 'FREE',
        subscriptionStatus: 'CANCELED',
      }),
    );
  });

  it('retrieves invoice subscriptions and applies the same subscription normalizer', async () => {
    stripeMock.subscriptions.retrieve.mockResolvedValue(
      createStripeSubscription({
        metadataProfileId: null,
        priceId: 'price_pro',
        status: 'active',
      }) as never,
    );
    findBillingSubscriptionsByStripeReferencesInTransactionMock.mockResolvedValue(
      [
        createBillingSubscriptionSummary({ profileId: 'profile-from-invoice' }),
      ] as never,
    );
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    await processStripeWebhookEvent(
      stripeMock as never,
      createInvoiceEvent({
        eventId: 'evt_invoice',
        subscriptionId: 'sub_123',
        type: 'invoice.payment_failed',
      }) as never,
    );

    expect(stripeMock.subscriptions.retrieve).toHaveBeenCalledWith('sub_123');
    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        plan: 'PRO',
        profileId: 'profile-from-invoice',
        subscriptionStatus: 'ACTIVE',
      }),
    );
  });

  it('detaches local billing when a linked Stripe customer is deleted', async () => {
    findBillingSubscriptionsByStripeReferencesInTransactionMock.mockResolvedValue(
      [createBillingSubscriptionSummary({ profileId: 'profile-1' })] as never,
    );
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    const result = await processStripeWebhookEvent(
      stripeMock as never,
      createCustomerDeletedEvent({ eventId: 'evt_customer_deleted' }) as never,
    );

    expect(result).toEqual({ ignored: false, processed: true });
    expect(
      updateBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        cancelAtPeriodEnd: false,
        currentPeriodEnd: null,
        expectedStripeCustomerId: 'cus_123',
        plan: 'FREE',
        priceId: null,
        profileId: 'profile-1',
        stripeCustomerId: null,
        stripeEventCreatedAt: new Date(1_780_000_000 * 1000),
        stripeSubscriptionId: null,
        subscriptionStatus: 'CANCELED',
      }),
    );
    expect(writeServerLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'billing.stripe_customer_deleted_detached',
        level: 'warn',
      }),
    );
  });

  it('logs and ignores customer.deleted when the customer is unknown locally', async () => {
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    const result = await processStripeWebhookEvent(
      stripeMock as never,
      createCustomerDeletedEvent({ eventId: 'evt_unknown_customer' }) as never,
    );

    expect(result).toEqual({ ignored: true, processed: false });
    expect(
      updateBillingSubscriptionFromStripeEventInTransactionMock,
    ).not.toHaveBeenCalled();
    expect(writeServerLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'billing.stripe_webhook_unresolved',
        fields: expect.objectContaining({
          stripeCustomerId: 'cus_123',
          stripeEventId: 'evt_unknown_customer',
          type: 'customer.deleted',
        }),
      }),
    );
  });

  it('reports stale subscription events as ignored after idempotence is recorded', async () => {
    upsertBillingSubscriptionFromStripeEventInTransactionMock.mockResolvedValue(
      {
        applied: false,
      } as never,
    );
    const { processStripeWebhookEvent } = await import('./stripe-sync');

    const result = await processStripeWebhookEvent(
      stripeMock as never,
      createSubscriptionEvent({
        created: 1_779_999_900,
        eventId: 'evt_stale_update',
        priceId: 'price_essential',
        status: 'active',
      }) as never,
    );

    expect(result).toEqual({ ignored: true, processed: false });
    expect(createStripeWebhookEventInTransactionMock).toHaveBeenCalledWith(
      expect.anything(),
      {
        stripeEventId: 'evt_stale_update',
        type: 'customer.subscription.updated',
      },
    );
    expect(
      upsertBillingSubscriptionFromStripeEventInTransactionMock,
    ).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        stripeEventCreatedAt: new Date(1_779_999_900 * 1000),
      }),
    );
  });
});

function createSubscriptionEvent(input: {
  cancelAt?: number;
  cancelAtPeriodEnd?: boolean;
  created?: number;
  eventId: string;
  metadataProfileId?: string | null;
  omitItemPeriodEnd?: boolean;
  priceId: string;
  status: string;
  type?: string;
}) {
  return {
    data: {
      object: createStripeSubscription(input),
    },
    created: input.created ?? 1_780_000_000,
    id: input.eventId,
    type: input.type ?? 'customer.subscription.updated',
  };
}

function createStripeSubscription(input: {
  cancelAt?: number;
  cancelAtPeriodEnd?: boolean;
  metadataProfileId?: string | null;
  omitItemPeriodEnd?: boolean;
  priceId: string;
  status: string;
}) {
  return {
    object: 'subscription',
    ...(input.cancelAt ? { cancel_at: input.cancelAt } : {}),
    cancel_at_period_end: input.cancelAtPeriodEnd ?? false,
    customer: 'cus_123',
    id: 'sub_123',
    items: {
      data: [
        {
          ...(input.omitItemPeriodEnd
            ? {}
            : { current_period_end: 1_780_000_000 }),
          price: {
            id: input.priceId,
          },
        },
      ],
    },
    metadata:
      input.metadataProfileId === null
        ? {}
        : {
            profileId: input.metadataProfileId ?? 'profile-1',
          },
    status: input.status,
  };
}

function createInvoiceEvent(input: {
  amountPaid?: number;
  eventId: string;
  subscriptionId: string;
  type: 'invoice.payment_failed' | 'invoice.payment_succeeded';
}) {
  return {
    created: 1_780_000_000,
    data: {
      object: {
        object: 'invoice',
        amount_paid: input.amountPaid ?? 0,
        customer: 'cus_123',
        id: 'in_123',
        parent: {
          subscription_details: {
            subscription: input.subscriptionId,
          },
        },
      },
    },
    id: input.eventId,
    type: input.type,
  };
}

function createCustomerDeletedEvent(input: { eventId: string }) {
  return {
    created: 1_780_000_000,
    data: {
      object: {
        deleted: true,
        id: 'cus_123',
        object: 'customer',
      },
    },
    id: input.eventId,
    type: 'customer.deleted',
  };
}

type TestBillingSubscriptionSummary = {
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  lastStripeEventCreatedAt: Date | null;
  lastStripeSyncAt: Date | null;
  plan: string;
  priceId: string | null;
  profileId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
};

function createBillingSubscriptionSummary(
  overrides: Partial<TestBillingSubscriptionSummary>,
) {
  return {
    ...createBaseBillingSubscriptionSummary(),
    ...overrides,
  };
}

function createBaseBillingSubscriptionSummary(): TestBillingSubscriptionSummary {
  return {
    cancelAtPeriodEnd: false,
    currentPeriodEnd: new Date('2026-07-07T10:00:00.000Z'),
    lastStripeEventCreatedAt: new Date('2026-06-07T10:00:00.000Z'),
    lastStripeSyncAt: new Date('2026-06-07T10:00:01.000Z'),
    plan: 'PRO',
    priceId: 'price_pro',
    profileId: 'profile-1',
    stripeCustomerId: 'cus_123',
    stripeSubscriptionId: 'sub_123',
    subscriptionStatus: 'ACTIVE',
  };
}
