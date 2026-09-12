import { describe, expect, it } from '@jest/globals';

import { runWithdrawalRecovery } from './withdrawal-recovery';

describe('withdrawal recovery batch', () => {
  it('caps each scheduled batch at five money operations and twenty receipt emails', async () => {
    const moneyIds: string[] = [];
    const emailIds: string[] = [];
    const result = await runWithdrawalRecovery(
      {
        listWithdrawals: async (limit) => {
          expect(limit).toBe(5);
          return Array.from({ length: 7 }, (_, index) => ({
            id: `withdrawal_${index}`,
          }));
        },
        resume: async (id) => {
          moneyIds.push(id);
          return { status: 'COMPLETED' };
        },
        listEmails: async (limit) => {
          expect(limit).toBe(20);
          return Array.from({ length: 22 }, (_, index) => ({
            id: `receipt_${index}`,
            profileId: 'profile_1',
            userId: 'user_1',
          }));
        },
        deliver: async (identity, id) => {
          expect(identity).toEqual({
            profileId: 'profile_1',
            userId: 'user_1',
          });
          emailIds.push(id);
          return { status: 'sent', providerMessageId: `resend_${id}` };
        },
      },
      () => 0,
    );

    expect(moneyIds).toHaveLength(5);
    expect(emailIds).toHaveLength(20);
    expect(result).toEqual({
      withdrawalsAttempted: 5,
      withdrawalsManualReview: 0,
      withdrawalsStillPending: 0,
      withdrawalErrors: 0,
      emailsAttempted: 20,
      emailsSent: 20,
      emailsFailed: 0,
      emailsNotConfigured: 0,
      listingErrors: 0,
      timeBudgetExhausted: false,
    });
  });

  it('continues other persisted operations after individual failures', async () => {
    const attempted: string[] = [];
    const result = await runWithdrawalRecovery(
      {
        listWithdrawals: async () => [
          { id: 'will_throw' },
          { id: 'manual' },
          { id: 'pending' },
        ],
        resume: async (id) => {
          attempted.push(id);
          if (id === 'will_throw') throw new Error('private Stripe detail');
          return {
            status: id === 'manual' ? 'MANUAL_REVIEW' : 'PENDING_REFUND',
          };
        },
        listEmails: async () => [
          { id: 'email_throw', profileId: 'p', userId: 'u' },
          { id: 'email_no_config', profileId: 'p', userId: 'u' },
          { id: 'email_failed', profileId: 'p', userId: 'u' },
          { id: 'email_sent', profileId: 'p', userId: 'u' },
        ],
        deliver: async (_identity, id) => {
          attempted.push(id);
          if (id === 'email_throw') throw new Error('private Resend detail');
          if (id === 'email_no_config') return { status: 'not_configured' };
          if (id === 'email_failed') return { status: 'failed' };
          return { status: 'sent', providerMessageId: 'resend_1' };
        },
      },
      () => 0,
    );

    expect(attempted).toHaveLength(7);
    expect(attempted).toEqual(
      expect.arrayContaining([
        'will_throw',
        'email_throw',
        'manual',
        'email_no_config',
        'pending',
        'email_failed',
        'email_sent',
      ]),
    );
    expect(result).toMatchObject({
      withdrawalsAttempted: 3,
      withdrawalsManualReview: 1,
      withdrawalsStillPending: 1,
      withdrawalErrors: 1,
      emailsAttempted: 4,
      emailsSent: 1,
      emailsFailed: 2,
      emailsNotConfigured: 1,
      listingErrors: 0,
    });
  });

  it('keeps the email lane running when listing money operations fails', async () => {
    const result = await runWithdrawalRecovery(
      {
        listWithdrawals: async () => {
          throw new Error('private database detail');
        },
        resume: async () => ({ status: 'COMPLETED' }),
        listEmails: async () => [
          { id: 'email_1', profileId: 'p', userId: 'u' },
        ],
        deliver: async () => ({
          status: 'sent',
          providerMessageId: 'resend_1',
        }),
      },
      () => 0,
    );

    expect(result).toMatchObject({
      withdrawalsAttempted: 0,
      emailsSent: 1,
      listingErrors: 1,
    });
  });

  it('does not start another attempt once its time budget is exhausted', async () => {
    let now = 0;
    const moneyIds: string[] = [];
    const emailIds: string[] = [];
    const result = await runWithdrawalRecovery(
      {
        listWithdrawals: async () => [{ id: 'money_1' }, { id: 'money_2' }],
        resume: async (id) => {
          moneyIds.push(id);
          now = 45_000;
          return { status: 'COMPLETED' };
        },
        listEmails: async () => [
          { id: 'email_1', profileId: 'p', userId: 'u' },
          { id: 'email_2', profileId: 'p', userId: 'u' },
        ],
        deliver: async (_identity, id) => {
          emailIds.push(id);
          now = 45_000;
          return { status: 'failed' };
        },
      },
      () => now,
    );

    expect(moneyIds.length).toBeLessThanOrEqual(1);
    expect(emailIds.length).toBeLessThanOrEqual(1);
    expect(result.timeBudgetExhausted).toBe(true);
  });
});
