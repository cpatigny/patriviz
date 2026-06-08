import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const requireAuthenticatedAdminAppUserMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const requireCurrentProfileMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const enforceSameOriginMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const enforceRateLimitMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const getRateLimitActionMessageMock = jest.fn<(...args: unknown[]) => string>();
const rebuildAccountMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const rebuildProfileMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const rebuildAllMock = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const revalidatePathMock = jest.fn<(...args: unknown[]) => void>();

jest.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/rate-limit/actions', () => ({
  enforceServerActionSameOrigin: enforceSameOriginMock,
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

jest.mock('@/lib/rate-limit/messages', () => ({
  getRateLimitActionMessage: getRateLimitActionMessageMock,
}));

jest.mock('@/lib/portfolio/portfolio-analytics-aggregate-rebuild', () => ({
  PORTFOLIO_ANALYTICS_REBUILD_REASONS: {
    ownerAdmin: 'owner-admin',
  },
  rebuildAllPortfolioAnalyticsAggregates: rebuildAllMock,
  rebuildPortfolioAccountAnalyticsAggregate: rebuildAccountMock,
  rebuildPortfolioProfileAnalyticsAggregate: rebuildProfileMock,
}));

describe('admin portfolio analytics rebuild action', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      id: 'owner-user',
      role: 'OWNER',
    });
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'owner-profile' },
      userId: 'owner-user',
    });
    enforceSameOriginMock.mockResolvedValue({ ok: true });
    enforceRateLimitMock.mockResolvedValue({ ok: true });
    getRateLimitActionMessageMock.mockReturnValue('Rate limit exceeded.');
    rebuildAccountMock.mockResolvedValue({
      accountId: 'account-1',
      ok: true,
      status: 'FRESH',
    });
    rebuildProfileMock.mockResolvedValue({
      accountsFailed: 0,
      accountsRebuilt: 2,
      ok: true,
      profileId: 'profile-1',
      status: 'FRESH',
    });
    rebuildAllMock.mockResolvedValue({
      failedProfiles: 0,
      ok: true,
      profilesProcessed: 1,
      profilesRebuilt: 1,
      results: [
        {
          accountsFailed: 0,
          accountsRebuilt: 2,
          ok: true,
          profileId: 'profile-1',
          status: 'FRESH',
        },
      ],
    });
  });

  it('rejects non-owner admins before profile resolution and rate limiting', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValueOnce({
      id: 'admin-user',
      role: 'ADMIN',
    });
    const { rebuildPortfolioAnalyticsAggregatesAction } =
      await import('./actions');

    await expect(
      rebuildPortfolioAnalyticsAggregatesAction(
        createIdleState(),
        createAllFormData(),
      ),
    ).resolves.toMatchObject({
      message: 'Action reservee au proprietaire.',
      status: 'error',
    });

    expect(requireCurrentProfileMock).not.toHaveBeenCalled();
    expect(enforceRateLimitMock).not.toHaveBeenCalled();
    expect(rebuildAllMock).not.toHaveBeenCalled();
  });

  it('rejects cross-origin owner requests before rate limiting', async () => {
    enforceSameOriginMock.mockResolvedValueOnce({
      message: 'Same-origin required.',
      ok: false,
    });
    const { rebuildPortfolioAnalyticsAggregatesAction } =
      await import('./actions');

    await expect(
      rebuildPortfolioAnalyticsAggregatesAction(
        createIdleState(),
        createAllFormData(),
      ),
    ).resolves.toEqual({
      details: null,
      message: 'Same-origin required.',
      status: 'error',
    });

    expect(enforceRateLimitMock).not.toHaveBeenCalled();
    expect(rebuildAllMock).not.toHaveBeenCalled();
  });

  it('rebuilds one account only with profile-scoped ids', async () => {
    const { rebuildPortfolioAnalyticsAggregatesAction } =
      await import('./actions');

    await expect(
      rebuildPortfolioAnalyticsAggregatesAction(
        createIdleState(),
        createAccountFormData(),
      ),
    ).resolves.toMatchObject({
      message: 'Agrégat de compte reconstruit.',
      status: 'success',
    });

    expect(enforceRateLimitMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'owner-user',
        actorType: 'user',
        scope: 'account',
      }),
    );
    expect(rebuildAccountMock).toHaveBeenCalledWith({
      accountId: 'account-1',
      profileId: 'profile-1',
      reason: 'owner-admin',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/ops');
  });

  it('does not call rebuild services for invalid input', async () => {
    const formData = new FormData();
    formData.set('scope', 'account');
    formData.set('accountId', 'account-1');
    const { rebuildPortfolioAnalyticsAggregatesAction } =
      await import('./actions');

    await expect(
      rebuildPortfolioAnalyticsAggregatesAction(createIdleState(), formData),
    ).resolves.toMatchObject({
      message: 'Demande de reconstruction invalide.',
      status: 'error',
    });

    expect(enforceRateLimitMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: 'account',
      }),
    );
    expect(rebuildAccountMock).not.toHaveBeenCalled();
    expect(rebuildProfileMock).not.toHaveBeenCalled();
    expect(rebuildAllMock).not.toHaveBeenCalled();
  });

  it('returns the rate-limit message without rebuilding', async () => {
    enforceRateLimitMock.mockResolvedValueOnce({
      ok: false,
      reason: 'limited',
    });
    const { rebuildPortfolioAnalyticsAggregatesAction } =
      await import('./actions');

    await expect(
      rebuildPortfolioAnalyticsAggregatesAction(
        createIdleState(),
        createAllFormData(),
      ),
    ).resolves.toMatchObject({
      message: 'Rate limit exceeded.',
      status: 'error',
    });

    expect(rebuildAllMock).not.toHaveBeenCalled();
  });

  it('keeps not-found profile feedback fully user-facing', async () => {
    rebuildProfileMock.mockResolvedValueOnce({
      accountsFailed: 0,
      accountsRebuilt: 0,
      error: 'Profile is not available.',
      ok: false,
      profileId: 'missing-profile',
      status: 'NOT_FOUND',
    });
    const formData = new FormData();
    formData.set('scope', 'profile');
    formData.set('profileId', 'missing-profile');
    const { rebuildPortfolioAnalyticsAggregatesAction } =
      await import('./actions');

    await expect(
      rebuildPortfolioAnalyticsAggregatesAction(createIdleState(), formData),
    ).resolves.toEqual({
      details: 'Vérifiez le profileId saisi.',
      message: 'Profil introuvable.',
      status: 'error',
    });
  });
});

function createIdleState() {
  return {
    details: null,
    message: null,
    status: 'idle' as const,
  };
}

function createAllFormData() {
  const formData = new FormData();
  formData.set('scope', 'all');
  return formData;
}

function createAccountFormData() {
  const formData = new FormData();
  formData.set('scope', 'account');
  formData.set('profileId', 'profile-1');
  formData.set('accountId', 'account-1');
  return formData;
}
