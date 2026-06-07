/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextRequest } from 'next/server';

import { createDataExportReauthChallenge } from '@/lib/auth/data-export-reauth-challenge';

const markSensitiveAuthCompletedByUserIdMock = jest.fn() as jest.MockedFunction<
  (input: { purpose: string; userId: string }) => Promise<boolean>
>;
const requireCurrentProfileMock = jest.fn() as jest.MockedFunction<
  () => Promise<{ email: string; userId: string }>
>;
const enforceRateLimitMock = jest.fn();

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  markSensitiveAuthCompletedByUserId: markSensitiveAuthCompletedByUserIdMock,
  SENSITIVE_AUTH_PURPOSES: {
    accountDeletion: 'account-deletion',
    adminUserManagement: 'admin-user-management',
    dataExport: 'data-export',
  },
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    AUTH_SECRET: 'test-secret',
  }),
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

describe('data export reauth callback route', () => {
  beforeEach(() => {
    markSensitiveAuthCompletedByUserIdMock.mockReset();
    requireCurrentProfileMock.mockReset();
    enforceRateLimitMock.mockReset();
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 3,
      ok: true,
      policyName: 'SENSITIVE_MUTATION',
      remaining: 2,
      resetAt: new Date('2026-01-01T01:00:00.000Z'),
    } as never);
  });

  it('marks data-export auth when the callback token matches the challenge cookie', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    markSensitiveAuthCompletedByUserIdMock.mockResolvedValue(true);
    const { GET } = await import('./route');
    const challenge = createDataExportReauthChallenge({
      secret: 'test-secret',
      token: 'challenge-token',
      userId: 'user-1',
    });

    const response = await GET(
      createRequest({
        cookieChallenge: challenge,
        queryToken: 'challenge-token',
        sensitiveAction: 'settings:data-export',
      }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'http://localhost/settings?sensitiveAction=settings%3Adata-export',
    );
    expect(response.headers.get('set-cookie')).toContain(
      'patriviz.data-export-reauth=',
    );
    expect(markSensitiveAuthCompletedByUserIdMock).toHaveBeenCalledWith({
      purpose: 'data-export',
      userId: 'user-1',
    });
  });

  it('does not mark sensitive auth when the challenge is missing or mismatched', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    const { GET } = await import('./route');
    const challenge = createDataExportReauthChallenge({
      secret: 'test-secret',
      token: 'challenge-token',
      userId: 'user-2',
    });

    await GET(
      createRequest({
        cookieChallenge: challenge,
        queryToken: 'wrong-token',
      }),
    );

    expect(markSensitiveAuthCompletedByUserIdMock).not.toHaveBeenCalled();
  });
});

function createRequest(input: {
  cookieChallenge: string | null;
  queryToken: string | null;
  sensitiveAction?: string | null | undefined;
}) {
  const url = new URL('http://localhost/settings/data-export/verified');

  if (input.queryToken) {
    url.searchParams.set('token', input.queryToken);
  }

  if (input.sensitiveAction) {
    url.searchParams.set('sensitiveAction', input.sensitiveAction);
  }

  return {
    cookies: {
      get: jest.fn(() =>
        input.cookieChallenge ? { value: input.cookieChallenge } : undefined,
      ),
    },
    nextUrl: url,
    url: url.toString(),
  } as unknown as NextRequest;
}
