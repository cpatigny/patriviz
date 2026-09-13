/**
 * @fileoverview Read-only withdrawal metadata for already-authenticated admins.
 * Callers must enforce admin authorization before invoking this repository.
 * No Stripe requests, evidence exports, or billing mutations are performed here.
 */

import 'server-only';

import { createHash } from 'node:crypto';

import { z } from 'zod';

import type { Prisma } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import type {
  AdminWithdrawalFilters,
  AdminWithdrawalPage,
} from '@/lib/types/admin-withdrawal';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MAX_CURSOR_LENGTH = 2048;
const identifierSchema = z.string().trim().min(1).max(256);
const filtersSchema = z.object({
  query: z
    .string()
    .trim()
    .max(160)
    .transform((value) => value.toLowerCase())
    .optional(),
  status: z
    .enum([
      'ACCEPTED',
      'PROCESSING',
      'PENDING_REFUND',
      'COMPLETED',
      'MANUAL_REVIEW',
    ])
    .optional(),
  attention: z.boolean().optional(),
  after: z.string().min(1).max(MAX_CURSOR_LENGTH).optional(),
  userId: identifierSchema.optional(),
  profileId: identifierSchema.optional(),
  limit: z
    .number()
    .int()
    .positive()
    .transform((value) => Math.min(value, MAX_PAGE_SIZE))
    .default(DEFAULT_PAGE_SIZE),
});
const cursorSchema = z.object({
  id: identifierSchema,
  submittedAt: z.iso.datetime(),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
});

const withdrawalSelect = {
  id: true,
  userId: true,
  profileId: true,
  name: true,
  email: true,
  subscriptionId: true,
  concludedAt: true,
  submittedAt: true,
  deadlineAt: true,
  canceledAt: true,
  paymentPlanAt: true,
  status: true,
  errorCode: true,
  emailStatus: true,
  emailSentAt: true,
  emailLastAttemptAt: true,
  refunds: {
    select: {
      id: true,
      amountCents: true,
      currency: true,
      status: true,
      stripeRefundId: true,
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.BillingWithdrawalSelect;

/**
 * Lists minimal administrative summaries using filter-bound keyset pagination.
 * The caller must already have verified admin access. Invalid inputs or a cursor
 * outside the current filter scope return an empty page, never a broader query.
 *
 * @param input Search, status, attention, identity filters and optional continuation.
 * @returns At most fifty summaries and a continuation when another row exists.
 */
export async function listAdminWithdrawals(
  input: AdminWithdrawalFilters,
): Promise<AdminWithdrawalPage> {
  const parsed = filtersSchema.safeParse(input);
  if (!parsed.success) return { items: [], nextCursor: null };
  const filters = parsed.data;
  const where = buildWithdrawalWhere(filters);
  const fingerprint = getFilterFingerprint(filters);
  const cursor = filters.after ? decodeCursor(filters.after) : null;
  if (filters.after && (!cursor || cursor.fingerprint !== fingerprint)) {
    return { items: [], nextCursor: null };
  }

  if (cursor) {
    // A cursor records a historical position. Processing state may change between
    // clicks, so recheck only immutable search criteria and identity ownership.
    const boundary = await prisma.billingWithdrawal.findFirst({
      where: {
        AND: [
          buildWithdrawalWhere({
            ...filters,
            status: undefined,
            attention: false,
          }),
          { id: cursor.id, submittedAt: new Date(cursor.submittedAt) },
        ],
      },
      select: { id: true },
    });
    if (!boundary) return { items: [], nextCursor: null };
  }

  const rows = await prisma.billingWithdrawal.findMany({
    where: cursor
      ? {
          AND: [
            where,
            {
              OR: [
                { submittedAt: { lt: new Date(cursor.submittedAt) } },
                {
                  submittedAt: new Date(cursor.submittedAt),
                  id: { lt: cursor.id },
                },
              ],
            },
          ],
        }
      : where,
    select: withdrawalSelect,
    orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
    take: filters.limit + 1,
  });
  const page = rows.slice(0, filters.limit);
  const last = page[page.length - 1];
  if (!last) return { items: [], nextCursor: null };

  // Evidence survives account deletion; match the historical identity pair rather
  // than name/email or a profile alone, and resolve every row in one batch.
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      OR: page.map(({ userId, profileId }) => ({ id: userId, profileId })),
    },
    select: { id: true, profileId: true },
  });
  const identities = new Set(
    users.map(({ id, profileId }) => JSON.stringify([id, profileId])),
  );
  return {
    items: page.map((row) => ({
      ...row,
      accountExists: identities.has(
        JSON.stringify([row.userId, row.profileId]),
      ),
    })),
    nextCursor:
      rows.length > filters.limit
        ? Buffer.from(
            JSON.stringify({
              id: last.id,
              submittedAt: last.submittedAt.toISOString(),
              fingerprint,
            }),
          ).toString('base64url')
        : null,
  };
}

/** Builds conjunctive filters, with independent OR groups for search and attention. */
function buildWithdrawalWhere(
  filters: z.infer<typeof filtersSchema>,
): Prisma.BillingWithdrawalWhereInput {
  const and: Prisma.BillingWithdrawalWhereInput[] = [];
  if (filters.query) {
    // Prisma contains uses LIKE; keep wildcard characters literal for admin search.
    const contains = filters.query.replace(/[\\%_]/g, '\\$&');
    and.push({
      OR: ['name', 'email', 'id', 'subscriptionId'].map((field) => ({
        [field]: { contains, mode: 'insensitive' },
      })),
    });
  }
  if (filters.attention) {
    and.push({
      OR: [
        { status: 'MANUAL_REVIEW' },
        { emailStatus: { in: ['failed', 'not_configured'] } },
        {
          refunds: {
            some: { status: { in: ['failed', 'canceled', 'requires_action'] } },
          },
        },
      ],
    });
  }
  return {
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.profileId ? { profileId: filters.profileId } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(and.length ? { AND: and } : {}),
  };
}

/** Prevents accidental reuse across filter sets; database boundary checks enforce scope. */
function getFilterFingerprint(filters: z.infer<typeof filtersSchema>) {
  return createHash('sha256')
    .update(
      JSON.stringify({
        query: filters.query || null,
        status: filters.status ?? null,
        attention: filters.attention === true,
        userId: filters.userId ?? null,
        profileId: filters.profileId ?? null,
      }),
    )
    .digest('hex');
}

/** Decodes bounded, untrusted continuation data without trusting JSON assertions. */
function decodeCursor(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    );
    const parsed = cursorSchema.safeParse(decoded);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
