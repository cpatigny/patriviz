/**
 * @jest-environment node
 */

import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

const previousLegacyBillingFlag = process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;

const enforceRateLimitMock = jest.fn();
const getStripeClientMock = jest.fn();
const getStripeWebhookSecretMock = jest.fn();
const processStripeWebhookEventMock = jest.fn();

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

jest.mock('@/lib/billing/stripe', () => ({
  getStripeClient: getStripeClientMock,
  getStripeWebhookSecret: getStripeWebhookSecretMock,
}));

jest.mock('@/lib/billing/stripe-sync', () => ({
  processStripeWebhookEvent: processStripeWebhookEventMock,
}));

describe('billing webhook route', () => {
  const constructEventMock = jest.fn();

  afterAll(() => {
    if (previousLegacyBillingFlag === undefined) {
      delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    } else {
      process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = previousLegacyBillingFlag;
    }
  });

  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    enforceRateLimitMock.mockReset();
    getStripeClientMock.mockReset();
    getStripeWebhookSecretMock.mockReset();
    processStripeWebhookEventMock.mockReset();
    constructEventMock.mockReset();
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 120,
      ok: true,
      policyName: 'STRIPE_WEBHOOK',
      remaining: 119,
      resetAt: new Date('2026-01-01T00:00:00.000Z'),
    } as never);
    getStripeWebhookSecretMock.mockReturnValue('whsec_test');
    getStripeClientMock.mockReturnValue({
      webhooks: {
        constructEvent: constructEventMock,
      },
    });
    constructEventMock.mockReturnValue({
      id: 'evt_123',
      type: 'customer.subscription.updated',
    });
    processStripeWebhookEventMock.mockResolvedValue({
      ignored: false,
      processed: true,
    } as never);
  });

  it('refuses Stripe events while legacy billing is disabled', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { POST } = await import('./route');

    const response = await POST(createRequest({ signature: 'sig' }));

    expect(response.status).toBe(410);
    expect(enforceRateLimitMock).not.toHaveBeenCalled();
    expect(getStripeClientMock).not.toHaveBeenCalled();
    expect(processStripeWebhookEventMock).not.toHaveBeenCalled();
  });

  it('rejects missing Stripe signatures', async () => {
    const { POST } = await import('./route');

    const response = await POST(createRequest({ signature: null }));

    expect(response.status).toBe(400);
    expect(processStripeWebhookEventMock).not.toHaveBeenCalled();
  });

  it('rejects invalid Stripe signatures', async () => {
    constructEventMock.mockImplementation(() => {
      throw new Error('invalid signature');
    });
    const { POST } = await import('./route');

    const response = await POST(createRequest({ signature: 'bad' }));

    expect(response.status).toBe(400);
    expect(processStripeWebhookEventMock).not.toHaveBeenCalled();
  });

  it('processes a verified Stripe event', async () => {
    const { POST } = await import('./route');

    const response = await POST(createRequest({ signature: 'sig' }));

    expect(response.status).toBe(200);
    expect(processStripeWebhookEventMock).toHaveBeenCalledWith(
      expect.objectContaining({ webhooks: expect.any(Object) }),
      { id: 'evt_123', type: 'customer.subscription.updated' },
    );
  });

  it('passes verified customer deletion events to billing sync', async () => {
    constructEventMock.mockReturnValue({
      id: 'evt_customer_deleted',
      type: 'customer.deleted',
    });
    const { POST } = await import('./route');

    const response = await POST(createRequest({ signature: 'sig' }));

    expect(response.status).toBe(200);
    expect(processStripeWebhookEventMock).toHaveBeenCalledWith(
      expect.objectContaining({ webhooks: expect.any(Object) }),
      { id: 'evt_customer_deleted', type: 'customer.deleted' },
    );
  });
});

function createRequest({ signature }: { signature: string | null }) {
  const headers = new Headers({
    'x-forwarded-for': '203.0.113.10',
  });

  if (signature) {
    headers.set('stripe-signature', signature);
  }

  return new Request('https://patriviz.test/api/billing/webhook', {
    body: '{"id":"evt_123"}',
    headers,
    method: 'POST',
  });
}
