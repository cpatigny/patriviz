/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));

const redisMock = {
  getDel: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
  set: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
};

jest.mock('@/lib/redis', () => ({
  getRedisClient: jest.fn(async () => redisMock),
}));

describe('legal acceptance proof token store', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('issues a short-lived legal proof token without exposing the raw token', async () => {
    redisMock.set.mockResolvedValue('OK');
    const { issueLegalAcceptanceProofDownloadToken } =
      await import('./legal-acceptance-proof-token-store');

    const token = await issueLegalAcceptanceProofDownloadToken({
      adminUserId: 'admin-user',
      exportedAt: '2026-01-01T10:00:00.000Z',
      legalAcceptanceId: 'acceptance-1',
      targetProfileId: 'profile-1',
      targetUserId: 'user-1',
    });

    expect(token).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(redisMock.set).toHaveBeenCalledWith(
      expect.stringMatching(
        /^patriviz:legal-acceptance-proof-download:v1:[a-f0-9]{64}$/,
      ),
      JSON.stringify({
        adminUserId: 'admin-user',
        exportedAt: '2026-01-01T10:00:00.000Z',
        legalAcceptanceId: 'acceptance-1',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
      { PX: 60_000 },
    );
    expect(redisMock.set.mock.calls[0]?.[0]).not.toContain(token);
  });

  it('consumes and validates a legal proof grant atomically', async () => {
    redisMock.getDel.mockResolvedValue(
      JSON.stringify({
        adminUserId: 'admin-user',
        exportedAt: '2026-01-01T10:00:00.000Z',
        legalAcceptanceId: 'acceptance-1',
        targetProfileId: 'profile-1',
        targetUserId: 'user-1',
      }),
    );
    const { consumeLegalAcceptanceProofDownloadToken } =
      await import('./legal-acceptance-proof-token-store');

    await expect(
      consumeLegalAcceptanceProofDownloadToken('download-token'),
    ).resolves.toEqual({
      adminUserId: 'admin-user',
      exportedAt: '2026-01-01T10:00:00.000Z',
      legalAcceptanceId: 'acceptance-1',
      targetProfileId: 'profile-1',
      targetUserId: 'user-1',
    });
    expect(redisMock.getDel).toHaveBeenCalledWith(
      expect.stringMatching(
        /^patriviz:legal-acceptance-proof-download:v1:[a-f0-9]{64}$/,
      ),
    );
  });
});
