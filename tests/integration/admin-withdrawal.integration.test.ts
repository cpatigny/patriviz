/** @jest-environment node */

import '../../scripts/load-test-env.mjs';

import { randomUUID } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient, type Prisma } from '@/lib/generated/prisma/client';

jest.mock('@/lib/prisma', () => ({
  prisma: new PrismaClient({
    adapter: new PrismaPg(process.env.DATABASE_URL!),
  }),
}));

import { listAdminWithdrawals } from '@/lib/billing/admin-withdrawal-repository';
import { prisma } from '@/lib/prisma';

const suiteId = `admin-withdrawal-${randomUUID()}`;
const submittedAt = new Date('2026-09-13T10:00:00.000Z');
const withdrawalIds: string[] = [];
const profileIds: string[] = [];
let localDatabaseVerified = false;

beforeAll(() => {
  const database = new URL(process.env.DATABASE_URL!);
  if (
    process.env.NODE_ENV !== 'test' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
    database.pathname !== '/patriviz_test'
  ) {
    throw new Error(
      'Admin withdrawal integration tests require the local patriviz_test database.',
    );
  }
  localDatabaseVerified = true;
});

afterEach(async () => {
  if (!localDatabaseVerified) return;
  await prisma.billingWithdrawalRefund.deleteMany({
    where: { withdrawalId: { in: withdrawalIds } },
  });
  await prisma.billingWithdrawal.deleteMany({
    where: { id: { in: withdrawalIds } },
  });
  await prisma.user.deleteMany({ where: { profileId: { in: profileIds } } });
  await prisma.profile.deleteMany({ where: { id: { in: profileIds } } });
  withdrawalIds.length = 0;
  profileIds.length = 0;
});

afterAll(async () => {
  await prisma.$disconnect();
});

it('paginates equal timestamps by descending id without repeats and returns only safe metadata', async () => {
  const identity = await createAccount();
  const first = await createWithdrawal({ ...identity, id: `${suiteId}-a` });
  const second = await createWithdrawal({ ...identity, id: `${suiteId}-b` });
  const third = await createWithdrawal({ ...identity, id: `${suiteId}-c` });
  const firstPage = await listAdminWithdrawals({ ...identity, limit: 2 });
  expect(firstPage.items.map(({ id }) => id)).toEqual([third.id, second.id]);
  expect(firstPage.nextCursor).toEqual(expect.any(String));
  const secondPage = await listAdminWithdrawals({
    ...identity,
    limit: 2,
    after: firstPage.nextCursor!,
  });
  expect(secondPage.items.map(({ id }) => id)).toEqual([first.id]);
  expect(secondPage.nextCursor).toBeNull();
  expect(firstPage.items.every(({ accountExists }) => accountExists)).toBe(
    true,
  );
  expect(Object.keys(firstPage.items[0]!).sort()).toEqual(
    [
      'accountExists',
      'canceledAt',
      'concludedAt',
      'deadlineAt',
      'email',
      'emailLastAttemptAt',
      'emailSentAt',
      'emailStatus',
      'errorCode',
      'id',
      'name',
      'paymentPlanAt',
      'profileId',
      'refunds',
      'status',
      'submittedAt',
      'subscriptionId',
      'userId',
    ].sort(),
  );
  expect(JSON.stringify(firstPage)).not.toContain('private-evidence');
  expect(JSON.stringify(firstPage)).not.toContain('private-claim');
});

it('intersects both identity scopes and rejects foreign cursor boundaries even with matching filter fingerprints', async () => {
  const identity = await createAccount();
  const other = await createAccount();
  const matching = await createWithdrawal({ ...identity, id: `${suiteId}-z` });
  const olderMatching = await createWithdrawal({
    ...identity,
    id: `${suiteId}-y`,
  });
  const foreignProfile = await createWithdrawal({
    userId: identity.userId,
    profileId: other.profileId,
  });
  const foreignUser = await createWithdrawal({
    userId: other.userId,
    profileId: identity.profileId,
  });
  const filtered = await listAdminWithdrawals(identity);
  expect(filtered.items.map(({ id }) => id)).toEqual([
    matching.id,
    olderMatching.id,
  ]);

  const firstPage = await listAdminWithdrawals({ ...identity, limit: 1 });
  const originalCursor = firstPage.nextCursor!;
  for (const changed of [
    { userId: other.userId },
    { profileId: other.profileId },
    { query: 'missing' },
    { status: 'MANUAL_REVIEW' as const },
    { attention: true },
  ]) {
    expect(
      await listAdminWithdrawals({
        ...identity,
        ...changed,
        after: originalCursor,
      }),
    ).toEqual({ items: [], nextCursor: null });
  }
  // Preserve the valid filter fingerprint but point the boundary at another profile.
  const decoded = JSON.parse(
    Buffer.from(originalCursor, 'base64url').toString('utf8'),
  );
  for (const foreign of [foreignProfile, foreignUser]) {
    const forged = Buffer.from(
      JSON.stringify({ ...decoded, id: foreign.id }),
    ).toString('base64url');
    expect(await listAdminWithdrawals({ ...identity, after: forged })).toEqual({
      items: [],
      nextCursor: null,
    });
  }
  expect(await listAdminWithdrawals({ ...identity, after: 'invalid' })).toEqual(
    { items: [], nextCursor: null },
  );
});

