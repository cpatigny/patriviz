/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const createStripeWebhookEventInTransactionMock = jest.fn();
const upsertBillingSubscriptionInTransactionMock = jest.fn();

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
  upsertBillingSubscriptionInTransaction:
    upsertBillingSubscriptionInTransactionMock,
}));

describe('stripe webhook sync', () => {
  const stripeMock = {
    subscriptions: {
      retrieve: jest.fn(),
    },
  };

  beforeEach(() => {
    createStripeWebhookEventInTransactionMock.mockReset();
    upsertBillingSubscriptionInTransactionMock.mockReset();
    stripeMock.subscriptions.retrieve.mockReset();
    createStripeWebhookEventInTransactionMock.mockResolvedValue(true as never);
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
    expect(upsertBillingSubscriptionInTransactionMock).not.toHaveBeenCalled();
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

    expect(upsertBillingSubscriptionInTransactionMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        plan: 'PRO',
        priceId: 'price_pro',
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

    expect(upsertBillingSubscriptionInTransactionMock).toHaveBeenCalledWith(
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

    expect(upsertBillingSubscriptionInTransactionMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        plan: 'PRO',
        subscriptionStatus: 'PAST_DUE',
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

    expect(upsertBillingSubscriptionInTransactionMock).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      expect.objectContaining({
        plan: 'FREE',
        subscriptionStatus: 'UNPAID',
      }),
    );
    expect(upsertBillingSubscriptionInTransactionMock).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.objectContaining({
        cancelAtPeriodEnd: false,
        plan: 'FREE',
        subscriptionStatus: 'CANCELED',
      }),
    );
  });
});

function createSubscriptionEvent(input: {
  eventId: string;
  priceId: string;
  status: string;
  type?: string;
}) {
  return {
    data: {
      object: {
        cancel_at_period_end: false,
        customer: 'cus_123',
        id: 'sub_123',
        items: {
          data: [
            {
              current_period_end: 1_780_000_000,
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
    id: input.eventId,
    type: input.type ?? 'customer.subscription.updated',
  };
}
