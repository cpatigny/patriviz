/**
 * @fileoverview Prisma-backed repository helpers for the admin accounts
 * surface.
 */

import { prisma } from '@/lib/prisma';
import type { ProfileSummary, UserRole } from '@/lib/types/auth';

type AdminAccountRecord = {
  id: string;
  email: string | null;
  name: string | null;
  profile: Omit<
    ProfileSummary,
    'taxCapitalLossCarryforwardAmount' | 'taxCapitalLossCarryforwards'
  > & {
    taxCapitalLossCarryforwardAmount: { toString(): string } | null;
    taxCapitalLossCarryforwards: Array<{
      amount: { toString(): string };
      notes: string | null;
      taxYear: number;
    }>;
  };
  role: UserRole;
};

export type AdminAccountEntry = {
  id: string;
  email: string | null;
  name: string | null;
  profile: ProfileSummary;
  role: UserRole;
};

export type AdminAccountPage = {
  currentPage: number;
  items: AdminAccountEntry[];
  pageCount: number;
  totalCount: number;
};

export type AdminAccountPageInput = {
  currentPage: number;
  pageSize: number;
};

/**
 * Returns one page of persisted login identities with their linked Profile
 * owner.
 *
 * @param input Requested page and page size.
 * @returns Admin-facing account rows and pagination metadata.
 */
export async function listAdminAccountPage(
  input: AdminAccountPageInput,
): Promise<AdminAccountPage> {
  const pageSize = Math.max(input.pageSize, 1);
  const totalCount = await prisma.user.count();
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(Math.max(input.currentPage, 1), pageCount);
  const users = await prisma.user.findMany({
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
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
  });

  return {
    currentPage,
    items: users.map(mapAdminAccountEntry),
    pageCount,
    totalCount,
  };
}

/**
 * Returns persisted login identities with their linked Profile owner and
 * account metadata.
 *
 * @returns Admin-facing account rows enriched with their current access state.
 */
export async function listAdminAccounts(): Promise<AdminAccountEntry[]> {
  const users = await prisma.user.findMany({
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
  });

  return users.map(mapAdminAccountEntry);
}

function mapAdminAccountEntry(user: AdminAccountRecord): AdminAccountEntry {
  return {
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
  };
}
