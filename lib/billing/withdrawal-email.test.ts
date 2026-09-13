/** @jest-environment node */

import { describe, expect, it, jest } from '@jest/globals';

import { sendWithdrawalReceiptEmail } from './withdrawal-email';

jest.mock('server-only', () => ({}));

const receipt = {
  id: 'wd_123',
  email: 'member@example.test',
  receiptText: 'Déclaration reçue le 12/09/2026 à 14:05 (Paris).',
};

const config = {
  apiKey: 're_test_placeholder',
  from: 'retractation@patriviz.test',
};

describe('withdrawal receipt email', () => {
  it('returns not_configured without making a network call when a sender is missing', async () => {
    const fetchImpl = jest.fn<typeof fetch>();

    await expect(
      sendWithdrawalReceiptEmail(receipt, {
        config: { apiKey: config.apiKey, from: undefined },
        fetchImpl,
      }),
    ).resolves.toEqual({ status: 'not_configured' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends the immutable receipt as plain text and reports provider acceptance', async () => {
    const requests: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl: typeof fetch = async (url, init) => {
      requests.push({ url: String(url), init: init ?? {} });
      return new Response(JSON.stringify({ id: 'email_provider_123' }), {
        status: 200,
      });
    };

    await expect(
      sendWithdrawalReceiptEmail(receipt, { config, fetchImpl }),
    ).resolves.toEqual({
      status: 'sent',
      providerMessageId: 'email_provider_123',
    });

    expect(requests).toHaveLength(1);
    const request = requests[0]!;
    expect(request.url).toBe('https://api.resend.com/emails');
    expect(request.init.method).toBe('POST');
    expect(request.init.headers).toEqual(
      expect.objectContaining({
        Authorization: 'Bearer re_test_placeholder',
        'Content-Type': 'application/json',
        'User-Agent': 'Patriviz/1.0',
      }),
    );
    expect(JSON.parse(String(request.init.body))).toEqual({
      from: 'retractation@patriviz.test',
      to: ['member@example.test'],
      subject: 'Accusé de réception de votre rétractation — Patriviz',
      text: 'Déclaration reçue le 12/09/2026 à 14:05 (Paris).',
    });
    expect(request.init.signal).toBeInstanceOf(AbortSignal);
  });

  it('uses the same idempotency key for repeated attempts of one receipt', async () => {
    const keys: string[] = [];
    const fetchImpl: typeof fetch = async (_url, init) => {
      const headers = init?.headers as Record<string, string>;
      keys.push(headers['Idempotency-Key'] ?? '');
      return new Response(JSON.stringify({ id: 'email_provider_123' }), {
        status: 200,
      });
    };

    await sendWithdrawalReceiptEmail(receipt, { config, fetchImpl });
    await sendWithdrawalReceiptEmail(receipt, { config, fetchImpl });

    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0]).toMatch(/^withdrawal-receipt\/[a-f0-9]{64}$/);
  });

  it('sends persisted HTML and unchanged plain text with identical payloads on retry', async () => {
    const bodies: string[] = [];
    const fetchImpl: typeof fetch = async (_url, init) => {
      bodies.push(String(init?.body));
      return new Response(JSON.stringify({ id: 'email_provider_123' }), {
        status: 200,
      });
    };
    const htmlReceipt = {
      ...receipt,
      receiptHtml:
        '<html lang="fr"><body>Déclaration figée &amp; conservée.</body></html>',
    };
    await sendWithdrawalReceiptEmail(htmlReceipt, { config, fetchImpl });
    await sendWithdrawalReceiptEmail(htmlReceipt, { config, fetchImpl });
    expect(bodies[0]).toBe(bodies[1]);
    expect(JSON.parse(bodies[0]!)).toEqual(
      expect.objectContaining({
        text: receipt.receiptText,
        html: htmlReceipt.receiptHtml,
      }),
    );
  });

  it('preserves the legacy provider payload when no HTML was persisted', async () => {
    const bodies: string[] = [];
    const fetchImpl: typeof fetch = async (_url, init) => {
      bodies.push(String(init?.body));
      return new Response(JSON.stringify({ id: 'email_provider_123' }), {
        status: 200,
      });
    };
    await sendWithdrawalReceiptEmail(
      { ...receipt, receiptHtml: null },
      { config, fetchImpl },
    );
    expect(JSON.parse(bodies[0]!)).not.toHaveProperty('html');
  });

  it('never interprets malicious receipt content as HTML', async () => {
    const bodies: string[] = [];
    const fetchImpl: typeof fetch = async (_url, init) => {
      bodies.push(String(init?.body));
      return new Response(JSON.stringify({ id: 'email_provider_123' }), {
        status: 200,
      });
    };
    const malicious = '<img src=x onerror=alert(1)> & déclaration';

    await sendWithdrawalReceiptEmail(
      { ...receipt, receiptText: malicious },
      { config, fetchImpl },
    );

    expect(JSON.parse(bodies[0] ?? '')).toEqual(
      expect.objectContaining({ text: malicious }),
    );
    expect(JSON.parse(bodies[0] ?? '')).not.toHaveProperty('html');
  });

  it('returns failed without disclosing provider error details for rejected requests', async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(JSON.stringify({ message: 'secret-provider-detail' }), {
        status: 403,
      });

    await expect(
      sendWithdrawalReceiptEmail(receipt, { config, fetchImpl }),
    ).resolves.toEqual({ status: 'failed' });
  });

  it('does not mark malformed successful responses as sent', async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(JSON.stringify({ id: 1 }), { status: 200 });

    await expect(
      sendWithdrawalReceiptEmail(receipt, { config, fetchImpl }),
    ).resolves.toEqual({ status: 'failed' });
  });

  it('returns failed on a network timeout without exposing its exception', async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new DOMException('secret-network-detail', 'TimeoutError');
    };

    await expect(
      sendWithdrawalReceiptEmail(receipt, { config, fetchImpl }),
    ).resolves.toEqual({ status: 'failed' });
  });
});
