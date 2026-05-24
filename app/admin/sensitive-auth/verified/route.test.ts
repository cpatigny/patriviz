/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextRequest } from 'next/server';

import { createAdminSensitiveReauthChallenge } from '@/lib/auth/admin-sensitive-reauth-challenge';

const markSensitiveAuthCompletedByUserIdMock = jest.fn() as jest.MockedFunction<
  (input: { purpose: string; userId: string }) => Promise<boolean>
>;
const requireAuthenticatedAdminAppUserMock = jest.fn() as jest.MockedFunction<
  () => Promise<unknown>
>;
const requireCurrentProfileMock = jest.fn() as jest.MockedFunction<
  () => Promise<{ email: string; userId: string }>
>;

jest.mock('@/lib/auth/sensitive-auth-store', () => ({
  markSensitiveAuthCompletedByUserId: markSensitiveAuthCompletedByUserIdMock,
  SENSITIVE_AUTH_PURPOSES: {
    accountDeletion: 'account-deletion',
    adminUserManagement: 'admin-user-management',
  },
}));

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAuthenticatedAdminAppUserMock,
}));

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    AUTH_SECRET: 'test-secret',
  }),
}));

describe('admin sensitive-auth callback route', () => {
  beforeEach(() => {
    markSensitiveAuthCompletedByUserIdMock.mockReset();
    requireAuthenticatedAdminAppUserMock.mockReset();
    requireCurrentProfileMock.mockReset();
  });

  it('marks sensitive auth and preserves the requested admin dialog marker', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({});
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    markSensitiveAuthCompletedByUserIdMock.mockResolvedValue(true);
    const { GET } = await import('./route');
    const challenge = createAdminSensitiveReauthChallenge({
      secret: 'test-secret',
      token: 'challenge-token',
      userId: 'user-1',
    });

    const response = await GET(
      createRequest({
        cookieChallenge: challenge,
        queryToken: 'challenge-token',
        sensitiveAction: 'admin-user-role:user-2',
      }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'http://localhost/admin/accounts?sensitiveAction=admin-user-role%3Auser-2',
    );
    expect(response.headers.get('set-cookie')).toContain(
      'patriviz.admin-sensitive-reauth=',
    );
    expect(markSensitiveAuthCompletedByUserIdMock).toHaveBeenCalledWith({
      purpose: 'admin-user-management',
      userId: 'user-1',
    });
  });

  it('redirects back to the requested admin detail page after valid reauthentication', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({});
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    markSensitiveAuthCompletedByUserIdMock.mockResolvedValue(true);
    const { GET } = await import('./route');
    const challenge = createAdminSensitiveReauthChallenge({
      secret: 'test-secret',
      token: 'challenge-token',
      userId: 'user-1',
    });

    const response = await GET(
      createRequest({
        cookieChallenge: challenge,
        queryToken: 'challenge-token',
        returnTo: '/admin/accounts/user-2',
        sensitiveAction: 'admin-user-delete:user-2',
      }),
    );

    expect(response.headers.get('location')).toBe(
      'http://localhost/admin/accounts/user-2?sensitiveAction=admin-user-delete%3Auser-2',
    );
  });

  it('ignores unsafe return paths', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({});
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    markSensitiveAuthCompletedByUserIdMock.mockResolvedValue(true);
    const { GET } = await import('./route');
    const challenge = createAdminSensitiveReauthChallenge({
      secret: 'test-secret',
      token: 'challenge-token',
      userId: 'user-1',
    });

    const response = await GET(
      createRequest({
        cookieChallenge: challenge,
        queryToken: 'challenge-token',
        returnTo: 'https://evil.test/admin/accounts/user-2',
        sensitiveAction: 'admin-user-delete:user-2',
      }),
    );

    expect(response.headers.get('location')).toBe(
      'http://localhost/admin/accounts?sensitiveAction=admin-user-delete%3Auser-2',
    );
  });

  it('does not preserve the dialog marker when the challenge is invalid', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({});
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    const { GET } = await import('./route');

    const response = await GET(
      createRequest({
        cookieChallenge: null,
        queryToken: 'challenge-token',
        sensitiveAction: 'admin-user-role:user-2',
      }),
    );

    expect(response.headers.get('location')).toBe(
      'http://localhost/admin/accounts',
    );
    expect(markSensitiveAuthCompletedByUserIdMock).not.toHaveBeenCalled();
  });
});

function createRequest(input: {
  cookieChallenge: string | null;
  queryToken: string | null;
  returnTo?: string | null | undefined;
  sensitiveAction?: string | null | undefined;
}) {
  const url = new URL('http://localhost/admin/sensitive-auth/verified');

  if (input.queryToken) {
    url.searchParams.set('token', input.queryToken);
  }

  if (input.sensitiveAction) {
    url.searchParams.set('sensitiveAction', input.sensitiveAction);
  }

  if (input.returnTo) {
    url.searchParams.set('returnTo', input.returnTo);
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
