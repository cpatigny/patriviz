import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const requireAdminMock = jest.fn<() => Promise<unknown>>();
const sameOriginMock = jest.fn<() => Promise<unknown>>();
const rateLimitMock = jest.fn<() => Promise<unknown>>();
const addEmailMock =
  jest.fn<(email: string, actorId: string) => Promise<unknown>>();

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  requireAuthenticatedAdminAppUser: requireAdminMock,
}));
jest.mock('@/lib/rate-limit/actions', () => ({
  enforceServerActionSameOrigin: sameOriginMock,
}));
jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: rateLimitMock,
}));
jest.mock('@/lib/auth/allowed-google-email-repository', () => ({
  addAllowedGoogleEmail: addEmailMock,
}));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({ ADMIN_EMAIL: 'owner@example.com' }),
}));

describe('owner invitation actions', () => {
  beforeEach(() => {
    requireAdminMock.mockReset();
    sameOriginMock.mockReset();
    rateLimitMock.mockReset();
    addEmailMock.mockReset();
    sameOriginMock.mockResolvedValue({ ok: true });
    rateLimitMock.mockResolvedValue({ ok: true });
    addEmailMock.mockResolvedValue({ id: 'invitation-1' });
  });

  it('rejects an ordinary admin without writing an invitation', async () => {
    requireAdminMock.mockResolvedValue({
      id: 'admin-1',
      role: 'ADMIN',
      email: 'admin@example.com',
    });
    const { addAllowedGoogleEmailAction } = await import('./actions');
    const formData = new FormData();
    formData.set('email', 'friend@example.com');

    await expect(addAllowedGoogleEmailAction(formData)).resolves.toMatchObject({
      status: 'error',
    });
    expect(addEmailMock).not.toHaveBeenCalled();
  });

  it('rejects a historical OWNER whose address is not ADMIN_EMAIL', async () => {
    requireAdminMock.mockResolvedValue({
      id: 'former-owner',
      role: 'OWNER',
      email: 'former@example.com',
    });
    const { addAllowedGoogleEmailAction } = await import('./actions');
    const formData = new FormData();
    formData.set('email', 'friend@example.com');
    await expect(addAllowedGoogleEmailAction(formData)).resolves.toMatchObject({
      status: 'error',
    });
    expect(addEmailMock).not.toHaveBeenCalled();
  });

  it('normalizes an owner invitation and rejects adding the configured owner', async () => {
    requireAdminMock.mockResolvedValue({
      id: 'owner-1',
      role: 'OWNER',
      email: 'owner@example.com',
    });
    const { addAllowedGoogleEmailAction } = await import('./actions');
    const formData = new FormData();
    formData.set('email', ' FRIEND@EXAMPLE.COM ');
    await expect(addAllowedGoogleEmailAction(formData)).resolves.toMatchObject({
      status: 'success',
    });
    expect(addEmailMock).toHaveBeenCalledWith('friend@example.com', 'owner-1');

    formData.set('email', 'owner@example.com');
    await expect(addAllowedGoogleEmailAction(formData)).resolves.toMatchObject({
      status: 'error',
    });
    expect(addEmailMock).toHaveBeenCalledTimes(1);
  });

  it('prevents changing or removing the protected owner entry', async () => {
    requireAdminMock.mockResolvedValue({
      id: 'owner-1',
      role: 'OWNER',
      email: 'owner@example.com',
    });
    const { updateAllowedGoogleEmailAction, removeAllowedGoogleEmailAction } =
      await import('./actions');
    const formData = new FormData();
    formData.set('id', 'configured-owner');
    formData.set('email', 'other@example.com');
    await expect(
      updateAllowedGoogleEmailAction(formData),
    ).resolves.toMatchObject({ status: 'error' });
    await expect(
      removeAllowedGoogleEmailAction(formData),
    ).resolves.toMatchObject({ status: 'error' });
  });
});
