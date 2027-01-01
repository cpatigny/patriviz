/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextRequest } from 'next/server';

const requireCurrentProfileMock = jest.fn() as jest.MockedFunction<
  () => Promise<{ profile: { id: string }; userId: string }>
>;
const findProfileDataExportMock = jest.fn() as jest.MockedFunction<
  (input: { profileId: string; userId: string }) => Promise<unknown | null>
>;
const consumeSensitiveAuthByUserIdMock =
  jest.fn<(input: { purpose: string; userId: string }) => Promise<boolean>>();
const issueDataExportDownloadTokenMock =
  jest.fn<(input: unknown) => Promise<string>>();
const consumeDataExportDownloadTokenMock =
  jest.fn<(token: string) => Promise<unknown | null>>();
const enforceRateLimitMock = jest.fn();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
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

describe('settings data export route', () => {
  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    findProfileDataExportMock.mockReset();
    consumeSensitiveAuthByUserIdMock.mockReset();
    issueDataExportDownloadTokenMock.mockReset();
    consumeDataExportDownloadTokenMock.mockReset();
    enforceRateLimitMock.mockReset();
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 3,
      ok: true,
      policyName: 'DATA_EXPORT',
      remaining: 2,
      resetAt: new Date('2026-01-01T01:00:00.000Z'),
    } as never);
  });

  it('issues a one-time download URL after consuming export step-up auth', async () => {
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(true);
    issueDataExportDownloadTokenMock.mockResolvedValue('download-token');
    const { POST } = await import('./route');

    const response = await POST(
      createNextRequest('http://localhost/settings/export', {
        host: 'localhost',
        origin: 'http://localhost',
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      url: '/settings/export?token=download-token',
    });
    expect(consumeSensitiveAuthByUserIdMock).toHaveBeenCalledWith({
      purpose: 'data-export',
      userId: 'user-1',
    });
    expect(issueDataExportDownloadTokenMock).toHaveBeenCalledWith({
      kind: 'self',
      profileId: 'profile-1',
      userId: 'user-1',
    });
  });

  it('rejects POST requests without recent export step-up auth', async () => {
    consumeSensitiveAuthByUserIdMock.mockResolvedValue(false);
    const { POST } = await import('./route');

    const response = await POST(
      createNextRequest('http://localhost/settings/export'),
    );

    expect(response.status).toBe(403);
    expect(issueDataExportDownloadTokenMock).not.toHaveBeenCalled();
  });

  it('returns the current profile data when the download token matches', async () => {
    consumeDataExportDownloadTokenMock.mockResolvedValue({
      kind: 'self',
      profileId: 'profile-1',
      userId: 'user-1',
    });
    findProfileDataExportMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      schemaVersion: 2,
      user: { email: 'owner@example.com' },
    });
    const { GET } = await import('./route');

    const response = await GET(
      createNextRequest(
        'http://localhost/settings/export?token=download-token',
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(
      'application/json; charset=utf-8',
    );
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="patriviz-export-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    await expect(response.json()).resolves.toEqual({
      profile: { id: 'profile-1' },
      schemaVersion: 2,
      user: { email: 'owner@example.com' },
    });
    expect(consumeDataExportDownloadTokenMock).toHaveBeenCalledWith(
      'download-token',
    );
    expect(findProfileDataExportMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      userId: 'user-1',
    });
  });

  it('does not load export data without a valid one-time token', async () => {
    consumeDataExportDownloadTokenMock.mockResolvedValue(null);
    const { GET } = await import('./route');

    const response = await GET(
      createNextRequest('http://localhost/settings/export?token=expired-token'),
    );

    expect(response.status).toBe(403);
    expect(findProfileDataExportMock).not.toHaveBeenCalled();
  });
});

function createNextRequest(url: string, headers?: Record<string, string>) {
  const requestHeaders = new Headers(headers);

  return {
    headers: requestHeaders,
    nextUrl: new URL(url),
    url,
  } as unknown as NextRequest;
}
