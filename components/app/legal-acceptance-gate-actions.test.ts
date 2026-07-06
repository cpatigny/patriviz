/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const refreshMock = jest.fn();
const requireCurrentProfileMock =
  jest.fn<() => Promise<CurrentProfileFixture>>();
const enforceCurrentProfileRateLimitMock =
  jest.fn<(input: unknown) => Promise<{ message?: string; ok: boolean }>>();
const recordCurrentAppLegalAcceptanceMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const recordCurrentCheckoutLegalAcceptanceMock =
  jest.fn<(input: unknown) => Promise<unknown>>();
const createLegalAcceptanceRequestEvidenceMock =
  jest.fn<(headers: Headers) => unknown>();

type CurrentProfileFixture = {
  profile: { id: string };
  userId: string;
};

jest.mock('next/cache', () => ({
  refresh: refreshMock,
}));

jest.mock('next/headers', () => ({
  headers: async () =>
    new Headers({
      'user-agent': 'Unit Test Browser',
      'x-forwarded-for': '203.0.113.10',
    }),
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/rate-limit/actions', () => ({
  enforceCurrentProfileRateLimit: enforceCurrentProfileRateLimitMock,
}));

jest.mock('@/lib/rate-limit/policies', () => ({
  RATE_LIMIT_POLICY_NAMES: {
    mutationDefault: 'mutationDefault',
  },
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  recordCurrentAppLegalAcceptance: recordCurrentAppLegalAcceptanceMock,
  recordCurrentCheckoutLegalAcceptance:
    recordCurrentCheckoutLegalAcceptanceMock,
}));

jest.mock('@/lib/legal/legal-acceptance-evidence', () => ({
  createLegalAcceptanceRequestEvidence:
    createLegalAcceptanceRequestEvidenceMock,
}));

describe('acceptGlobalLegalDocumentsAction', () => {
  beforeEach(() => {
    refreshMock.mockReset();
    requireCurrentProfileMock.mockReset();
    enforceCurrentProfileRateLimitMock.mockReset();
    recordCurrentAppLegalAcceptanceMock.mockReset();
    recordCurrentCheckoutLegalAcceptanceMock.mockReset();
    createLegalAcceptanceRequestEvidenceMock.mockReset();
    createLegalAcceptanceRequestEvidenceMock.mockReturnValue({
      ipHash: 'ip-hash',
      userAgent: 'Unit Test Browser',
    });
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    enforceCurrentProfileRateLimitMock.mockResolvedValue({ ok: true });
  });

  it('records the current app-wide legal acceptance when checked', async () => {
    const { acceptGlobalLegalDocumentsAction } =
      await import('./legal-acceptance-gate-actions');
    const formData = new FormData();

    formData.set('acceptedGlobalLegalDocuments', 'on');

    await expect(
      acceptGlobalLegalDocumentsAction(
        { acceptedError: null, message: null, status: 'idle' },
        formData,
      ),
    ).resolves.toMatchObject({ status: 'success' });
    expect(recordCurrentAppLegalAcceptanceMock).toHaveBeenCalledWith({
      ipHash: 'ip-hash',
      profileId: 'profile-1',
      userAgent: 'Unit Test Browser',
      userId: 'user-1',
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('rejects submissions without explicit confirmation', async () => {
    const { acceptGlobalLegalDocumentsAction } =
      await import('./legal-acceptance-gate-actions');

    await expect(
      acceptGlobalLegalDocumentsAction(
        { acceptedError: null, message: null, status: 'idle' },
        new FormData(),
      ),
    ).resolves.toMatchObject({
      acceptedError:
        'Cochez la case pour confirmer votre acceptation des documents.',
      status: 'error',
    });
    expect(recordCurrentAppLegalAcceptanceMock).not.toHaveBeenCalled();
  });

  it('records the current subscription legal acceptance when checked', async () => {
    const { acceptSubscriptionLegalDocumentsAction } =
      await import('./legal-acceptance-gate-actions');
    const formData = new FormData();

    formData.set('acceptedSubscriptionLegalDocuments', 'on');

    await expect(
      acceptSubscriptionLegalDocumentsAction(
        { acceptedError: null, message: null, status: 'idle' },
        formData,
      ),
    ).resolves.toMatchObject({ status: 'success' });
    expect(recordCurrentCheckoutLegalAcceptanceMock).toHaveBeenCalledWith({
      ipHash: 'ip-hash',
      profileId: 'profile-1',
      userAgent: 'Unit Test Browser',
      userId: 'user-1',
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('records app-wide and subscription legal acceptances from one combined confirmation', async () => {
    const { acceptCombinedLegalDocumentsAction } =
      await import('./legal-acceptance-gate-actions');
    const formData = new FormData();

    formData.set('acceptedCombinedLegalDocuments', 'on');

    await expect(
      acceptCombinedLegalDocumentsAction(
        { acceptedError: null, message: null, status: 'idle' },
        formData,
      ),
    ).resolves.toMatchObject({ status: 'success' });
    expect(recordCurrentAppLegalAcceptanceMock).toHaveBeenCalledWith({
      ipHash: 'ip-hash',
      profileId: 'profile-1',
      userAgent: 'Unit Test Browser',
      userId: 'user-1',
    });
    expect(recordCurrentCheckoutLegalAcceptanceMock).toHaveBeenCalledWith({
      ipHash: 'ip-hash',
      profileId: 'profile-1',
      userAgent: 'Unit Test Browser',
      userId: 'user-1',
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });
});
