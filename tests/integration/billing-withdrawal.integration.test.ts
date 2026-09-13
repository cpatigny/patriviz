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
import { prisma } from '@/lib/prisma';
import {
  acceptWithdrawal,
  claimWithdrawal,
  createServiceConsent,
  findMatchingServiceConsent,
  findOwnedWithdrawal,
  findOwnedWithdrawalHistory,
  updateWithdrawalRefund,
  finalizeWithdrawalOperation,
} from '@/lib/billing/withdrawal-repository';
import { upsertBillingSubscription } from '@/lib/billing/billing-repository';
import { applyWithdrawalRefundEvent } from '@/lib/billing/withdrawal-refund-event-repository';
import { createAdminBillingOperation } from '@/lib/billing/admin-billing-operation-repository';

const profileId = `withdrawal-profile-${randomUUID()}`;
const userId = `withdrawal-user-${randomUUID()}`;
const customerId = `cus_${randomUUID()}`;
const subscriptionId = `sub_${randomUUID()}`;
const identity = { profileId, userId };
const adminRefundInput = {
  action: 'BAN',
  refundPolicy: 'PRORATED_REFUND',
  targetProfileId: profileId,
  targetUserId: userId,
} as const;
const input = {
  ...identity,
  customerId,
  subscriptionId,
  concludedAt: new Date(Date.now() - 86400000),
  name: 'Alice Exemple',
  email: 'withdrawal-test@example.com',
  consentId: null,
};

beforeAll(async () => {
  await prisma.profile.create({ data: { id: profileId } });
  await prisma.user.create({
    data: { id: userId, profileId, email: input.email },
  });
  await prisma.billingSubscription.create({
    data: {
      profileId,
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscriptionId,
      plan: 'PRO',
      subscriptionStatus: 'ACTIVE',
    },
  });
});
afterEach(async () => {
  await prisma.billingWithdrawalRefund.deleteMany({
    where: { withdrawal: { profileId } },
  });
  await prisma.billingWithdrawal.deleteMany({ where: { profileId } });
  await prisma.billingServiceConsent.deleteMany({ where: { profileId } });
  await prisma.adminBillingOperation.deleteMany({
    where: { targetProfileId: profileId },
  });
});
afterAll(async () => {
  await prisma.user.deleteMany({ where: { profileId } });
  await prisma.profile.deleteMany({ where: { id: profileId } });
  await prisma.$disconnect();
});

it('accepts exactly one immutable declaration under twelve concurrent submissions', async () => {
  const declarations = await Promise.all(
    Array.from({ length: 12 }, () => acceptWithdrawal(input)),
  );
  expect(new Set(declarations.map((row) => row.id)).size).toBe(1);
  expect(new Set(declarations.map((row) => row.receiptHtml)).size).toBe(1);
  expect(declarations[0]?.receiptHtml).toContain(
    'Votre rétractation est enregistrée',
  );
  expect(declarations[0]?.receiptHtml).toContain(input.name);
  expect(await prisma.billingWithdrawal.count({ where: { profileId } })).toBe(
    1,
  );
  expect(
    (
      await prisma.billingSubscription.findUniqueOrThrow({
        where: { profileId },
      })
    ).plan,
  ).toBe('FREE');
});
it('preserves both receipt formats when the same declaration is submitted again', async () => {
  const original = await acceptWithdrawal(input);
  const repeated = await acceptWithdrawal({ ...input, name: 'Changed later' });
  expect(repeated.receiptHtml).toBe(original.receiptHtml);
  expect(repeated.receiptText).toBe(original.receiptText);
  expect(repeated.receiptHtml).not.toContain('Changed later');
});
it('allows one durable operation claim and rejects cross-profile receipts', async () => {
  const record = await acceptWithdrawal(input);
  const claims = await Promise.all(
    Array.from({ length: 12 }, () => claimWithdrawal(record.id)),
  );
  expect(claims.filter(Boolean)).toHaveLength(1);
  expect(
    await findOwnedWithdrawal({ ...identity, profileId: 'victim' }, record.id),
  ).toBeNull();
});

