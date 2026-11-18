/** @jest-environment node */
import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

const previousLegacyBillingFlag = process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;

const getCurrentProfileMock = jest.fn();
const enforceRateLimitMock = jest.fn();
const submitWithdrawalMock = jest.fn();
const getWithdrawalPreviewMock = jest.fn();
const deliverWithdrawalReceiptMock = jest.fn();
jest.mock('@/lib/auth/profile-runtime', () => ({
  getCurrentProfile: getCurrentProfileMock,
}));
jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));
jest.mock('@/lib/billing/withdrawal-workflow', () => ({
  submitWithdrawal: submitWithdrawalMock,
  getWithdrawalPreview: getWithdrawalPreviewMock,
}));
jest.mock('@/lib/billing/withdrawal-delivery', () => ({
  deliverWithdrawalReceipt: deliverWithdrawalReceiptMock,
}));
jest.mock('@/lib/observability/server-error-tracking', () => ({
  captureServerError: jest.fn(),
}));

const validBody = {
  confirmed: true,
  name: 'Camille Dupont',
  email: 'camille@example.com',
  contractReference: 'sub_own',
};
function request(body: unknown = validBody, origin = 'https://patriviz.test') {
  return new Request('https://patriviz.test/api/billing/withdrawal', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'patriviz.test',
      origin,
    },
    body: JSON.stringify(body),
  });
}
describe('withdrawal request trust boundary', () => {
  afterAll(() => {
    if (previousLegacyBillingFlag === undefined) {
      delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    } else {
      process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = previousLegacyBillingFlag;
    }
  });

  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    jest.clearAllMocks();
    getCurrentProfileMock.mockResolvedValue({
      userId: 'user-1',
      email: validBody.email,
      profile: { id: 'profile-1' },
    } as never);
    enforceRateLimitMock.mockResolvedValue({ ok: true } as never);
    submitWithdrawalMock.mockResolvedValue({
      ok: true,
      withdrawal: { id: 'withdrawal-1', status: 'ACCEPTED' },
    } as never);
    deliverWithdrawalReceiptMock.mockResolvedValue(undefined as never);
  });
  it('closes withdrawal preview and submission while legacy billing is disabled', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { GET, POST } = await import('./route');

    expect((await GET()).status).toBe(410);
    expect((await POST(request())).status).toBe(410);
    expect(getCurrentProfileMock).not.toHaveBeenCalled();
    expect(submitWithdrawalMock).not.toHaveBeenCalled();
    expect(getWithdrawalPreviewMock).not.toHaveBeenCalled();
  });
  it('records a confirmed request under the authenticated identity without requiring new CGV acceptance', async () => {
    const { POST } = await import('./route');
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(submitWithdrawalMock).toHaveBeenCalledWith(
      { profileId: 'profile-1', userId: 'user-1' },
      {
        name: validBody.name,
        email: validBody.email,
        contractReference: validBody.contractReference,
      },
    );
    expect(getCurrentProfileMock).toHaveBeenCalledWith();
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it.each([
    { ...validBody, amount: 99999 },
    { ...validBody, subscriptionId: 'sub_victim' },
    { ...validBody, profileId: 'victim' },
    { ...validBody, submittedAt: '2026-01-01' },
    { ...validBody, confirmed: false },
    { ...validBody, name: '   ' },
    { ...validBody, name: 'a'.repeat(161) },
    { ...validBody, name: 'Name\nForged receipt' },
    { ...validBody, email: 'victim@example.com' },
    { ...validBody, contractReference: undefined },
    { ...validBody, contractReference: '' },
    { ...validBody, contractReference: 'sub_own\nsub_other' },
  ])('rejects manipulated request %# before money movement', async (body) => {
    const { POST } = await import('./route');
    expect((await POST(request(body))).status).toBe(400);
    expect(submitWithdrawalMock).not.toHaveBeenCalled();
  });
  it('rejects cross-origin submissions before identity or payment lookup', async () => {
    const { POST } = await import('./route');
    expect(
      (await POST(request(validBody, 'https://attacker.example'))).status,
    ).toBe(403);
    expect(getCurrentProfileMock).not.toHaveBeenCalled();
    expect(submitWithdrawalMock).not.toHaveBeenCalled();
  });
  it('rejects unauthenticated callers', async () => {
    getCurrentProfileMock.mockResolvedValue(null as never);
    const { POST } = await import('./route');
    expect((await POST(request())).status).toBe(401);
    expect(submitWithdrawalMock).not.toHaveBeenCalled();
  });
  it('rejects a missing Origin header instead of weakening the browser CSRF boundary', async () => {
    const { POST } = await import('./route');
    const incoming = request();
    incoming.headers.delete('origin');
    expect((await POST(incoming)).status).toBe(403);
    expect(submitWithdrawalMock).not.toHaveBeenCalled();
  });
  it('enforces throttling before processing', async () => {
    enforceRateLimitMock.mockResolvedValue({
      ok: false,
      retryAfterSeconds: 60,
      limit: 10,
      remaining: 0,
      resetAt: new Date(),
    } as never);
    const { POST } = await import('./route');
    expect((await POST(request())).status).toBe(429);
    expect(submitWithdrawalMock).not.toHaveBeenCalled();
  });
  it('preserves the server denial of an expired declaration', async () => {
    submitWithdrawalMock.mockResolvedValue({
      ok: false,
      code: 'NOT_ELIGIBLE',
    } as never);
    const { POST } = await import('./route');
    expect((await POST(request())).status).toBe(409);
    expect(deliverWithdrawalReceiptMock).not.toHaveBeenCalled();
  });
  it('does not pretend the declaration failed when email delivery is unavailable', async () => {
    deliverWithdrawalReceiptMock.mockRejectedValue(
      new Error('provider unavailable') as never,
    );
    const { POST } = await import('./route');
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect((await response.json()).withdrawal.id).toBe('withdrawal-1');
  });
  it('returns only a generic error on infrastructure failure', async () => {
    submitWithdrawalMock.mockRejectedValue(
      new Error('secret Stripe payment details') as never,
    );
    const { POST } = await import('./route');
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('secret Stripe');
  });
  it('GET only reads eligibility, never accepts a declaration', async () => {
    getWithdrawalPreviewMock.mockResolvedValue({ status: 'expired' } as never);
    const { GET } = await import('./route');
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).status).toBe('expired');
    expect(submitWithdrawalMock).not.toHaveBeenCalled();
  });
});
