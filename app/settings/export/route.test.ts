/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const requireCurrentProfileMock = jest.fn() as jest.MockedFunction<
  () => Promise<{ profile: { id: string }; userId: string }>
>;
const findProfileDataExportMock = jest.fn() as jest.MockedFunction<
  (input: { profileId: string; userId: string }) => Promise<unknown | null>
>;

jest.mock('@/lib/auth/profile-runtime', () => ({
  requireCurrentProfile: requireCurrentProfileMock,
}));

jest.mock('@/lib/auth/data-export-repository', () => ({
  findProfileDataExport: findProfileDataExportMock,
}));

describe('settings data export route', () => {
  beforeEach(() => {
    requireCurrentProfileMock.mockReset();
    findProfileDataExportMock.mockReset();
  });

  it('returns the current profile data as a JSON attachment', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    findProfileDataExportMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      schemaVersion: 1,
      user: { email: 'owner@example.com' },
    });
    const { GET } = await import('./route');

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(
      'application/json; charset=utf-8',
    );
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="patriviz-export-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    await expect(response.json()).resolves.toEqual({
      profile: { id: 'profile-1' },
      schemaVersion: 1,
      user: { email: 'owner@example.com' },
    });
    expect(findProfileDataExportMock).toHaveBeenCalledWith({
      profileId: 'profile-1',
      userId: 'user-1',
    });
  });

  it('returns not found when the current profile export cannot be loaded', async () => {
    requireCurrentProfileMock.mockResolvedValue({
      profile: { id: 'profile-1' },
      userId: 'user-1',
    });
    findProfileDataExportMock.mockResolvedValue(null);
    const { GET } = await import('./route');

    const response = await GET();

    expect(response.status).toBe(404);
  });
});
