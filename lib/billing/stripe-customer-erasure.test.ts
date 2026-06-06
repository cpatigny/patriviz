/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));

const findBillingSubscriptionByProfileIdMock =
  jest.fn<(profileId: string) => Promise<unknown>>();
const stripeCustomerDeleteMock =
  jest.fn<(customerId: string) => Promise<unknown>>();
const captureServerErrorMock = jest.fn();

jest.mock('./billing-repository', () => ({
  findBillingSubscriptionByProfileId: findBillingSubscriptionByProfileIdMock,
}));

jest.mock('./stripe', () => ({
  getStripeClient: () => ({
    customers: {
      del: stripeCustomerDeleteMock,
    },
  }),
}));

jest.mock('@/lib/observability/server-error-tracking', () => ({
  captureServerError: captureServerErrorMock,
}));

describe('eraseStripeCustomerForProfile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    stripeCustomerDeleteMock.mockResolvedValue({ deleted: true });
  });

  it('treats missing Stripe customers as a successful no-op', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null);
    const { eraseStripeCustomerForProfile } =
      await import('./stripe-customer-erasure');

    await expect(eraseStripeCustomerForProfile('profile-1')).resolves.toEqual({
      ok: true,
      status: 'missing-customer',
    });
    expect(stripeCustomerDeleteMock).not.toHaveBeenCalled();
  });

  it('deletes the linked Stripe customer when present', async () => {
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      stripeCustomerId: 'cus_123',
    });
    const { eraseStripeCustomerForProfile } =
      await import('./stripe-customer-erasure');

    await expect(eraseStripeCustomerForProfile('profile-1')).resolves.toEqual({
      ok: true,
      status: 'deleted',
    });
    expect(stripeCustomerDeleteMock).toHaveBeenCalledWith('cus_123');
  });

  it('reports failures without logging raw Stripe errors', async () => {
    const error = new Error('stripe customer email owner@example.com');
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      stripeCustomerId: 'cus_123',
    });
    stripeCustomerDeleteMock.mockRejectedValue(error);
    const { eraseStripeCustomerForProfile } =
      await import('./stripe-customer-erasure');

    await expect(eraseStripeCustomerForProfile('profile-1')).resolves.toEqual({
      ok: false,
      status: 'failed',
    });
    expect(captureServerErrorMock).toHaveBeenCalledWith(error, {
      event: 'billing.stripe_customer_erasure_failed',
      operation: 'eraseStripeCustomerForProfile',
    });
  });
});
