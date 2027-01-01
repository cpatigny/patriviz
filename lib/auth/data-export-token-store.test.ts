/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));
let mockSession: string | null = 'session-a';
jest.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'authjs.session-token' && mockSession
        ? { value: mockSession }
        : undefined,
  }),
}));

const redisMock = {
  getDel: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
  set: jest.fn<(...args: unknown[]) => Promise<string | null>>(),
};

jest.mock('@/lib/redis', () => ({
  getRedisClient: jest.fn(async () => redisMock),
}));

describe('data export token store', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('issues a short-lived token without exposing the raw token in the key', async () => {
    redisMock.set.mockResolvedValue('OK');
    const { issueDataExportDownloadToken } =
      await import('./data-export-token-store');

    const token = await issueDataExportDownloadToken({
      kind: 'self',
      profileId: 'profile-1',
      userId: 'user-1',
    });

    expect(token).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(redisMock.set).toHaveBeenCalledWith(
      expect.stringMatching(/^patriviz:data-export-download:v2:[a-f0-9]{64}$/),
      JSON.stringify({
        kind: 'self',
        profileId: 'profile-1',
        userId: 'user-1',
      }),
      { PX: 60_000 },
    );
    expect(redisMock.set.mock.calls[0]?.[0]).not.toContain(token);
  });

  it('consumes and validates an admin grant atomically', async () => {
    redisMock.getDel.mockResolvedValue(
      JSON.stringify({
        adminUserId: 'admin-user',
        kind: 'admin',
        targetProfileId: 'target-profile',
        targetUserId: 'target-user',
      }),
    );
    const { consumeDataExportDownloadToken } =
      await import('./data-export-token-store');

    await expect(
      consumeDataExportDownloadToken('download-token'),
    ).resolves.toEqual({
      adminUserId: 'admin-user',
      kind: 'admin',
      targetProfileId: 'target-profile',
      targetUserId: 'target-user',
    });
    expect(redisMock.getDel).toHaveBeenCalledWith(
      expect.stringMatching(/^patriviz:data-export-download:v2:[a-f0-9]{64}$/),
    );
  });

  it('scopes one-use downloads to the verified session', async () => {
    const { consumeDataExportDownloadToken } =
      await import('./data-export-token-store');
    await consumeDataExportDownloadToken('download-token');
    mockSession = 'session-b';
    await consumeDataExportDownloadToken('download-token');
    mockSession = 'session-a';
    expect(redisMock.getDel.mock.calls[0]?.[0]).not.toBe(
      redisMock.getDel.mock.calls[1]?.[0],
    );
  });

  it('rejects malformed stored grants', async () => {
    redisMock.getDel.mockResolvedValue(JSON.stringify({ kind: 'admin' }));
    const { consumeDataExportDownloadToken } =
      await import('./data-export-token-store');

    await expect(
      consumeDataExportDownloadToken('download-token'),
    ).resolves.toBeNull();
  });
});
