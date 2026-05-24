/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { NextRequest } from 'next/server';

import { createAccountDeletionReauthChallenge } from '@/lib/auth/account-deletion-reauth-challenge';

const markSensitiveAuthCompletedByUserIdMock = jest.fn() as jest.MockedFunction<
  (input: { purpose: string; userId: string }) => Promise<boolean>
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

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    AUTH_SECRET: 'test-secret',
  }),
}));

describe('account deletion reauth callback route', () => {
  beforeEach(() => {
    markSensitiveAuthCompletedByUserIdMock.mockReset();
    requireCurrentProfileMock.mockReset();
  });

  it('marks sensitive auth when the callback token matches the challenge cookie', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    markSensitiveAuthCompletedByUserIdMock.mockResolvedValue(true);
    const { GET } = await import('./route');
    const challenge = createAccountDeletionReauthChallenge({
      secret: 'test-secret',
      token: 'challenge-token',
      userId: 'user-1',
    });

    const response = await GET(
      createRequest({
        cookieChallenge: challenge,
        queryToken: 'challenge-token',
      }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'http://localhost/settings#zone-sensible',
    );
    expect(response.headers.get('set-cookie')).toContain(
      'patriviz.account-deletion-reauth=',
    );
    expect(markSensitiveAuthCompletedByUserIdMock).toHaveBeenCalledWith({
      purpose: 'account-deletion',
      userId: 'user-1',
    });
  });

  it('preserves a valid sensitive-action return marker after a valid callback', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    markSensitiveAuthCompletedByUserIdMock.mockResolvedValue(true);
    const { GET } = await import('./route');
    const challenge = createAccountDeletionReauthChallenge({
      secret: 'test-secret',
      token: 'challenge-token',
      userId: 'user-1',
    });

    const response = await GET(
      createRequest({
        cookieChallenge: challenge,
        queryToken: 'challenge-token',
        sensitiveAction: 'settings:delete-account',
      }),
    );

    expect(response.headers.get('location')).toBe(
      'http://localhost/settings?sensitiveAction=settings%3Adelete-account#zone-sensible',
    );
  });

  it('does not mark sensitive auth when the challenge is missing or mismatched', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      userId: 'user-1',
    });
    const { GET } = await import('./route');
    const challenge = createAccountDeletionReauthChallenge({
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
  const url = new URL('http://localhost/settings/account-deletion/verified');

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
