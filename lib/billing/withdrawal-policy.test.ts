import {
  computeWithdrawalRefund,
  getWithdrawalDeadline,
  isWithdrawalEligible,
} from './withdrawal-policy';

describe('statutory withdrawal policy', () => {
  it('uses the Paris calendar and includes the entire last day', () => {
    const conclusion = new Date('2026-09-01T23:30:00Z');
    expect(getWithdrawalDeadline(conclusion).toISOString()).toBe(
      '2026-09-16T21:59:59.999Z',
    );
    expect(
      isWithdrawalEligible(conclusion, new Date('2026-09-16T21:59:59.999Z')),
    ).toBe(true);
    expect(
      isWithdrawalEligible(conclusion, new Date('2026-09-16T22:00:00Z')),
    ).toBe(false);
  });
  it('extends a weekend and the national holiday and handles DST', () => {
    expect(
      getWithdrawalDeadline(new Date('2026-04-20T10:00:00Z')).toISOString(),
    ).toBe('2026-05-04T21:59:59.999Z');
    expect(
      getWithdrawalDeadline(new Date('2026-05-11T10:00:00Z')).toISOString(),
    ).toBe('2026-05-26T21:59:59.999Z');
    expect(
      getWithdrawalDeadline(new Date('2026-10-19T10:00:00Z')).toISOString(),
    ).toBe('2026-11-02T22:59:59.999Z');
  });
  it('rejects invalid and future conclusion dates', () => {
    expect(isWithdrawalEligible(new Date('invalid'), new Date())).toBe(false);
    expect(
      isWithdrawalEligible(new Date('2027-01-01'), new Date('2026-01-01')),
    ).toBe(false);
  });
  it('extends a Saturday, Labour Day and Easter Monday', () => {
    expect(
      getWithdrawalDeadline(new Date('2026-09-12T10:00:00Z')).toISOString(),
    ).toBe('2026-09-28T21:59:59.999Z');
    expect(
      getWithdrawalDeadline(new Date('2026-04-17T10:00:00Z')).toISOString(),
    ).toBe('2026-05-04T21:59:59.999Z');
    expect(
      getWithdrawalDeadline(new Date('2026-03-23T10:00:00Z')).toISOString(),
    ).toBe('2026-04-07T21:59:59.999Z');
  });
  const payment = {
    amountPaidCents: 1000,
    alreadyRefundedCents: 100,
    periodStart: 0,
    periodEnd: 1000,
    submittedAt: 500,
    hasConsent: true,
    trialEnd: null,
  };
  it('deducts prior refunds from entitlement, rather than prorating remaining money', () => {
    expect(computeWithdrawalRefund(payment)).toBe(400);
    expect(computeWithdrawalRefund({ ...payment, hasConsent: false })).toBe(
      900,
    );
  });
  it('excludes free trial time and never refunds more than available paid cash', () => {
    expect(computeWithdrawalRefund({ ...payment, trialEnd: 500 })).toBe(900);
    expect(computeWithdrawalRefund({ ...payment, submittedAt: 1001 })).toBe(0);
    expect(
      computeWithdrawalRefund({ ...payment, alreadyRefundedCents: 800 }),
    ).toBe(0);
  });
  it.each([
    { amountPaidCents: NaN },
    { alreadyRefundedCents: -1 },
    { alreadyRefundedCents: 2000 },
    { periodEnd: 0 },
  ])('fails closed on malformed monetary evidence %j', (change) => {
    expect(() => computeWithdrawalRefund({ ...payment, ...change })).toThrow();
  });
});
