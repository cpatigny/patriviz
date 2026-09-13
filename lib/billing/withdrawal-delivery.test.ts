import { describe, expect, it, jest } from '@jest/globals';
import type { WithdrawalReceiptEmail } from '@/lib/types/withdrawal';
import type { WithdrawalEmailResult } from './withdrawal-email';

import { deliverWithdrawalReceipt } from './withdrawal-delivery';

jest.mock('server-only', () => ({}));
jest.mock('./withdrawal-repository', () => ({
  claimWithdrawalReceiptEmail: jest.fn(),
  completeWithdrawalReceiptEmail: jest.fn(),
}));

const identity = { profileId: 'profile_1', userId: 'user_1' };
const persisted = {
  id: 'wd_1',
  email: 'member@example.test',
  receiptText: 'Déclaration figée le 12 septembre 2026.',
  emailClaimToken: 'claim_1',
};

describe('withdrawal receipt delivery', () => {
  it('forwards the HTML frozen at acceptance unchanged to the sender', async () => {
    const receiptHtml =
      '<html lang="fr"><body>Déclaration figée.</body></html>';
    const send = jest
      .fn<(receipt: WithdrawalReceiptEmail) => Promise<WithdrawalEmailResult>>()
      .mockResolvedValue({ status: 'sent', providerMessageId: 'resend_html' });
    await deliverWithdrawalReceipt(identity, persisted.id, {
      claim: async () => ({ ...persisted, receiptHtml }),
      send,
      complete: async () => true,
    });
    expect(send).toHaveBeenCalledWith({
      id: persisted.id,
      email: persisted.email,
      receiptText: persisted.receiptText,
      receiptHtml,
    });
  });

  it('sends only claimed persisted text and marks sent after provider acceptance', async () => {
    const state = { status: 'pending', accepted: false };
    const deps = {
      claim: async (actor: typeof identity, id: string) => {
        expect(actor).toEqual(identity);
        expect(id).toBe(persisted.id);
        return persisted;
      },
      send: async (
        receipt: Pick<typeof persisted, 'id' | 'email' | 'receiptText'>,
      ) => {
        expect(receipt).toEqual({
          id: 'wd_1',
          email: 'member@example.test',
          receiptText: 'Déclaration figée le 12 septembre 2026.',
        });
        expect(state.status).toBe('pending');
        state.accepted = true;
        return { status: 'sent' as const, providerMessageId: 'resend_1' };
      },
      complete: async (
        id: string,
        token: string,
        result: { status: string; providerMessageId?: string },
      ) => {
        expect(id).toBe('wd_1');
        expect(token).toBe('claim_1');
        expect(state.accepted).toBe(true);
        expect(result).toEqual({
          status: 'sent',
          providerMessageId: 'resend_1',
        });
        state.status = 'sent';
        return true;
      },
    };

    await expect(
      deliverWithdrawalReceipt(identity, persisted.id, deps),
    ).resolves.toEqual({ status: 'sent', providerMessageId: 'resend_1' });
    expect(state.status).toBe('sent');
  });

  it('does not send when an owned receipt cannot be claimed', async () => {
    const send = jest.fn(async () => ({ status: 'failed' as const }));
    const complete = jest.fn(async () => true);

    await expect(
      deliverWithdrawalReceipt(identity, persisted.id, {
        claim: async () => null,
        send,
        complete,
      }),
    ).resolves.toBeNull();
    expect(send).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
  });

  it('persists a failed send without exposing the transport exception', async () => {
    let recorded: unknown;

    await expect(
      deliverWithdrawalReceipt(identity, persisted.id, {
        claim: async () => persisted,
        send: async () => {
          throw new Error('secret-api-detail');
        },
        complete: async (_id, _token, result) => {
          recorded = result;
          return true;
        },
      }),
    ).resolves.toEqual({ status: 'failed' });
    expect(recorded).toEqual({ status: 'failed' });
  });

  it('does not report sent when the claim was superseded before completion', async () => {
    await expect(
      deliverWithdrawalReceipt(identity, persisted.id, {
        claim: async () => persisted,
        send: async () => ({
          status: 'sent',
          providerMessageId: 'resend_1',
        }),
        complete: async () => false,
      }),
    ).resolves.toBeNull();
  });
});
