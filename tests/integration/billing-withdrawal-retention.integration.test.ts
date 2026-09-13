/** @jest-environment node */

import '../../scripts/load-test-env.mjs';

import { randomUUID } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '@/lib/generated/prisma/client';

jest.mock('@/lib/prisma', () => ({
  prisma: new PrismaClient({
    adapter: new PrismaPg(process.env.DATABASE_URL!),
  }),
}));

import { purgeExpiredWithdrawalEvidence } from '@/lib/billing/withdrawal-retention-repository';
import { prisma } from '@/lib/prisma';

const now = new Date('2026-09-12T12:00:00.000Z');
const old = new Date('2020-01-01T00:00:00.000Z');
const recent = new Date('2024-01-01T00:00:00.000Z');
const boundary = new Date('2021-09-12T12:00:00.000Z');

let withdrawalIds: string[] = [];
let consentIds: string[] = [];

afterEach(async () => {
  await prisma.billingWithdrawalRefund.deleteMany({
    where: { withdrawalId: { in: withdrawalIds } },
  });
  await prisma.billingWithdrawal.deleteMany({
    where: { id: { in: withdrawalIds } },
  });
  await prisma.billingServiceConsent.deleteMany({
    where: { id: { in: consentIds } },
  });
  withdrawalIds = [];
  consentIds = [];
});

afterAll(async () => {
  await prisma.$disconnect();
});

it('deletes only old settled withdrawals, their refund rows, and old unreferenced consent', async () => {
  const linkedConsent = await createConsent(old);
  const orphanConsent = await createConsent(old, `sub_${randomUUID()}`);
  const settled = await createWithdrawal({
    submittedAt: old,
    consentId: linkedConsent,
    refundStatus: 'succeeded',
  });
  const manual = await createWithdrawal({
    submittedAt: old,
    status: 'MANUAL_REVIEW',
    refundStatus: 'failed',
  });
  const unsent = await createWithdrawal({
    submittedAt: old,
    emailStatus: 'failed',
  });
  const unsettledRefund = await createWithdrawal({
    submittedAt: old,
    refundStatus: 'pending',
  });
  const young = await createWithdrawal({ submittedAt: recent });

  await expect(
    purgeExpiredWithdrawalEvidence({ now, take: 20 }),
  ).resolves.toEqual({
    deletedWithdrawals: 1,
    deletedRefunds: 1,
    deletedConsents: 2,
  });

  expect(
    await prisma.billingWithdrawal.findUnique({ where: { id: settled } }),
  ).toBeNull();
  expect(
    await prisma.billingWithdrawal.findMany({
      where: { id: { in: [manual, unsent, unsettledRefund, young] } },
    }),
  ).toHaveLength(4);
  expect(
    await prisma.billingServiceConsent.findMany({
      where: { id: { in: [linkedConsent, orphanConsent] } },
    }),
  ).toHaveLength(0);
});

it('keeps evidence at the exact five-year boundary and consent linked to unresolved work', async () => {
  const linkedConsent = await createConsent(old);
  const recentConsent = await createConsent(recent);
  const boundaryConsent = await createConsent(boundary);
  const manual = await createWithdrawal({
    submittedAt: old,
    status: 'MANUAL_REVIEW',
    consentId: linkedConsent,
  });
  const atBoundary = await createWithdrawal({ submittedAt: boundary });

  await expect(
    purgeExpiredWithdrawalEvidence({ now, take: 20 }),
  ).resolves.toEqual({
    deletedWithdrawals: 0,
    deletedRefunds: 0,
    deletedConsents: 0,
  });

  expect(
    await prisma.billingWithdrawal.count({
      where: { id: { in: [manual, atBoundary] } },
    }),
  ).toBe(2);
  expect(
    await prisma.billingServiceConsent.count({
      where: { id: { in: [linkedConsent, recentConsent, boundaryConsent] } },
    }),
  ).toBe(3);
});

it('deletes at most the requested number of old settled withdrawals per run', async () => {
  const first = await createWithdrawal({ submittedAt: old });
  const second = await createWithdrawal({ submittedAt: old });

  const result = await purgeExpiredWithdrawalEvidence({ now, take: 1 });

  expect(result.deletedWithdrawals).toBe(1);
  expect(
    await prisma.billingWithdrawal.count({
      where: { id: { in: [first, second] } },
    }),
  ).toBe(1);
});

it('does not let old referenced consent starve an unreferenced consent', async () => {
  const referenced = await createConsent(new Date('2019-01-01T00:00:00.000Z'));
  const orphan = await createConsent(old);
  await createWithdrawal({
    submittedAt: old,
    status: 'MANUAL_REVIEW',
    consentId: referenced,
  });

  const result = await purgeExpiredWithdrawalEvidence({ now, take: 1 });

  expect(result.deletedConsents).toBe(1);
  expect(
    await prisma.billingServiceConsent.findUnique({
      where: { id: referenced },
    }),
  ).not.toBeNull();
  expect(
    await prisma.billingServiceConsent.findUnique({ where: { id: orphan } }),
  ).toBeNull();
});

async function createConsent(
  acceptedAt: Date,
  subscriptionId: string | null = null,
) {
  const consent = await prisma.billingServiceConsent.create({
    data: {
      profileId: `profile_${randomUUID()}`,
      userId: `user_${randomUUID()}`,
      customerId: `cus_${randomUUID()}`,
      acceptedAt,
      noticeVersion: 'test-version',
      noticeText: 'Consentement de test.',
      termsVersion: 'test-terms',
      termsHash: 'test-hash',
      subscriptionId,
    },
  });
  consentIds.push(consent.id);
  return consent.id;
}

async function createWithdrawal(input: {
  submittedAt: Date;
  status?: 'COMPLETED' | 'MANUAL_REVIEW';
  emailStatus?: string;
  consentId?: string;
  refundStatus?: string;
}) {
  const id = randomUUID();
  await prisma.billingWithdrawal.create({
    data: {
      id,
      profileId: `profile_${randomUUID()}`,
      userId: `user_${randomUUID()}`,
      customerId: `cus_${randomUUID()}`,
      subscriptionId: `sub_${randomUUID()}`,
      concludedAt: input.submittedAt,
      deadlineAt: input.submittedAt,
      submittedAt: input.submittedAt,
      name: 'Alice Exemple',
      email: 'retention@example.test',
      receiptText: 'Déclaration de test.',
      consentId: input.consentId ?? null,
      status: input.status ?? 'COMPLETED',
      emailStatus: input.emailStatus ?? 'sent',
      emailMessageId:
        (input.emailStatus ?? 'sent') === 'sent' ? `resend_${id}` : null,
      emailSentAt:
        (input.emailStatus ?? 'sent') === 'sent' ? input.submittedAt : null,
    },
  });
  withdrawalIds.push(id);

  if (input.refundStatus) {
    await prisma.billingWithdrawalRefund.create({
      data: {
        id: randomUUID(),
        withdrawalId: id,
        invoiceId: `in_${randomUUID()}`,
        paymentIntentId: `pi_${randomUUID()}`,
        chargeId: `ch_${randomUUID()}`,
        amountCents: 100,
        currency: 'eur',
        idempotencyKey: `retention/${id}`,
        status: input.refundStatus,
      },
    });
  }

  return id;
}
