/**
 * @fileoverview Prisma-backed repository helpers for the admin accounts
 * surface.
 */

import { isBootstrapAdminEmail } from '@/lib/auth/allowlist';
import { prisma } from '@/lib/prisma';
import type { ProfileSummary, UserRole } from '@/lib/types/auth';

export const ACCOUNT_ACCESS_STATES = {
  allowlisted: 'allowlisted',
  bootstrap: 'bootstrap',
  removed: 'removed',
} as const;

type AccountAccessState =
  (typeof ACCOUNT_ACCESS_STATES)[keyof typeof ACCOUNT_ACCESS_STATES];

export type AdminAccountEntry = {
  accessState: AccountAccessState;
  id: string;
  email: string | null;
  name: string | null;
  profile: ProfileSummary;
  role: UserRole;
};

/**
 * Returns persisted login identities with their linked Profile owner and
 * current allowlist status.
 *
 * @returns Admin-facing account rows enriched with their current access state.
 */
export async function listAdminAccounts(): Promise<AdminAccountEntry[]> {
  const [users, allowlistedEmails] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: 'asc' }, { email: 'asc' }],
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        profile: {
          select: {
            id: true,
            displayName: true,
            taxCapitalLossCarryforwards: {
              orderBy: { taxYear: 'asc' },
              select: {
                amount: true,
                notes: true,
                taxYear: true,
              },
            },
            taxCapitalLossCarryforwardAmount: true,
            taxCapitalLossCarryforwardTaxYear: true,
            taxHouseholdStatus: true,
            taxMarginalIncomeRate: true,
          },
        },
      },
    }),
    prisma.allowedUser.findMany({
      select: {
        email: true,
      },
    }),
  ]);
  const allowlistedEmailSet = new Set(
    allowlistedEmails.map(({ email }) => email),
  );

  return users.map((user) => ({
    accessState: resolveAccessState(user.email, allowlistedEmailSet),
    email: user.email,
    id: user.id,
    name: user.name,
    profile: {
      ...user.profile,
      taxCapitalLossCarryforwards: user.profile.taxCapitalLossCarryforwards.map(
        (carryforward) => ({
          ...carryforward,
          amount: carryforward.amount.toString(),
        }),
      ),
      taxCapitalLossCarryforwardAmount:
        user.profile.taxCapitalLossCarryforwardAmount?.toString() ?? null,
    },
    role: user.role,
  }));
}

/**
 * Resolves the allowlist access state shown in the admin accounts table for
 * one persisted login identity.
 *
 * @param email Persisted login email for the current row.
 * @param allowlistedEmailSet Preloaded allowlisted email set used to avoid one
 * query per row.
 * @returns The admin-facing access state label for the row.
 */
function resolveAccessState(
  email: string | null,
  allowlistedEmailSet: Set<string>,
): AccountAccessState {
  if (email && allowlistedEmailSet.has(email)) {
    return ACCOUNT_ACCESS_STATES.allowlisted;
  }

  if (isBootstrapAdminEmail(email)) {
    return ACCOUNT_ACCESS_STATES.bootstrap;
  }

  return ACCOUNT_ACCESS_STATES.removed;
}
