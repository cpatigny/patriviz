/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NextRequest } from 'next/server';
import {
  ANALYTICS_CONSENT_COOKIE,
  ANALYTICS_CONSENT_VERSION,
} from '@/lib/analytics/consent';
const currentProfile = jest.fn();
const claim = jest.fn();
const rateLimit = jest.fn();
jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: currentProfile,
}));
jest.mock('@/lib/analytics/journey-repository', () => ({
  claimJourneyMilestones: claim,
}));
jest.mock('@/lib/rate-limit/actions', () => ({
  getCurrentProfileRateLimitActor: () => 'profile-actor',
}));
jest.mock('@/lib/rate-limit/limiter', () => ({ enforceRateLimit: rateLimit }));
describe('analytics journey POST', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    currentProfile.mockResolvedValue({
      profile: { id: 'owned-profile' },
      userId: 'owned-user',
    } as never);
    rateLimit.mockResolvedValue({ ok: true } as never);
    claim.mockResolvedValue(['portfolio_activated'] as never);
  });
  it.each(['denied', 'pending', 'old'])(
    'does not read or mutate analytics for %s consent',
    async (status) => {
      const { POST } = await import('./route');
      const response = await POST(request(status));
      expect(await response.json()).toEqual({ events: [] });
      expect(claim).not.toHaveBeenCalled();
      expect(currentProfile).not.toHaveBeenCalled();
      expect(response.headers.get('cache-control')).toContain('no-store');
    },
  );
  it('rejects cross-origin requests and unauthenticated requests', async () => {
    const { POST } = await import('./route');
    expect(
      (await POST(request('granted', 'https://attacker.test'))).status,
    ).toBe(403);
    const missingOrigin = request('granted');
    missingOrigin.headers.delete('origin');
    expect((await POST(missingOrigin)).status).toBe(403);
    currentProfile.mockResolvedValue(null as never);
    expect((await POST(request('granted'))).status).toBe(401);
    expect(claim).not.toHaveBeenCalled();
  });
  it('does not claim milestones when the profile is rate limited', async () => {
    rateLimit.mockResolvedValue({
      ok: false,
      reason: 'limited',
      limit: 30,
      remaining: 0,
      resetAt: new Date(),
      retryAfterSeconds: 60,
    } as never);
    const { POST } = await import('./route');
    const response = await POST(request('granted'));
    expect(response.status).toBe(429);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(claim).not.toHaveBeenCalled();
  });
  it('ignores attacker-supplied profile IDs and returns only milestone names', async () => {
    const { POST } = await import('./route');
    const response = await POST(request('granted'));
    expect(claim).toHaveBeenCalledWith(
      'owned-profile',
      ANALYTICS_CONSENT_VERSION,
    );
    expect(await response.json()).toEqual({ events: ['portfolio_activated'] });
    expect(rateLimit).toHaveBeenCalledWith(
      expect.objectContaining({ actorType: 'profile' }),
    );
  });
  it('contains persistence failures without exposing errors', async () => {
    claim.mockRejectedValue(new Error('private-database-detail') as never);
    const { POST } = await import('./route');
    const response = await POST(request('granted'));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ events: [] });
  });
  it('uses the granted observation UUID when claiming a profile journey', async () => {
    const observationId = 'a39fc6d8-0045-4810-9bcd-082a1ee50d27';
    const consentedRequest = request('granted');
    consentedRequest.cookies.set(
      ANALYTICS_CONSENT_COOKIE,
      encodeURIComponent(
        JSON.stringify({
          status: 'granted',
          version: ANALYTICS_CONSENT_VERSION,
          observationId,
        }),
      ),
    );
    const { POST } = await import('./route');
    await POST(consentedRequest);
    expect(claim).toHaveBeenCalledWith(
      'owned-profile',
      `${ANALYTICS_CONSENT_VERSION}:${observationId}`,
    );
  });
});
function request(status: string, origin = 'https://patriviz.test') {
  const value = encodeURIComponent(
    JSON.stringify({
      status: status === 'old' ? 'granted' : status,
      version: status === 'old' ? 'old' : ANALYTICS_CONSENT_VERSION,
    }),
  );
  return new NextRequest('https://patriviz.test/api/analytics/journey', {
    method: 'POST',
    headers: {
      origin,
      host: 'patriviz.test',
      cookie: `${ANALYTICS_CONSENT_COOKIE}=${value}`,
    },
    body: JSON.stringify({ profileId: 'other-profile' }),
  });
}
