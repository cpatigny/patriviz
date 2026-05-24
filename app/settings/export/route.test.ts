/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const requireCurrentProfileMock = jest.fn() as jest.MockedFunction<
  () => Promise<{ profile: { id: string }; userId: string }>
>;
const findProfileDataExportMock = jest.fn() as jest.MockedFunction<
  (input: { profileId: string; userId: string }) => Promise<unknown | null>
>;
const enforceRateLimitMock = jest.fn();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/data-export-repository', () => ({
  findProfileDataExport: findProfileDataExportMock,
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

describe('settings data export route', () => {
  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    findProfileDataExportMock.mockReset();
    enforceRateLimitMock.mockReset();
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 3,
      ok: true,
      policyName: 'DATA_EXPORT',
      remaining: 2,
      resetAt: new Date('2026-01-01T01:00:00.000Z'),
    } as never);
  });

  it('returns the current profile data as a JSON attachment', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    findProfileDataExportMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      schemaVersion: 1,
      user: { email: 'owner@example.com' },
    });
    const { GET } = await import('./route');

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(
      'application/json; charset=utf-8',
    );
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="patriviz-export-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(response.headers.get('cache-control')).toBe(
      'private, no-store, max-age=0',
    );
    expect(response.headers.get('expires')).toBe('0');
    expect(response.headers.get('pragma')).toBe('no-cache');
    await expect(response.json()).resolves.toEqual({
      profile: { id: 'profile-1' },
      schemaVersion: 1,
      user: { email: 'owner@example.com' },
    });
    expect(findProfileDataExportMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      userId: 'user-1',
    });
  });

  it('returns not found when the current profile export cannot be loaded', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    findProfileDataExportMock.mockResolvedValue(null);
    const { GET } = await import('./route');

    const response = await GET();

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe(
      'text/html; charset=utf-8',
    );
    await expect(response.text()).resolves.toContain(
      'Donn\u00e9es introuvables',
    );
  });

  it('returns a rate-limit response before building the export', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    enforceRateLimitMock.mockResolvedValueOnce({
      actorHash: 'actor-hash',
      limit: 3,
      ok: false,
      policyName: 'DATA_EXPORT',
      reason: 'limited',
      remaining: 0,
      resetAt: new Date('2026-01-01T01:00:00.000Z'),
      retryAfterSeconds: 3_600,
    } as never);
    const { GET } = await import('./route');

    const response = await GET();

    expect(response.status).toBe(429);
    expect(response.headers.get('content-type')).toBe(
      'text/html; charset=utf-8',
    );
    expect(response.headers.get('retry-after')).toBe('3600');
    await expect(response.text()).resolves.toContain('Trop de tentatives');
    expect(findProfileDataExportMock).not.toHaveBeenCalled();
  });
});
