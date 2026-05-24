/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { HealthResponseBody } from '@/lib/health/health-checks';

const runLivenessCheckMock = jest.fn() as jest.MockedFunction<
  () => HealthResponseBody
>;
const runReadinessCheckMock = jest.fn() as jest.MockedFunction<
  () => Promise<HealthResponseBody>
>;

jest.mock('@/lib/health/health-checks', () => ({
  runLivenessCheck: runLivenessCheckMock,
}));

jest.mock('@/lib/health/health-readiness-runtime', () => ({
  runReadinessCheck: runReadinessCheckMock,
}));

describe('health route handlers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    runLivenessCheckMock.mockReturnValue({
      checks: [],
      status: 'ok',
      timestamp: '2026-05-18T00:00:00.000Z',
    });
    runReadinessCheckMock.mockResolvedValue({
      checks: [
        { name: 'server_env', status: 'ok' },
        { name: 'database', status: 'ok' },
      ],
      status: 'ok',
      timestamp: '2026-05-18T00:00:00.000Z',
    });
  });

  it('serves the liveness endpoint without caching', async () => {
    const { GET } = await import('./live/route');

    const response = GET();

    await expect(response.json()).resolves.toMatchObject({ status: 'ok' });
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('serves readiness failures as unavailable', async () => {
    const { GET } = await import('./ready/route');
    runReadinessCheckMock.mockResolvedValueOnce({
      checks: [{ name: 'database', status: 'error' }],
      status: 'error',
      timestamp: '2026-05-18T00:00:00.000Z',
    });

    const response = await GET();

    await expect(response.json()).resolves.toMatchObject({ status: 'error' });
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
});
