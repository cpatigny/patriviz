import { describe, expect, it } from '@jest/globals';
import {
  getAdminWithdrawalRefundSummary,
  parseAdminWithdrawalSearchParams,
  getAdminWithdrawalsHref,
} from './admin-withdrawal-presentation';

describe('admin withdrawal presentation', () => {
  it('does not display a pending amount as refunded or an unresolved amount as zero', () => {
    expect(
      getAdminWithdrawalRefundSummary({ paymentPlanAt: null, refunds: [] }),
    ).toEqual({ planned: null, confirmed: null });
    const result = getAdminWithdrawalRefundSummary({
      paymentPlanAt: new Date(),
      refunds: [
        { amountCents: 4800, currency: 'eur', status: 'pending' },
        { amountCents: 200, currency: 'eur', status: 'succeeded' },
      ],
    });
    expect(result.planned?.replaceAll(/\s/g, '')).toBe('50,00€');
    expect(result.confirmed?.replaceAll(/\s/g, '')).toBe('2,00€');
  });
  it('keeps currencies separate and failed or canceled refunds out of confirmed amounts', () => {
    const result = getAdminWithdrawalRefundSummary({
      paymentPlanAt: new Date(),
      refunds: [
        { amountCents: 1000, currency: 'eur', status: 'failed' },
        { amountCents: 2000, currency: 'usd', status: 'canceled' },
      ],
    });
    expect(result.confirmed).toBeNull();
    expect(result.planned).toContain('10,00');
    expect(result.planned).toContain('20,00');
  });
  it('parses filters and rejects invalid arrays, statuses and partial user scope', () => {
    expect(
      parseAdminWithdrawalSearchParams({
        q: '  Alice  ',
        status: 'MANUAL_REVIEW',
        attention: '1',
      }),
    ).toEqual({ query: 'Alice', status: 'MANUAL_REVIEW', attention: true });
    for (const input of [
      { q: ['Alice'] },
      { status: 'anything' },
      { userId: 'user-1' },
      { profileId: 'profile-1' },
      { q: 'x'.repeat(161) },
    ]) {
      expect(parseAdminWithdrawalSearchParams(input)).toBeNull();
    }
  });
  it('preserves scoped search filters across pagination and encodes user input', () => {
    const href = getAdminWithdrawalsHref({
      query: 'a&b',
      attention: true,
      userId: 'user-1',
      profileId: 'profile-1',
      after: 'cursor+/=',
    });
    const query = new URL(href, 'https://patriviz.test').searchParams;
    expect(query.get('q')).toBe('a&b');
    expect(query.get('after')).toBe('cursor+/=');
    expect(query.get('userId')).toBe('user-1');
    expect(query.get('profileId')).toBe('profile-1');
  });
});
