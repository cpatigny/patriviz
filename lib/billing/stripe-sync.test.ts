/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const createStripeWebhookEventInTransactionMock = jest.fn();
const upsertBillingSubscriptionMock = jest.fn();
const upsertBillingSubscriptionFromStripeEventInTransactionMock = jest.fn();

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

jest.mock('./billing-repository', () => ({
  createStripeWebhookEventInTransaction:
    createStripeWebhookEventInTransactionMock,
  upsertBillingSubscription: upsertBillingSubscriptionMock,
  upsertBillingSubscriptionFromStripeEventInTransaction:
    upsertBillingSubscriptionFromStripeEventInTransactionMock,
}));

describe('stripe webhook sync', () => {
  const stripeMock = {
    subscriptions: {
      retrieve: jest.fn(),
    },
  };

  beforeEach(() => {
    createStripeWebhookEventInTransactionMock.mockReset();
    upsertBillingSubscriptionMock.mockReset();
    upsertBillingSubscriptionFromStripeEventInTransactionMock.mockReset();
    stripeMock.subscriptions.retrieve.mockReset();
    createStripeWebhookEventInTransactionMock.mockResolvedValue(true as never);
    upsertBillingSubscriptionFromStripeEventInTransactionMock.mockResolvedValue(
      {
        applied: true,
        subscription: {},
      } as never,
    );
  });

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
  omitItemPeriodEnd?: boolean;
  priceId: string;
  status: string;
  type?: string;
}) {
  return {
    data: {
      object: {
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
        metadata: {
          profileId: 'profile-1',
        },
        status: input.status,
      },
    },
    created: input.created ?? 1_780_000_000,
    id: input.eventId,
    type: input.type ?? 'customer.subscription.updated',
  };
}
