/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextRequest } from 'next/server';

const requireAuthenticatedAdminAppUserMock = jest.fn<() => Promise<unknown>>();
const requireCurrentProfileMock =
  jest.fn<() => Promise<{ profile: { id: string }; userId: string }>>();
const findAdminAccountDetailByIdMock =
  jest.fn<(userId: string) => Promise<unknown | null>>();
const findProfileDataExportMock =
  jest.fn<
    (input: { profileId: string; userId: string }) => Promise<unknown | null>
  >();
const consumeSensitiveAuthByUserIdMock =
  jest.fn<(input: { purpose: string; userId: string }) => Promise<boolean>>();
const issueDataExportDownloadTokenMock =
  jest.fn<(input: unknown) => Promise<string>>();
const consumeDataExportDownloadTokenMock =
  jest.fn<(token: string) => Promise<unknown | null>>();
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

jest.mock('@/lib/auth/data-export-token-store', () => ({
  consumeDataExportDownloadToken: consumeDataExportDownloadTokenMock,
  issueDataExportDownloadToken: issueDataExportDownloadTokenMock,
}));

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  consumeSensitiveAuthByUserId: consumeSensitiveAuthByUserIdMock,
  SENSITIVE_AUTH_PURPOSES: {
    accountDeletion: 'account-deletion',
    adminUserManagement: 'admin-user-management',
    dataExport: 'data-export',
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
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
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

  it('issues a one-time admin export URL after consuming step-up auth', async () => {
    issueDataExportDownloadTokenMock.mockResolvedValue('download-token');
    const { POST } = await import('./route');

    const response = await POST(
      createNextRequest('http://localhost/admin/accounts/target-user/export'),
      { params: Promise.resolve({ userId: 'target-user' }) },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      url: '/admin/accounts/target-user/export?token=download-token',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'admin-user',
    });
    expect(issueDataExportDownloadTokenMock).toHaveBeenCalledWith({
      adminUserId: 'admin-user',
      kind: 'admin',
      targetProfileId: 'target-profile',
      targetUserId: 'target-user',
    });
  });

  it('returns the target user data when the download token matches', async () => {
    consumeDataExportDownloadTokenMock.mockResolvedValue({
      adminUserId: 'admin-user',
      kind: 'admin',
      targetProfileId: 'target-profile',
      targetUserId: 'target-user',
    });
    const { GET } = await import('./route');

    const response = await GET(
      createNextRequest(
        'http://localhost/admin/accounts/target-user/export?token=download-token',
      ),
      { params: Promise.resolve({ userId: 'target-user' }) },
    );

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
  });

  it('does not load target data when the admin step-up marker is missing', async () => {
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(false);
    const { POST } = await import('./route');

    const response = await POST(
      createNextRequest('http://localhost/admin/accounts/target-user/export'),
      { params: Promise.resolve({ userId: 'target-user' }) },
    );

    expect(response.status).toBe(403);
    expect(findAdminAccountDetailByIdMock).not.toHaveBeenCalled();
    expect(issueDataExportDownloadTokenMock).not.toHaveBeenCalled();
  });

  it('does not load export data when the download token is invalid', async () => {
    consumeDataExportDownloadTokenMock.mockResolvedValue(null);
    const { GET } = await import('./route');

    const response = await GET(
      createNextRequest(
        'http://localhost/admin/accounts/target-user/export?token=expired-token',
      ),
      { params: Promise.resolve({ userId: 'target-user' }) },
    );

    expect(response.status).toBe(403);
    expect(findAdminAccountDetailByIdMock).not.toHaveBeenCalled();
    expect(findProfileDataExportMock).not.toHaveBeenCalled();
  });
});

function createNextRequest(url: string) {
  return {
    headers: new Headers(),
    nextUrl: new URL(url),
    url,
  } as unknown as NextRequest;
}
