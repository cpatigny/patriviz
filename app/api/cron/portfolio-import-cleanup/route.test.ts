/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NextRequest } from 'next/server';

const cleanupExpiredPrismaPortfolioImportBatchesMock =
  jest.fn() as jest.MockedFunction<
    (input: unknown) => Promise<{ deletedBatches: number; deletedRows: number }>
  >;
const getServerEnvMock = jest.fn() as jest.MockedFunction<
  () => { CRON_SECRET?: string }
>;
const writeServerLogMock = jest.fn();

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: getServerEnvMock,
}));

jest.mock('@/lib/portfolio/imports/portfolio-import-repository', () => ({
  cleanupExpiredPrismaPortfolioImportBatches:
    cleanupExpiredPrismaPortfolioImportBatchesMock,
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

describe('portfolio import cleanup cron route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getServerEnvMock.mockReturnValue({
      CRON_SECRET: 'test-cron-secret-with-enough-length',
    });
    cleanupExpiredPrismaPortfolioImportBatchesMock.mockResolvedValue({
      deletedBatches: 2,
      deletedRows: 7,
    });
  });

  it('rejects requests without the Vercel cron secret', async () => {
    const { GET } = await import('./route');

    const response = await GET(createRequest());

    await expect(response.json()).resolves.toEqual({ error: 'Unauthorized.' });
    expect(response.status).toBe(401);
    expect(
      cleanupExpiredPrismaPortfolioImportBatchesMock,
    ).not.toHaveBeenCalled();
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
    expect(
      cleanupExpiredPrismaPortfolioImportBatchesMock,
    ).not.toHaveBeenCalled();
  });

  it('runs a bounded cleanup for authorized Vercel cron requests', async () => {
    const { GET } = await import('./route');

    const response = await GET(
      createRequest('Bearer test-cron-secret-with-enough-length'),
    );

    await expect(response.json()).resolves.toEqual({
      deletedBatches: 2,
      deletedRows: 7,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(cleanupExpiredPrismaPortfolioImportBatchesMock).toHaveBeenCalledWith(
      {
        now: expect.any(Date),
        take: 500,
      },
    );
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'portfolio_import.cleanup_completed',
      fields: {
        deletedBatches: 2,
        deletedRows: 7,
        limit: 500,
      },
      level: 'info',
    });
  });
});

function createRequest(authorization?: string) {
  return new NextRequest(
    'https://patriviz.com/api/cron/portfolio-import-cleanup',
    authorization ? { headers: { authorization } } : undefined,
  );
}
