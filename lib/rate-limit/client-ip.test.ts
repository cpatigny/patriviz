import { describe, expect, it } from '@jest/globals';

import { getClientIp } from './client-ip';

describe('getClientIp', () => {
  it('uses the first forwarded IP from a trusted platform header', () => {
    expect(
      getClientIp({
        headers: new Headers({
          'x-forwarded-for': '203.0.113.10, 10.0.0.5',
          'x-real-ip': '198.51.100.7',
        }),
      }),
    ).toBe('203.0.113.10');
  });

  it('falls back to x-real-ip and then unknown', () => {
    expect(
      getClientIp({
        headers: new Headers({
          'x-real-ip': '198.51.100.7',
        }),
      }),
    ).toBe('198.51.100.7');

    expect(getClientIp({ headers: new Headers() })).toBe('unknown');
  });
});