it('paginates all owned receipts without admitting another identity or cursor', async () => {
  const original = await acceptWithdrawal(input);
  const { refunds: _refunds, ...data } = original;
  expect(_refunds).toHaveLength(0);
  await prisma.billingWithdrawal.createMany({
    data: Array.from({ length: 22 }, (_, index) => ({
      ...data,
      id: `history-${profileId}-${index}`,
      subscriptionId: `history-sub-${profileId}-${index}`,
      submittedAt: new Date(
        original.submittedAt.getTime() - (index + 1) * 1000,
      ),
    })),
  });
  const first = await findOwnedWithdrawalHistory(identity);
  expect(first.items).toHaveLength(20);
  expect(first.items[0]?.id).toBe(original.id);
  const second = await findOwnedWithdrawalHistory(identity, first.nextCursor!);
  expect(second.items).toHaveLength(3);
  expect(second.nextCursor).toBeNull();
  expect(
    new Set([...first.items, ...second.items].map((item) => item.id)).size,
  ).toBe(23);
  for (const stranger of [
    { ...identity, userId: 'other-user' },
    { ...identity, profileId: 'other-profile' },
  ]) {
    expect((await findOwnedWithdrawalHistory(stranger)).items).toEqual([]);
    expect(
      (await findOwnedWithdrawalHistory(stranger, original.id)).items,
    ).toEqual([]);
  }
  expect(
    (await findOwnedWithdrawalHistory(identity, 'unknown-cursor')).items,
  ).toEqual([]);
});
it('serializes withdrawal acceptance against competing active subscription refreshes', async () => {
  await Promise.all([
    acceptWithdrawal(input),
    ...Array.from({ length: 8 }, () =>
      upsertBillingSubscription({
        profileId,
        plan: 'PRO',
        subscriptionStatus: 'ACTIVE',
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
      }),
    ),
  ]);
  const billing = await prisma.billingSubscription.findUniqueOrThrow({
    where: { profileId },
  });
  expect(billing.plan).toBe('FREE');
  expect(billing.subscriptionStatus).toBe('CANCELED');
});
it('rejects server-expired or wrong-email acceptance without writing a declaration', async () => {
  await expect(
    acceptWithdrawal({
      ...input,
      concludedAt: new Date(Date.now() - 86400000 * 30),
    }),
  ).rejects.toThrow();
  await expect(
    acceptWithdrawal({ ...input, email: 'attacker@example.com' }),
  ).rejects.toThrow();
  expect(await prisma.billingWithdrawal.count({ where: { profileId } })).toBe(
    0,
  );
});
it('binds service consent once and rejects reuse for another contract', async () => {
  const consent = await createServiceConsent({
    ...identity,
    customerId,
    noticeVersion: 'v1',
    noticeText: 'Exact consent',
    termsVersion: 'v1',
    termsHash: 'hash',
  });
  await acceptWithdrawal({
    ...input,
    consentId: consent.id,
    concludedAt: consent.acceptedAt,
  });
  await expect(
    findMatchingServiceConsent({
      ...identity,
      id: consent.id,
      customerId,
      subscriptionId: 'sub_other',
      concludedAt: new Date(Date.now() + 1000),
    }),
  ).rejects.toThrow();
});
it('preserves earliest attempt and terminal refund status after stale API writes', async () => {
  const record = await acceptWithdrawal(input);
  const old = new Date(Date.now() - 86400000 * 2);
  const refund = await prisma.billingWithdrawalRefund.create({
    data: {
      id: randomUUID(),
      withdrawalId: record.id,
      invoiceId: 'invoice',
      paymentIntentId: 'payment',
      chargeId: 'charge',
      amountCents: 1000,
      currency: 'eur',
      idempotencyKey: randomUUID(),
      status: 'succeeded',
      attemptedAt: old,
    },
  });
  await updateWithdrawalRefund(refund.id, { attemptedAt: new Date() });
  await updateWithdrawalRefund(refund.id, { status: 'pending' });
  const stored = await prisma.billingWithdrawalRefund.findUniqueOrThrow({
    where: { id: refund.id },
  });
  expect(stored.status).toBe('succeeded');
  expect(stored.attemptedAt).toEqual(old);
});
it('serializes failed webhooks with worker finalization so completion cannot hide failure', async () => {
  const accepted = await acceptWithdrawal(input);
  const record = await claimWithdrawal(accepted.id);
  if (!record) throw new Error('Expected claim');
  await prisma.billingWithdrawal.update({
    where: { id: record.id },
    data: { canceledAt: new Date(), paymentPlanAt: new Date() },
  });
  const refund = await prisma.billingWithdrawalRefund.create({
    data: {
      id: randomUUID(),
      withdrawalId: record.id,
      invoiceId: 'invoice',
      paymentIntentId: 'payment',
      chargeId: 'charge',
      amountCents: 1000,
      currency: 'eur',
      idempotencyKey: randomUUID(),
      status: 'succeeded',
      stripeRefundId: `re_${randomUUID()}`,
    },
  });
  await Promise.all([
    finalizeWithdrawalOperation(record),
    prisma.$transaction((tx) =>
      applyWithdrawalRefundEvent(
        tx,
        {
          id: refund.stripeRefundId!,
          localId: refund.id,
          withdrawalId: record.id,
          chargeId: 'charge',
          paymentIntentId: 'payment',
          amount: 1000,
          currency: 'eur',
          status: 'failed',
        },
        new Date(),
      ),
    ),
  ]);
  expect(
    (
      await prisma.billingWithdrawal.findUniqueOrThrow({
        where: { id: record.id },
      })
    ).status,
  ).toBe('MANUAL_REVIEW');
});

