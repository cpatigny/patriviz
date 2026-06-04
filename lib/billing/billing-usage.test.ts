import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('server-only', () => ({}));

const queryRawMock = jest.fn<() => Promise<Array<{ id: string }>>>();
const transactionMock =
  jest.fn<
    (
      callback: (transaction: { $queryRaw: typeof queryRawMock }) => unknown,
    ) => unknown
  >();

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: transactionMock,
  },
}));

describe('withBillingQuotaLock', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    transactionMock.mockImplementation((callback) =>
      callback({
        $queryRaw: queryRawMock,
      }),
    );
  });

  it('locks the profile before running the quota-sensitive operation', async () => {
    queryRawMock.mockResolvedValueOnce([{ id: 'profile-1' }]);
    const operation = jest.fn<() => Promise<{ ok: true }>>();
    operation.mockResolvedValueOnce({ ok: true });
    const { withBillingQuotaLock } = await import('./billing-usage');

    await expect(withBillingQuotaLock('profile-1', operation)).resolves.toEqual(
      { ok: true },
    );

    expect(queryRawMock).toHaveBeenCalledTimes(1);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('does not run the operation when the active profile cannot be locked', async () => {
    queryRawMock.mockResolvedValueOnce([]);
    const operation = jest.fn<() => Promise<{ ok: true }>>();
    const { withBillingQuotaLock } = await import('./billing-usage');

    await expect(
      withBillingQuotaLock('missing-profile', operation),
    ).resolves.toEqual({
      message: 'Profil introuvable.',
      ok: false,
    });

    expect(operation).not.toHaveBeenCalled();
  });
});
