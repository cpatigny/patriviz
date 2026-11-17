/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import Stripe from 'stripe';

const requireCurrentProfileMock = jest.fn();
const enforceRateLimitMock = jest.fn();
const getStripeClientMock = jest.fn();
const findBillingSubscriptionByProfileIdMock = jest.fn();
const upsertBillingSubscriptionMock = jest.fn();
const syncBillingSubscriptionFromStripeSubscriptionMock = jest.fn();
const findCurrentLegalAcceptanceMock = jest.fn();
const recordCurrentLegalAcceptanceMock = jest.fn();
const createLegalAcceptanceRequestEvidenceMock = jest.fn();
const createServiceConsentMock = jest.fn();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

jest.mock('@/lib/billing/stripe', () => ({
  getStripeClient: getStripeClientMock,
}));

jest.mock('@/lib/billing/withdrawal-repository', () => ({
  createServiceConsent: createServiceConsentMock,
}));

jest.mock('@/lib/billing/billing-repository', () => ({
  findBillingSubscriptionByProfileId: findBillingSubscriptionByProfileIdMock,
  upsertBillingSubscription: upsertBillingSubscriptionMock,
}));

jest.mock('@/lib/billing/stripe-sync', () => ({
  syncBillingSubscriptionFromStripeSubscription:
    syncBillingSubscriptionFromStripeSubscriptionMock,
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  findCurrentLegalAcceptance: findCurrentLegalAcceptanceMock,
  recordCurrentLegalAcceptance: recordCurrentLegalAcceptanceMock,
}));

jest.mock('@/lib/legal/legal-acceptance-evidence', () => ({
  createLegalAcceptanceRequestEvidence:
    createLegalAcceptanceRequestEvidenceMock,
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    LEGAL_AUDIT_SECRET: 'test-legal-audit-secret-with-enough-length',
    STRIPE_ESSENTIAL_ANNUAL_PRICE_ID: 'price_essential_annual',
    STRIPE_ESSENTIAL_PRICE_ID: 'price_essential',
    STRIPE_PRO_ANNUAL_PRICE_ID: 'price_pro_annual',
    STRIPE_PRO_PRICE_ID: 'price_pro',
  }),
}));