it('shows manual review, email delivery failures and refunds requiring attention without flagging ordinary pending work', async () => {
  const identity = await createAccount();
  const manual = await createWithdrawal({
    ...identity,
    status: 'MANUAL_REVIEW',
  });
  const failedEmail = await createWithdrawal({
    ...identity,
    emailStatus: 'failed',
  });
  const unconfiguredEmail = await createWithdrawal({
    ...identity,
    emailStatus: 'not_configured',
  });
  const failedRefund = await createWithdrawal(identity);
  const canceledRefund = await createWithdrawal(identity);
  const actionRequiredRefund = await createWithdrawal({
    ...identity,
    status: 'PENDING_REFUND',
    emailStatus: 'sent',
  });
  const pendingRefund = await createWithdrawal({
    ...identity,
    status: 'PENDING_REFUND',
    emailStatus: 'pending',
  });
  await createWithdrawal({
    ...identity,
    status: 'PROCESSING',
    emailStatus: 'pending',
  });
  await createRefund(failedRefund.id, 'failed');
  await createRefund(canceledRefund.id, 'canceled');
  await createRefund(actionRequiredRefund.id, 'requires_action');
  await createRefund(pendingRefund.id, 'pending');
  await createRefund(pendingRefund.id, 'planned');
  const result = await listAdminWithdrawals({ ...identity, attention: true });
  expect(new Set(result.items.map(({ id }) => id))).toEqual(
    new Set([
      manual.id,
      failedEmail.id,
      unconfiguredEmail.id,
      failedRefund.id,
      canceledRefund.id,
      actionRequiredRefund.id,
    ]),
  );
  const combined = await listAdminWithdrawals({
    ...identity,
    attention: true,
    status: 'COMPLETED',
  });
  expect(combined.items).toHaveLength(4);
  const refund = combined.items.find(({ id }) => id === failedRefund.id)
    ?.refunds[0];
  expect(refund).toEqual({
    id: expect.any(String),
    amountCents: 1234,
    currency: 'eur',
    status: 'failed',
    stripeRefundId: expect.any(String),
  });
});

it.each(['status', 'email', 'refund'] as const)(
  'keeps the cursor position after the boundary leaves the %s filter',
  async (reason) => {
    const identity = await createAccount();
    const boundary = await createWithdrawal({
      ...identity,
      id: `${suiteId}-z`,
      status: reason === 'status' ? 'MANUAL_REVIEW' : 'COMPLETED',
      emailStatus: reason === 'email' ? 'failed' : 'sent',
    });
    const older = await createWithdrawal({
      ...identity,
      id: `${suiteId}-a`,
      status: reason === 'status' ? 'MANUAL_REVIEW' : 'COMPLETED',
      emailStatus: reason === 'email' ? 'failed' : 'sent',
    });
    if (reason === 'refund') {
      await createRefund(boundary.id, 'requires_action');
      await createRefund(older.id, 'requires_action');
    }
    const filters = {
      ...identity,
      limit: 1,
      attention: true,
      ...(reason === 'status' ? { status: 'MANUAL_REVIEW' as const } : {}),
    };
    const first = await listAdminWithdrawals(filters);
    expect(first.items.map(({ id }) => id)).toEqual([boundary.id]);
    expect(first.nextCursor).not.toBeNull();

    await prisma.billingWithdrawal.update({
      where: { id: boundary.id },
      data: { status: 'COMPLETED', emailStatus: 'sent' },
    });
    await prisma.billingWithdrawalRefund.updateMany({
      where: { withdrawalId: boundary.id },
      data: { status: 'succeeded' },
    });

    const next = await listAdminWithdrawals({
      ...filters,
      after: first.nextCursor!,
    });
    expect(next.items.map(({ id }) => id)).toEqual([older.id]);
    expect(next.nextCursor).toBeNull();
  },
);

