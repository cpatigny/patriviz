/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NextRequest } from 'next/server';

const purgeExpiredLegalAcceptancesMock = jest.fn() as jest.MockedFunction<
  (input: unknown) => Promise<{ deletedAcceptances: number }>
>;
const getServerEnvMock = jest.fn() as jest.MockedFunction<
  () => { CRON_SECRET?: string }
>;
const writeServerLogMock = jest.fn();

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: getServerEnvMock,
}));

jest.mock('@/lib/legal/legal-acceptance-repository', () => ({
  purgeExpiredLegalAcceptances: purgeExpiredLegalAcceptancesMock,
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

describe('legal acceptance purge cron route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getServerEnvMock.mockReturnValue({
      CRON_SECRET: 'test-cron-secret-with-enough-length',
    });
    purgeExpiredLegalAcceptancesMock.mockResolvedValue({
      deletedAcceptances: 3,
    });
  });

  it('rejects requests without the Vercel cron secret', async () => {
    const { GET } = await import('./route');

    const response = await GET(createRequest());

    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized.' });
    expect(response.status).toBe(401);
    expect(purgeExpiredLegalAcceptancesMock).not.toHaveBeenCalled();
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
    expect(purgeExpiredLegalAcceptancesMock).not.toHaveBeenCalled();
  });

  it('purges expired legal acceptances for authorized Vercel cron requests', async () => {
    const { GET } = await import('./route');

    const response = await GET(
      createRequest('Bearer test-cron-secret-with-enough-length'),
    );

    await expect(response.json()).resolves.toEqual({
      deletedAcceptances: 3,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(purgeExpiredLegalAcceptancesMock).toHaveBeenCalledWith({
      now: expect.any(Date),
      take: 500,
    });
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'legal_acceptance.purge_completed',
      fields: {
        deletedAcceptances: 3,
        limit: 500,
      },
      level: 'info',
    });
  });
});

function createRequest(authorization?: string) {
  return new NextRequest(
    'https://patriviz.com/api/cron/legal-acceptance-purge',
    authorization ? { headers: { authorization } } : undefined,
  );
}
