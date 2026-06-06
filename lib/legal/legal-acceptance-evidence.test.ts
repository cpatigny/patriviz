/**
 * @jest-environment node
 */

import { describe, expect, it, jest } from '@jest/globals';
import { createHmac } from 'node:crypto';

jest.mock('server-only', () => ({}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: () => ({
    LEGAL_AUDIT_SECRET: 'test-legal-audit-secret-with-enough-length',
  }),
}));

describe('legal acceptance evidence', () => {
  it('hashes the forwarded client IP and sanitizes the user-agent', async () => {
    const { createLegalAcceptanceRequestEvidence } =
      await import('./legal-acceptance-evidence');
    const headers = new Headers({
      'user-agent': ' Browser With   Whitespace ',
      'x-forwarded-for': '203.0.113.10, 198.51.100.10',
    });

    expect(createLegalAcceptanceRequestEvidence(headers)).toEqual({
      ipHash: createHmac('sha256', 'test-legal-audit-secret-with-enough-length')
        .update('legal-acceptance-ip:203.0.113.10')
        .digest('hex'),
      userAgent: 'Browser With Whitespace',
    });
  });

  it('does not persist unknown IP evidence or empty user-agents', async () => {
    const { createLegalAcceptanceRequestEvidence } =
      await import('./legal-acceptance-evidence');

    expect(createLegalAcceptanceRequestEvidence(new Headers())).toEqual({
      ipHash: null,
      userAgent: null,
    });
  });

  it('truncates user-agent evidence to 256 characters', async () => {
    const { sanitizeLegalAcceptanceUserAgent } =
      await import('./legal-acceptance-evidence');

    expect(sanitizeLegalAcceptanceUserAgent('a'.repeat(300))).toHaveLength(256);
  });

  it('removes control characters from user-agent evidence', async () => {
    const { sanitizeLegalAcceptanceUserAgent } =
      await import('./legal-acceptance-evidence');

    expect(
      sanitizeLegalAcceptanceUserAgent(' Browser\r\n With\tWhitespace '),
    ).toBe('Browser With Whitespace');
  });
});