it('searches names, emails, declaration ids and subscription references case-insensitively', async () => {
  const identity = await createAccount();
  const match = await createWithdrawal({
    ...identity,
    name: 'Alice Exemple',
    email: `${suiteId}@example.test`,
  });
  await createWithdrawal({
    ...identity,
    name: 'Autre Personne',
    email: 'different@example.test',
  });
  for (const query of [
    'ALICE EXEMPLE',
    `${suiteId}@EXAMPLE.TEST`,
    match.id.toUpperCase(),
    match.subscriptionId.toUpperCase(),
  ]) {
    const result = await listAdminWithdrawals({ ...identity, query });
    expect(result.items.map(({ id }) => id)).toEqual([match.id]);
  }
  const literal = await createWithdrawal({
    ...identity,
    name: 'Percent % underscore _',
  });
  expect(
    (await listAdminWithdrawals({ ...identity, query: '%' })).items.map(
      ({ id }) => id,
    ),
  ).toEqual([literal.id]);
  expect(
    (await listAdminWithdrawals({ ...identity, query: '_' })).items.map(
      ({ id }) => id,
    ),
  ).toEqual([literal.id]);
});

it('retains global visibility after account deletion and distinguishes historical profile identities', async () => {
  const live = await createAccount();
  const removed = await createAccount();
  const softDeleted = await createAccount(new Date());
  const liveReceipt = await createWithdrawal(live);
  const deletedReceipt = await createWithdrawal({
    ...removed,
    submittedAt: new Date('2020-01-01T00:00:00Z'),
    status: 'MANUAL_REVIEW',
  });
  const softDeletedReceipt = await createWithdrawal(softDeleted);
  const oldProfileReceipt = await createWithdrawal({
    userId: live.userId,
    profileId: removed.profileId,
  });
  await prisma.user.delete({ where: { id: removed.userId } });
  const result = await listAdminWithdrawals({ query: suiteId });
  expect(
    new Map(result.items.map(({ id, accountExists }) => [id, accountExists])),
  ).toEqual(
    new Map([
      [liveReceipt.id, true],
      [deletedReceipt.id, false],
      [softDeletedReceipt.id, false],
      [oldProfileReceipt.id, false],
    ]),
  );
  expect((await listAdminWithdrawals(live)).items.map(({ id }) => id)).toEqual([
    liveReceipt.id,
  ]);
});

async function createAccount(deletedAt: Date | null = null) {
  const profileId = `${suiteId}-profile-${randomUUID()}`;
  profileIds.push(profileId);
  await prisma.profile.create({ data: { id: profileId } });
  const user = await prisma.user.create({
    data: { id: `${suiteId}-user-${randomUUID()}`, profileId, deletedAt },
  });
  return { userId: user.id, profileId };
}

async function createWithdrawal(
  input: Partial<Prisma.BillingWithdrawalCreateInput> = {},
) {
  const id = input.id ?? `${suiteId}-${randomUUID()}`;
  withdrawalIds.push(id);
  return prisma.billingWithdrawal.create({
    data: {
      id,
      userId: `${suiteId}-missing-user`,
      profileId: `${suiteId}-missing-profile`,
      customerId: `cus-${randomUUID()}`,
      subscriptionId: `sub-${randomUUID()}`,
      concludedAt: submittedAt,
      submittedAt,
      deadlineAt: submittedAt,
      name: suiteId,
      email: `${suiteId}@example.test`,
      receiptText: 'private-evidence-text',
      receiptHtml: '<p>private-evidence-html</p>',
      claimToken: 'private-claim-token',
      emailClaimToken: 'private-claim-email',
      status: 'COMPLETED',
      emailStatus: 'sent',
      ...input,
    },
  });
}

async function createRefund(withdrawalId: string, status: string) {
  return prisma.billingWithdrawalRefund.create({
    data: {
      id: randomUUID(),
      withdrawalId,
      invoiceId: `in-${randomUUID()}`,
      paymentIntentId: `pi-${randomUUID()}`,
      chargeId: `ch-${randomUUID()}`,
      idempotencyKey: `${suiteId}-${randomUUID()}`,
      stripeRefundId: `re-${randomUUID()}`,
      amountCents: 1234,
      currency: 'eur',
      status,
    },
  });
}
