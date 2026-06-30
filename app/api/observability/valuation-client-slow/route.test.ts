/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NextRequest } from 'next/server';

const requireCurrentProfileMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const enforceRateLimitMock =
  jest.fn<(...args: unknown[]) => Promise<unknown>>();
const writeServerLogMock = jest.fn();

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

describe('valuation client slow observability route', () => {
  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    requireCurrentProfileMock.mockResolvedValue({
      email: 'owner@example.com',
      profile: { displayName: 'Owner', id: 'profile-1' },
      userId: 'user-1',
    });
    enforceRateLimitMock.mockReset();
    enforceRateLimitMock.mockResolvedValue({
      limit: 60,
      ok: true,
      policyName: 'MUTATION_DEFAULT',
      remaining: 59,
      resetAt: new Date('2026-06-30T12:00:00.000Z'),
    });
    writeServerLogMock.mockReset();
  });

  it('writes a privacy-safe slow valuation client timing log', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      createRequest({
        connectionEffectiveType: '4g',
        documentHidden: false,
        focused: true,
        operation: 'create',
        outcome: 'success',
        timings: {
          optimisticMs: 12,
          pendingDurationMs: 7000,
          submitToPendingMs: 5,
          submitToRefreshMs: 7025,
          submitToSuccessStateMs: 7010,
          totalMs: 7025,
        },
        visibilityState: 'visible',
      }),
    );

    expect(response.status).toBe(204);
    expect(enforceRateLimitMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actorType: 'profile',
        policyName: 'MUTATION_DEFAULT',
        route: '/api/observability/valuation-client-slow',
      }),
    );
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'portfolio_valuation.client_slow',
      fields: {
        connectionEffectiveType: '4g',
        documentHidden: false,
        focused: true,
        operation: 'create',
        optimisticMs: 12,
        outcome: 'success',
        pendingDurationMs: 7000,
        submitToPendingMs: 5,
        submitToRefreshMs: 7025,
        submitToSuccessStateMs: 7010,
        totalMs: 7025,
        visibilityState: 'visible',
      },
      level: 'warn',
    });
  });

  it('rejects cross-origin requests before authentication and logging', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      createRequest(
        {
          operation: 'delete',
          outcome: 'pagehide_pending',
          timings: { totalMs: 15000 },
        },
        { origin: 'https://evil.test' },
      ),
    );

    expect(response.status).toBe(403);
    expect(requireCurrentProfileMock).not.toHaveBeenCalled();
    expect(writeServerLogMock).not.toHaveBeenCalled();
  });

  it('rejects invalid payloads without writing a log', async () => {
    const { POST } = await import('./route');

    const response = await POST(
      createRequest({
        accountId: 'account-1',
        operation: 'create',
        outcome: 'success',
        timings: { totalMs: 7000 },
      }),
    );

    expect(response.status).toBe(400);
    expect(writeServerLogMock).not.toHaveBeenCalled();
  });
});

function createRequest(
  body: unknown,
  headers: { origin?: string | undefined } = {},
) {
  return new NextRequest(
    'https://patriviz.test/api/observability/valuation-client-slow',
    {
      body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
        host: 'patriviz.test',
        origin: headers.origin ?? 'https://patriviz.test',
      },
      method: 'POST',
    },
  );
}
