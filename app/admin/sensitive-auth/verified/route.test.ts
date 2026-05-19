/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextRequest } from 'next/server';

import { createAdminSensitiveReauthChallenge } from '@/lib/auth/admin-sensitive-reauth-challenge';

const markSensitiveAuthCompletedByEmailMock = jest.fn() as jest.MockedFunction<
  (email: string) => Promise<number>
>;
const requireAuthenticatedAdminAppUserMock = jest.fn() as jest.MockedFunction<
  () => Promise<unknown>
>;
const requireCurrentProfileMock = jest.fn() as jest.MockedFunction<
  () => Promise<{ email: string; userId: string }>
>;

jest.mock('@/lib/auth/account-deletion-repository', () => ({
  markSensitiveAuthCompletedByEmail: markSensitiveAuthCompletedByEmailMock,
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
    markSensitiveAuthCompletedByEmailMock.mockReset();
    requireAuthenticatedAdminAppUserMock.mockReset();
    requireCurrentProfileMock.mockReset();
  });

  it('marks sensitive auth and preserves the requested admin dialog marker', async () => {
    requireAuthenticatedAdminAppUserMock.mockResolvedValue({});
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    markSensitiveAuthCompletedByEmailMock.mockResolvedValue(1);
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
    expect(markSensitiveAuthCompletedByEmailMock).toHaveBeenCalledWith(
      'owner@example.com',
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
    expect(markSensitiveAuthCompletedByEmailMock).not.toHaveBeenCalled();
  });
});

function createRequest(input: {
  cookieChallenge: string | null;
  queryToken: string | null;
  sensitiveAction?: string | null | undefined;
}) {
  const url = new URL('http://localhost/admin/sensitive-auth/verified');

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