describe('billing checkout route', () => {
  const stripeMock = {
    checkout: {
      sessions: {
        create: jest.fn(),
      },
    },
    customers: {
      create: jest.fn(),
    },
    subscriptions: {
      list: jest.fn(),
      retrieve: jest.fn(),
    },
  };

  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    requireCurrentProfileMock.mockReset();
    enforceRateLimitMock.mockReset();
    getStripeClientMock.mockReset();
    findBillingSubscriptionByProfileIdMock.mockReset();
    upsertBillingSubscriptionMock.mockReset();
    syncBillingSubscriptionFromStripeSubscriptionMock.mockReset();
    findCurrentLegalAcceptanceMock.mockReset();
    recordCurrentLegalAcceptanceMock.mockReset();
    createLegalAcceptanceRequestEvidenceMock.mockReset();
    createServiceConsentMock.mockReset();
    stripeMock.checkout.sessions.create.mockReset();
    stripeMock.customers.create.mockReset();
    stripeMock.subscriptions.list.mockReset();
    stripeMock.subscriptions.retrieve.mockReset();
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { id: 'profile-1' },
      userId: 'user-1',
    } as never);
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 10,
      ok: true,
      policyName: 'BILLING_MUTATION',
      remaining: 9,
      resetAt: new Date('2026-01-01T00:00:00.000Z'),
    } as never);
    getStripeClientMock.mockReturnValue(stripeMock);
    findBillingSubscriptionByProfileIdMock.mockResolvedValue(null as never);
    findCurrentLegalAcceptanceMock.mockResolvedValue(null as never);
    recordCurrentLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date('2026-05-29T10:00:00.000Z'),
    } as never);
    createLegalAcceptanceRequestEvidenceMock.mockReturnValue({
      ipHash: 'ip-hash',
      userAgent: 'Unit Test Browser',
    });
    stripeMock.customers.create.mockResolvedValue({ id: 'cus_123' } as never);
    stripeMock.subscriptions.list.mockResolvedValue({ data: [] } as never);
    stripeMock.checkout.sessions.create.mockResolvedValue({
      url: 'https://checkout.stripe.test/session',
    } as never);
    createServiceConsentMock.mockResolvedValue({
      acceptedAt: new Date('2026-09-12T12:00:00.000Z'),
      id: 'consent_123',
    } as never);
  });

  it('refuses new checkout in private mode before touching Stripe', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { POST } = await import('./route');
    const response = await POST(
      new Request('https://patriviz.test/api/billing/checkout', {
        method: 'POST',
      }),
    );
    expect(response.status).toBe(410);
    expect(getStripeClientMock).not.toHaveBeenCalled();
  });

  it('rejects arbitrary client price IDs through strict body validation', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      createRequest({
        acceptedTerms: true,
        plan: 'ESSENTIAL',
        priceId: 'price_attacker',
      }),
    );

    expect(response.status).toBe(400);
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it('creates checkout with server allowlisted price and metadata', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      createRequest({ acceptedTerms: true, plan: 'PRO' }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      url: 'https://checkout.stripe.test/session',
    });
    expect(stripeMock.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        allow_promotion_codes: true,
        billing_address_collection: 'required',
        cancel_url: 'https://patriviz.test/settings/billing?checkout=cancelled',
        client_reference_id: 'profile-1',
        customer: 'cus_123',
        line_items: [{ price: 'price_pro', quantity: 1 }],
        metadata: {
          billingInterval: 'monthly',
          profileId: 'profile-1',
          selectedPlan: 'PRO',
          userId: 'user-1',
        },
        mode: 'subscription',
      }),
    );
    expect(recordCurrentLegalAcceptanceMock).toHaveBeenCalledWith({
      ipHash: 'ip-hash',
      profileId: 'profile-1',
      userAgent: 'Unit Test Browser',
      userId: 'user-1',
    });
    expect(upsertBillingSubscriptionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        plan: 'FREE',
        profileId: 'profile-1',
        stripeCustomerId: 'cus_123',
        subscriptionStatus: 'NONE',
      }),
    );
    expect(createServiceConsentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cus_123',
        profileId: 'profile-1',
        userId: 'user-1',
        noticeText: expect.stringMatching(
          /montant proportionnel au service fourni/i,
        ),
        noticeVersion: expect.any(String),
        termsHash: expect.any(String),
        termsVersion: '2026-09-12',
      }),
    );
    expect(stripeMock.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        subscription_data: expect.objectContaining({
          metadata: expect.objectContaining({
            service_consent_id: 'consent_123',
          }),
        }),
      }),
    );
  });

  it('requires separate express service consent even after current legal terms were accepted', async () => {
    const { POST } = await import('./route');
    findCurrentLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date(),
    } as never);

    const response = await POST(createRequest({ plan: 'PRO' }, false));

    expect(response.status).toBe(400);
    expect(createServiceConsentMock).not.toHaveBeenCalled();
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it('rejects an explicit refusal of immediate service execution', async () => {
    const { POST } = await import('./route');
    findCurrentLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date(),
    } as never);

    const response = await POST(
      createRequest(
        {
          immediateServiceConsent: false,
          plan: 'PRO',
        },
        false,
      ),
    );

    expect(response.status).toBe(400);
    expect(createServiceConsentMock).not.toHaveBeenCalled();
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it('rejects client-supplied consent metadata', async () => {
    const { POST } = await import('./route');
    const response = await POST(
      createRequest({
        acceptedTerms: true,
        plan: 'PRO',
        serviceConsentId: 'consent_attacker',
      }),
    );
    expect(response.status).toBe(400);
    expect(createServiceConsentMock).not.toHaveBeenCalled();
  });

  it('creates annual checkout with the annual server allowlisted price', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      createRequest({
        acceptedTerms: true,
        billingInterval: 'annual',
        plan: 'ESSENTIAL',
      }),
    );

    expect(response.status).toBe(200);
    expect(stripeMock.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        line_items: [{ price: 'price_essential_annual', quantity: 1 }],
        metadata: expect.objectContaining({
          billingInterval: 'annual',
          selectedPlan: 'ESSENTIAL',
        }),
        subscription_data: expect.objectContaining({
          metadata: expect.objectContaining({
            billingInterval: 'annual',
            selectedPlan: 'ESSENTIAL',
          }),
        }),
      }),
    );
  });

  it('rejects checkout when current legal versions are not accepted', async () => {
    const { POST } = await import('./route');

    const response = await POST(createRequest({ plan: 'ESSENTIAL' }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      code: 'LEGAL_ACCEPTANCE_REQUIRED',
      message:
        'Veuillez accepter les conditions avant de continuer vers le paiement.',
    });
    expect(recordCurrentLegalAcceptanceMock).not.toHaveBeenCalled();
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
    expect(createServiceConsentMock).not.toHaveBeenCalled();
  });

  it('does not create another legal acceptance when current versions were accepted', async () => {
    const { POST } = await import('./route');

    findCurrentLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date('2026-05-29T10:00:00.000Z'),
    } as never);

    const response = await POST(createRequest({ plan: 'ESSENTIAL' }));

    expect(response.status).toBe(200);
    expect(recordCurrentLegalAcceptanceMock).not.toHaveBeenCalled();
    expect(stripeMock.checkout.sessions.create).toHaveBeenCalled();
  });

  it('records a fresh immediate-service declaration for every new checkout attempt', async () => {
    const { POST } = await import('./route');
    findCurrentLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date(),
    } as never);
    createServiceConsentMock
      .mockResolvedValueOnce({ id: 'consent_first' } as never)
      .mockResolvedValueOnce({ id: 'consent_second' } as never);

    expect((await POST(createRequest({ plan: 'ESSENTIAL' }))).status).toBe(200);
    expect((await POST(createRequest({ plan: 'ESSENTIAL' }))).status).toBe(200);

    expect(createServiceConsentMock).toHaveBeenCalledTimes(2);
    expect(stripeMock.checkout.sessions.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        subscription_data: expect.objectContaining({
          metadata: expect.objectContaining({
            service_consent_id: 'consent_first',
          }),
        }),
      }),
    );
    expect(stripeMock.checkout.sessions.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        subscription_data: expect.objectContaining({
          metadata: expect.objectContaining({
            service_consent_id: 'consent_second',
          }),
        }),
      }),
    );
  });

  it('rejects checkout when Stripe already has an open subscription for the customer', async () => {
    const { POST } = await import('./route');

    findCurrentLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date('2026-05-29T10:00:00.000Z'),
    } as never);
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      profileId: 'profile-1',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: null,
      subscriptionStatus: 'NONE',
    } as never);
    stripeMock.subscriptions.list.mockResolvedValue({
      data: [
        {
          id: 'sub_123',
          metadata: { profileId: 'profile-1' },
          status: 'active',
        },
      ],
    } as never);

    const response = await POST(createRequest({ plan: 'ESSENTIAL' }));

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      code: 'CHECKOUT_ACTIVATION_PENDING',
      message:
        'Un abonnement Stripe est déjà en cours d’activation pour ce compte. Actualisez la page Facturation dans quelques instants.',
    });
    expect(
      syncBillingSubscriptionFromStripeSubscriptionMock,
    ).toHaveBeenCalledWith(
      {
        id: 'sub_123',
        metadata: { profileId: 'profile-1' },
        status: 'active',
      },
      'profile-1',
    );
    expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
    expect(createServiceConsentMock).not.toHaveBeenCalled();
  });

  describe('stored subscription reconciliation', () => {
    beforeEach(() => {
      findBillingSubscriptionByProfileIdMock.mockResolvedValue({
        plan: 'FREE',
        profileId: 'profile-1',
        stripeCustomerId: 'cus_123',
        stripeSubscriptionId: 'sub_old',
        subscriptionStatus: 'CANCELED',
      } as never);
      stripeMock.subscriptions.retrieve.mockRejectedValue(
        new Stripe.errors.StripeInvalidRequestError({
          code: 'resource_missing',
          statusCode: 404,
          message: 'No such subscription: sub_old',
        }) as never,
      );
    });

    it('allows checkout on the same customer when the stored subscription is missing and no open subscription exists', async () => {
      const { POST } = await import('./route');

      const response = await POST(
        createRequest({ acceptedTerms: true, plan: 'PRO' }),
      );

      expect(response.status).toBe(200);
      expect(stripeMock.subscriptions.retrieve).toHaveBeenCalledWith('sub_old');
      expect(stripeMock.subscriptions.list).toHaveBeenCalledWith(
        expect.objectContaining({ customer: 'cus_123', status: 'all' }),
      );
      expect(stripeMock.checkout.sessions.create).toHaveBeenCalledTimes(1);
      expect(stripeMock.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({ customer: 'cus_123' }),
      );
      expect(stripeMock.customers.create).not.toHaveBeenCalled();
      expect(upsertBillingSubscriptionMock).not.toHaveBeenCalled();
      expect(
        syncBillingSubscriptionFromStripeSubscriptionMock,
      ).not.toHaveBeenCalled();
    });

    it.each([
      'active',
      'trialing',
      'incomplete',
      'past_due',
      'unpaid',
      'paused',
    ])(
      'blocks checkout when the stored subscription is missing but another subscription is %s',
      async (status) => {
        const { POST } = await import('./route');
        const existing = {
          id: 'sub_current',
          metadata: { profileId: 'profile-1' },
          status,
        };
        stripeMock.subscriptions.list.mockResolvedValue({
          data: [existing],
          has_more: false,
        } as never);

        const response = await POST(
          createRequest({ acceptedTerms: true, plan: 'PRO' }),
        );

        expect(response.status).toBe(409);
        expect(
          syncBillingSubscriptionFromStripeSubscriptionMock,
        ).toHaveBeenCalledWith(existing, 'profile-1');
        expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
        expect(createServiceConsentMock).not.toHaveBeenCalled();
      },
    );

    it.each(['canceled', 'incomplete_expired'])(
      'checks for a newer subscription even when the stored subscription still exists as %s',
      async (status) => {
        const { POST } = await import('./route');
        stripeMock.subscriptions.retrieve.mockResolvedValue({
          id: 'sub_old',
          metadata: { profileId: 'profile-1' },
          status,
        } as never);
        stripeMock.subscriptions.list.mockResolvedValue({
          data: [
            {
              id: 'sub_current',
              metadata: { profileId: 'profile-1' },
              status: 'active',
            },
          ],
        } as never);

        const response = await POST(
          createRequest({ acceptedTerms: true, plan: 'PRO' }),
        );

        expect(response.status).toBe(409);
        expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
      },
    );

    it('continues through the customer history before allowing a new checkout', async () => {
      const { POST } = await import('./route');
      const existing = {
        id: 'sub_current',
        metadata: { profileId: 'profile-1' },
        status: 'active',
      };
      stripeMock.subscriptions.list
        .mockResolvedValueOnce({
          data: [
            {
              id: 'sub_recent_canceled',
              metadata: { profileId: 'profile-1' },
              status: 'canceled',
            },
          ],
          has_more: true,
        } as never)
        .mockResolvedValueOnce({ data: [existing], has_more: false } as never);

      const response = await POST(
        createRequest({ acceptedTerms: true, plan: 'PRO' }),
      );

      expect(response.status).toBe(409);
      expect(stripeMock.subscriptions.list).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          customer: 'cus_123',
          starting_after: 'sub_recent_canceled',
        }),
      );
      expect(
        syncBillingSubscriptionFromStripeSubscriptionMock,
      ).toHaveBeenCalledWith(existing, 'profile-1');
      expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
    });

    it('allows checkout after exhausting history containing only terminal subscriptions', async () => {
      const { POST } = await import('./route');
      stripeMock.subscriptions.list
        .mockResolvedValueOnce({
          data: [
            {
              id: 'sub_canceled',
              metadata: { profileId: 'profile-1' },
              status: 'canceled',
            },
          ],
          has_more: true,
        } as never)
        .mockResolvedValueOnce({
          data: [
            {
              id: 'sub_expired',
              metadata: { profileId: 'profile-1' },
              status: 'incomplete_expired',
            },
          ],
          has_more: false,
        } as never);

      const response = await POST(
        createRequest({ acceptedTerms: true, plan: 'PRO' }),
      );

      expect(response.status).toBe(200);
      expect(stripeMock.subscriptions.list).toHaveBeenCalledTimes(2);
      expect(stripeMock.checkout.sessions.create).toHaveBeenCalledTimes(1);
    });

    it('blocks checkout when a later history page cannot be verified', async () => {
      const { POST } = await import('./route');
      stripeMock.subscriptions.list
        .mockResolvedValueOnce({
          data: [
            {
              id: 'sub_canceled',
              metadata: { profileId: 'profile-1' },
              status: 'canceled',
            },
          ],
          has_more: true,
        } as never)
        .mockRejectedValueOnce(
          new Stripe.errors.StripeConnectionError({
            message: 'Connection failed',
          }) as never,
        );

      const response = await POST(
        createRequest({ acceptedTerms: true, plan: 'PRO' }),
      );

      expect(response.status).toBe(502);
      expect(stripeMock.subscriptions.list).toHaveBeenCalledTimes(2);
      expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
      expect(createServiceConsentMock).not.toHaveBeenCalled();
    });

    it('blocks checkout when Stripe pagination cannot advance', async () => {
      const { POST } = await import('./route');
      stripeMock.subscriptions.list.mockResolvedValue({
        data: [
          {
            id: 'sub_canceled',
            metadata: { profileId: 'profile-1' },
            status: 'canceled',
          },
        ],
        has_more: true,
      } as never);

      const response = await POST(
        createRequest({ acceptedTerms: true, plan: 'PRO' }),
      );

      expect(response.status).toBe(502);
      expect(stripeMock.subscriptions.list).toHaveBeenCalledTimes(2);
      expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
    });

    it('keeps checkout blocked when the stored subscription is still open', async () => {
      const { POST } = await import('./route');
      stripeMock.subscriptions.retrieve.mockResolvedValue({
        id: 'sub_old',
        metadata: { profileId: 'profile-1' },
        status: 'active',
      } as never);

      const response = await POST(
        createRequest({ acceptedTerms: true, plan: 'PRO' }),
      );

      expect(response.status).toBe(409);
      expect(stripeMock.subscriptions.list).not.toHaveBeenCalled();
      expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
    });

    it.each([
      new Stripe.errors.StripeConnectionError({ message: 'Connection failed' }),
      new Stripe.errors.StripeAuthenticationError({
        message: 'Authentication failed',
      }),
      new Stripe.errors.StripePermissionError({ message: 'Permission denied' }),
      new Stripe.errors.StripeAPIError({
        message: 'Stripe unavailable',
        statusCode: 500,
      }),
      new Stripe.errors.StripeInvalidRequestError({
        code: 'parameter_invalid_empty',
        statusCode: 400,
      }),
      new Error('No such subscription: sub_old'),
    ])(
      'does not treat other retrieval errors as a missing subscription (%s)',
      async (error) => {
        const { POST } = await import('./route');
        stripeMock.subscriptions.retrieve.mockRejectedValue(error as never);

        const response = await POST(
          createRequest({ acceptedTerms: true, plan: 'PRO' }),
        );

        expect(response.status).toBe(502);
        expect(stripeMock.subscriptions.list).not.toHaveBeenCalled();
        expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
        expect(createServiceConsentMock).not.toHaveBeenCalled();
      },
    );

    it('does not allow checkout when listing the customer subscriptions fails', async () => {
      const { POST } = await import('./route');
      stripeMock.subscriptions.list.mockRejectedValue(
        new Stripe.errors.StripeInvalidRequestError({
          code: 'resource_missing',
          statusCode: 404,
        }) as never,
      );

      const response = await POST(
        createRequest({ acceptedTerms: true, plan: 'PRO' }),
      );

      expect(response.status).toBe(502);
      expect(stripeMock.subscriptions.list).toHaveBeenCalledTimes(1);
      expect(stripeMock.checkout.sessions.create).not.toHaveBeenCalled();
      expect(createServiceConsentMock).not.toHaveBeenCalled();
    });

    it('never syncs another profile subscription found during recovery', async () => {
      const { POST } = await import('./route');
      stripeMock.subscriptions.list.mockResolvedValue({
        data: [
          {
            id: 'sub_other',
            metadata: { profileId: 'profile-2' },
            status: 'active',
          },
        ],
        has_more: false,
      } as never);

      const response = await POST(
        createRequest({ acceptedTerms: true, plan: 'PRO' }),
      );

      expect(response.status).toBe(200);
      expect(
        syncBillingSubscriptionFromStripeSubscriptionMock,
      ).not.toHaveBeenCalled();
      expect(stripeMock.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          customer: 'cus_123',
          client_reference_id: 'profile-1',
        }),
      );
    });
  });

  it('ignores an open Stripe subscription owned by another profile', async () => {
    const { POST } = await import('./route');

    findCurrentLegalAcceptanceMock.mockResolvedValue({
      acceptedAt: new Date('2026-05-29T10:00:00.000Z'),
    } as never);
    findBillingSubscriptionByProfileIdMock.mockResolvedValue({
      plan: 'FREE',
      profileId: 'profile-1',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: null,
      subscriptionStatus: 'NONE',
    } as never);
    stripeMock.subscriptions.list.mockResolvedValue({
      data: [
        {
          id: 'sub_other',
          metadata: { profileId: 'profile-2' },
          status: 'active',
        },
      ],
    } as never);

    const response = await POST(createRequest({ plan: 'ESSENTIAL' }));

    expect(response.status).toBe(200);
    expect(
      syncBillingSubscriptionFromStripeSubscriptionMock,
    ).not.toHaveBeenCalled();
    expect(stripeMock.checkout.sessions.create).toHaveBeenCalled();
  });

  it('uses success_url only as UX feedback without activating local rights', async () => {
    const { POST } = await import('./route');

    await POST(createRequest({ acceptedTerms: true, plan: 'ESSENTIAL' }));

    expect(upsertBillingSubscriptionMock).toHaveBeenCalledWith(
      expect.not.objectContaining({
        plan: 'ESSENTIAL',
        subscriptionStatus: 'ACTIVE',
      }),
    );
  });

  it('returns a JSON error when Stripe checkout creation fails', async () => {
    const { POST } = await import('./route');

    stripeMock.checkout.sessions.create.mockRejectedValue(
      new Error('Stripe unavailable') as never,
    );

    const response = await POST(
      createRequest({ acceptedTerms: true, plan: 'ESSENTIAL' }),
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      message:
        'Le paiement est temporairement indisponible. Réessayez dans quelques instants.',
    });
  });

  it('returns a specific JSON error when the Stripe price is missing in test mode', async () => {
    const { POST } = await import('./route');

    stripeMock.checkout.sessions.create.mockRejectedValue(
      new Error('No such price: price_missing') as never,
    );

    const response = await POST(
      createRequest({ acceptedTerms: true, plan: 'ESSENTIAL' }),
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      message:
        'Le prix Stripe configuré est introuvable en mode test. Vérifiez le Price ID du plan.',
    });
  });
});

function createRequest(body: unknown, includeConsent = true) {
  return new Request('https://patriviz.test/api/billing/checkout', {
    body: JSON.stringify(
      includeConsent && typeof body === 'object' && body !== null
        ? { ...body, immediateServiceConsent: true }
        : body,
    ),
    headers: {
      'Content-Type': 'application/json',
      host: 'patriviz.test',
      origin: 'https://patriviz.test',
    },
    method: 'POST',
  });
}