it('reserves automatic refunds for an accepted withdrawal when the admin operation starts afterward', async () => {
  const withdrawal = await acceptWithdrawal(input);
  const admin = await createAdminBillingOperation(adminRefundInput);
  await expectRefundOwnership(withdrawal.id, admin.id, 'withdrawal');
});

it('preserves the declaration for manual review when the admin refund operation starts first', async () => {
  const admin = await createAdminBillingOperation(adminRefundInput);
  const withdrawal = await acceptWithdrawal(input);
  await expectRefundOwnership(withdrawal.id, admin.id, 'admin');
});

it('elects exactly one automatic refund workflow when admin and consumer operations race', async () => {
  const [withdrawal, admin] = await Promise.all([
    acceptWithdrawal(input),
    createAdminBillingOperation(adminRefundInput),
  ]);
  await expectRefundOwnership(withdrawal.id, admin.id);
});

/** Checks the committed money authority, independently of the returned snapshots. */
async function expectRefundOwnership(
  withdrawalId: string,
  adminId: string,
  expectedOwner?: 'withdrawal' | 'admin',
) {
  const [withdrawal, admin] = await Promise.all([
    prisma.billingWithdrawal.findUniqueOrThrow({ where: { id: withdrawalId } }),
    prisma.adminBillingOperation.findUniqueOrThrow({ where: { id: adminId } }),
  ]);
  const withdrawalMayRefund = withdrawal.status === 'ACCEPTED';
  const adminMayRefund = admin.refundPolicy === 'PRORATED_REFUND';
  expect(Number(withdrawalMayRefund) + Number(adminMayRefund)).toBe(1);
  expect(withdrawal.submittedAt).toBeInstanceOf(Date);
  expect(admin.status).toBe('PENDING');
  if (expectedOwner)
    expect(withdrawalMayRefund).toBe(expectedOwner === 'withdrawal');
  if (adminMayRefund) {
    expect(withdrawal.status).toBe('MANUAL_REVIEW');
    expect(withdrawal.errorCode).toBe('ADMIN_REFUND_IN_PROGRESS');
  } else {
    expect(admin.refundPolicy).toBe('NO_REFUND');
    expect(withdrawal.errorCode).toBeNull();
  }
}
