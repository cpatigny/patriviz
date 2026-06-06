/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NextRequest } from 'next/server';

const cleanupExpiredAuthSessionsMock = jest.fn() as jest.MockedFunction<
  (input: unknown) => Promise<{ deletedSessions: number }>
>;
const getServerEnvMock = jest.fn() as jest.MockedFunction<
  () => { CRON_SECRET?: string }
>;
const writeServerLogMock = jest.fn();

jest.mock('@/lib/auth/session-cleanup-repository', () => ({
  cleanupExpiredAuthSessions: cleanupExpiredAuthSessionsMock,
}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: getServerEnvMock,
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

describe('session cleanup cron route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getServerEnvMock.mockReturnValue({
      CRON_SECRET: 'test-cron-secret-with-enough-length',
    });
    cleanupExpiredAuthSessionsMock.mockResolvedValue({
      deletedSessions: 4,
    });
  });

  it('rejects requests without the Vercel cron secret', async () => {
    const { GET } = await import('./route');

    const response = await GET(createRequest());

    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized.' });
    expect(response.status).toBe(401);
    expect(cleanupExpiredAuthSessionsMock).not.toHaveBeenCalled();
  });

  it('returns unavailable when cron is not configured', async () => {
    getServerEnvMock.mockReturnValueOnce({});
    const { GET } = await import('./route');

    const response = await GET(
      createRequest('Bearer test-cron-secret-with-enough-length'),
    );

    await expect(response.json()).resolves.toEqual({
      error: 'Cron endpoint is not configured.',
    });
    expect(response.status).toBe(503);
    expect(cleanupExpiredAuthSessionsMock).not.toHaveBeenCalled();
  });

  it('cleans expired sessions for authorized Vercel cron requests', async () => {
    const { GET } = await import('./route');

    const response = await GET(
      createRequest('Bearer test-cron-secret-with-enough-length'),
    );

    await expect(response.json()).resolves.toEqual({
      deletedSessions: 4,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(cleanupExpiredAuthSessionsMock).toHaveBeenCalledWith({
      now: expect.any(Date),
      take: 500,
    });
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'auth_session.cleanup_completed',
      fields: {
        deletedSessions: 4,
        limit: 500,
      },
      level: 'info',
    });
  });
});

function createRequest(authorization?: string) {
  return new NextRequest(
    'https://patriviz.com/api/cron/session-cleanup',
    authorization ? { headers: { authorization } } : undefined,
  );
}
