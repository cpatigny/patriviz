/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const requireCurrentProfileMock =
  jest.fn<() => Promise<{ profile: { id: string }; userId: string }>>();
const findAdminAccountDetailByIdMock =
  jest.fn<(userId: string) => Promise<unknown | null>>();
const findProfileDataExportMock =
  jest.fn<
    (input: { profileId: string; userId: string }) => Promise<unknown | null>
  >();
const findSensitiveAuthReadinessByUserIdMock =
  jest.fn<
    (input: {
      purpose: string;
      userId: string;
    }) => Promise<{ expiresAt: Date; verifiedAt: Date } | null>
  >();
const enforceRateLimitMock = jest.fn();

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/accounts-admin-repository', () => ({
  findAdminAccountDetailById: findAdminAccountDetailByIdMock,
}));

jest.mock('@/lib/auth/data-export-repository', () => ({
  findProfileDataExport: findProfileDataExportMock,
}));

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  findSensitiveAuthReadinessByUserId: findSensitiveAuthReadinessByUserIdMock,
  SENSITIVE_AUTH_PURPOSES: {
    accountDeletion: 'account-deletion',
    adminUserManagement: 'admin-user-management',
  },
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

describe('admin account data export route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({
      email: 'admin@example.com',
    });
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'admin-profile' },
      userId: 'admin-user',
    });
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 3,
      ok: true,
      policyName: 'DATA_EXPORT',
      remaining: 2,
      resetAt: new Date('2026-01-01T01:00:00.000Z'),
    } as never);
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue({
      expiresAt: new Date('2026-01-01T01:00:00.000Z'),
      verifiedAt: new Date('2026-01-01T00:55:00.000Z'),
    });
    findAdminAccountDetailByIdMock.mockResolvedValue({
      id: 'target-user',
      profile: { id: 'target-profile' },
    });
    findProfileDataExportMock.mockResolvedValue({
      profile: { id: 'target-profile' },
      schemaVersion: 1,
      user: { email: 'target@example.com' },
    });
  });

  it('returns the target user data as a JSON attachment', async () => {
    const { GET } = await import('./route');

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ userId: 'target-user' }),
    });

    expect(response.status).toBe(200);
    expect(requireAuthenticatedAdminAppUserMock).toHaveBeenCalled();
    expect(enforceRateLimitMock).toHaveBeenCalledWith({
      action: 'adminAccountDataExport',
      actor: 'admin-user:admin-profile',
      actorType: 'profile',
      policyName: 'ADMIN_DATA_EXPORT',
      route: '/admin/accounts/[userId]/export',
      scope: 'target-user',
    });
    expect(findSensitiveAuthReadinessByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'admin-user',
    });
    expect(findAdminAccountDetailByIdMock).toHaveBeenCalledWith('target-user');
    expect(findProfileDataExportMock).toHaveBeenCalledWith({
      profileId: 'target-profile',
      userId: 'target-user',
    });
    expect(response.headers.get('content-type')).toBe(
      'application/json; charset=utf-8',
    );
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="patriviz-admin-export-target-user-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(response.headers.get('cache-control')).toBe(
      'private, no-store, max-age=0',
    );
    expect(response.headers.get('expires')).toBe('0');
    expect(response.headers.get('pragma')).toBe('no-cache');
    await expect(response.json()).resolves.toEqual({
      profile: { id: 'target-profile' },
      schemaVersion: 1,
      user: { email: 'target@example.com' },
    });
  });

  it('returns not found when the target user is missing', async () => {
    findAdminAccountDetailByIdMock.mockResolvedValue(null);
    const { GET } = await import('./route');

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ userId: 'missing-user' }),
    });

    expect(response.status).toBe(404);
    expect(findProfileDataExportMock).not.toHaveBeenCalled();
  });

  it('requires recent admin step-up auth before loading target data', async () => {
    findSensitiveAuthReadinessByUserIdMock.mockResolvedValue(null);
    const { GET } = await import('./route');

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ userId: 'target-user' }),
    });

    expect(response.status).toBe(403);
    expect(response.headers.get('content-type')).toBe(
      'text/html; charset=utf-8',
    );
    await expect(response.text()).resolves.toContain(
      'V\u00e9rification requise',
    );
    expect(findAdminAccountDetailByIdMock).not.toHaveBeenCalled();
    expect(findProfileDataExportMock).not.toHaveBeenCalled();
  });

  it('returns a rate-limit response before loading target data', async () => {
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

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ userId: 'target-user' }),
    });

    expect(response.status).toBe(429);
    expect(response.headers.get('content-type')).toBe(
      'text/html; charset=utf-8',
    );
    expect(response.headers.get('retry-after')).toBe('3600');
    expect(findSensitiveAuthReadinessByUserIdMock).not.toHaveBeenCalled();
    expect(findAdminAccountDetailByIdMock).not.toHaveBeenCalled();
  });
});
