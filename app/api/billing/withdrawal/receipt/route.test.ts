/** @jest-environment node */
import { afterAll, beforeEach, expect, it, jest } from '@jest/globals';
const previousLegacyBillingFlag = process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
const getCurrentProfileMock = jest.fn();
const getReceiptMock = jest.fn();
const enforceRateLimitMock = jest.fn();
jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));
jest.mock('@/lib/billing/withdrawal-workflow', () => ({
  getOwnedWithdrawalReceipt: getReceiptMock,
}));
jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));
beforeEach(() => {
  process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
  jest.clearAllMocks();
  getCurrentProfileMock.mockResolvedValue({
    userId: 'user-1',
    email: 'camille@example.com',
    profile: { id: 'profile-1' },
  } as never);
  enforceRateLimitMock.mockResolvedValue({ ok: true } as never);
  getReceiptMock.mockResolvedValue(null as never);
});
afterAll(() => {
  if (previousLegacyBillingFlag === undefined) {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
  } else {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = previousLegacyBillingFlag;
  }
});
it('closes historical receipt downloads while legacy billing is disabled', async () => {
  delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
  const { GET } = await import('./route');

  const response = await GET(
    new Request(
      'https://patriviz.test/api/billing/withdrawal/receipt?id=own-1',
    ),
  );

  expect(response.status).toBe(410);
  expect(getCurrentProfileMock).not.toHaveBeenCalled();
  expect(getReceiptMock).not.toHaveBeenCalled();
});
it('denies receipt access belonging to another account', async () => {
  const { GET } = await import('./route');
  const response = await GET(
    new Request(
      'https://patriviz.test/api/billing/withdrawal/receipt?id=victim',
    ),
  );
  expect(response.status).toBe(404);
  expect(getReceiptMock).toHaveBeenCalledWith(
    { profileId: 'profile-1', userId: 'user-1' },
    'victim',
  );
});
it('returns immutable text as a private downloadable durable receipt', async () => {
  getReceiptMock.mockResolvedValue({
    id: 'own-1',
    receiptText: 'Déclaration reçue le 12 septembre à 10:00.',
  } as never);
  const { GET } = await import('./route');
  const response = await GET(
    new Request(
      'https://patriviz.test/api/billing/withdrawal/receipt?id=own-1',
    ),
  );
  expect(response.headers.get('content-disposition')).toContain('attachment');
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.get('content-type')).toBe(
    'text/plain; charset=utf-8',
  );
  expect(await response.text()).toBe(
    'Déclaration reçue le 12 septembre à 10:00.',
  );
});
it('requires authentication even with a known receipt ID', async () => {
  getCurrentProfileMock.mockResolvedValue(null as never);
  const { GET } = await import('./route');
  expect(
    (
      await GET(
        new Request(
          'https://patriviz.test/api/billing/withdrawal/receipt?id=own-1',
        ),
      )
    ).status,
  ).toBe(401);
  expect(getReceiptMock).not.toHaveBeenCalled();
});
