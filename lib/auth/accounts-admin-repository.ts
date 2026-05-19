/**
 * @fileoverview Prisma-backed repository helpers for the admin accounts
 * surface.
 */

import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/lib/generated/prisma/client';
import type { ProfileSummary, UserRole, UserStatus } from '@/lib/types/auth';
import {
  ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT,
  USER_ROLES,
  USER_STATUSES,
} from '@/lib/constants/auth';
import { normalizeEmail } from './email';

export const UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS = {
  confirmationMismatch: 'CONFIRMATION_MISMATCH',
  forbidden: 'FORBIDDEN',
  lastAdmin: 'LAST_ADMIN',
  notFound: 'NOT_FOUND',
  ownerDemotion: 'OWNER_DEMOTION',
  selfDemotion: 'SELF_DEMOTION',
} as const;

export const UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS = {
  confirmationMismatch: 'CONFIRMATION_MISMATCH',
  notFound: 'NOT_FOUND',
  protectedUser: 'PROTECTED_USER',
  selfBan: 'SELF_BAN',
} as const;

export const FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS = {
  confirmationMismatch: 'CONFIRMATION_MISMATCH',
  forbidden: 'FORBIDDEN',
  notFound: 'NOT_FOUND',
  selfSignOut: 'SELF_SIGN_OUT',
} as const;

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
  status: UserStatus;
};

export type AdminAccountEntry = {
  id: string;
  email: string | null;
  name: string | null;
  profile: ProfileSummary;
  role: UserRole;
  status: UserStatus;
};

export type AdminAccountPage = {
  adminCount: number;
  currentPage: number;
  items: AdminAccountEntry[];
  pageCount: number;
  totalCount: number;
};

export type AdminAccountPageInput = {
  currentPage: number;
  pageSize: number;
  query?: string | null;
  role?: UserRole | null;
};

export type UpdateAdminAccountRoleInput = {
  confirmation: string;
  currentUserRole: UserRole;
  currentUserId: string;
  ownerEmail?: string | null;
  role: UserRole;
  userId: string;
};

export type UpdateAdminAccountStatusInput = {
  confirmation: string;
  currentUserId: string;
  status: UserStatus;
  userId: string;
};

export type ForceSignOutAdminAccountInput = {
  confirmation: string;
  currentUserId: string;
  currentUserRole: UserRole;
  userId: string;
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
  const where = buildAdminAccountWhere(input);
  const [totalCount, adminCount] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.count({
      where: {
        deletedAt: null,
        role: { in: [USER_ROLES.admin, USER_ROLES.owner] },
      },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(Math.max(input.currentPage, 1), pageCount);
  const users = await prisma.user.findMany({
    orderBy: [{ role: 'asc' }, { email: 'asc' }],
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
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
    where,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
  });

  return {
    adminCount,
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
      status: true,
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
    where: {
      deletedAt: null,
    },
  });

  return users.map(mapAdminAccountEntry);
}

/**
 * Updates a persisted user's role from the admin user-management surface while
 * preserving admin-access invariants.
 *
 * @param input Current admin id, target user id, and target role.
 * @returns Success or a stable rejection code for user-facing actions.
 */
export async function updateAdminAccountRole(
  input: UpdateAdminAccountRoleInput,
): Promise<
  | { ok: true }
  | {
      code:
        | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.confirmationMismatch
        | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.forbidden
        | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.lastAdmin
        | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.notFound
        | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.ownerDemotion
        | typeof UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.selfDemotion;
      ok: false;
    }
> {
  return prisma.$transaction(async (transaction) => {
    if (input.currentUserRole !== USER_ROLES.owner) {
      return {
        code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.forbidden,
        ok: false,
      };
    }

    const targetUser = await transaction.user.findFirst({
      where: {
        deletedAt: null,
        id: input.userId,
      },
      select: {
        email: true,
        id: true,
        role: true,
      },
    });

    if (!targetUser) {
      return {
        code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.notFound,
        ok: false,
      };
    }

    if (input.confirmation !== ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT) {
      return {
        code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.confirmationMismatch,
        ok: false,
      };
    }

    const policyRejection = getAdminRolePolicyRejection({
      currentUserId: input.currentUserId,
      ownerEmail: input.ownerEmail,
      targetUser,
      targetRole: input.role,
    });

    if (policyRejection) {
      return {
        code: policyRejection,
        ok: false,
      };
    }

    if (
      (targetUser.role === USER_ROLES.admin ||
        targetUser.role === USER_ROLES.owner) &&
      input.role !== USER_ROLES.admin
    ) {
      const otherAdminCount = await transaction.user.count({
        where: {
          deletedAt: null,
          id: { not: targetUser.id },
          role: { in: [USER_ROLES.admin, USER_ROLES.owner] },
        },
      });

      if (otherAdminCount === 0) {
        return {
          code: UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.lastAdmin,
          ok: false,
        };
      }
    }

    if (targetUser.role !== input.role) {
      await transaction.user.update({
        where: { id: targetUser.id },
        data: { role: input.role },
      });
    }

    return { ok: true };
  });
}

/**
 * Updates a persisted user's access status from the admin user-management
 * surface while preserving owner/admin safety invariants.
 *
 * @param input Current admin id, target user id, confirmation, and target
 * status.
 * @returns Success or a stable rejection code for user-facing actions.
 */
export async function updateAdminAccountStatus(
  input: UpdateAdminAccountStatusInput,
): Promise<
  | { ok: true }
  | {
      code:
        | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.confirmationMismatch
        | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.notFound
        | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.protectedUser
        | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.selfBan;
      ok: false;
    }
> {
  return prisma.$transaction(async (transaction) => {
    const targetUser = await transaction.user.findFirst({
      where: {
        deletedAt: null,
        id: input.userId,
      },
      select: {
        email: true,
        id: true,
        role: true,
        status: true,
      },
    });

    if (!targetUser) {
      return {
        code: UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.notFound,
        ok: false,
      };
    }

    if (input.confirmation !== ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT) {
      return {
        code: UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.confirmationMismatch,
        ok: false,
      };
    }

    if (input.status === USER_STATUSES.banned) {
      const banRejection = getAdminStatusPolicyRejection({
        currentUserId: input.currentUserId,
        targetUser,
      });

      if (banRejection) {
        return {
          code: banRejection,
          ok: false,
        };
      }
    }

    if (targetUser.status !== input.status) {
      await transaction.user.update({
        where: { id: targetUser.id },
        data: { status: input.status },
      });
    }

    if (input.status === USER_STATUSES.banned) {
      await transaction.session.deleteMany({
        where: { userId: targetUser.id },
      });
    }

    return { ok: true };
  });
}

/**
 * Deletes persisted sessions for one user from the admin surface without
 * changing the user's account status.
 *
 * @param input Current admin identity, target user id, and confirmation.
 * @returns Success or a stable rejection code for user-facing actions.
 */
export async function forceSignOutAdminAccount(
  input: ForceSignOutAdminAccountInput,
): Promise<
  | { ok: true }
  | {
      code:
        | typeof FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.confirmationMismatch
        | typeof FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.forbidden
        | typeof FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.notFound
        | typeof FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.selfSignOut;
      ok: false;
    }
> {
  return prisma.$transaction(async (transaction) => {
    const targetUser = await transaction.user.findFirst({
      where: {
        deletedAt: null,
        id: input.userId,
      },
      select: {
        id: true,
        role: true,
      },
    });

    if (!targetUser) {
      return {
        code: FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.notFound,
        ok: false,
      };
    }

    if (input.confirmation !== ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT) {
      return {
        code: FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.confirmationMismatch,
        ok: false,
      };
    }

    if (targetUser.id === input.currentUserId) {
      return {
        code: FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.selfSignOut,
        ok: false,
      };
    }

    if (
      targetUser.role === USER_ROLES.owner ||
      (targetUser.role === USER_ROLES.admin &&
        input.currentUserRole !== USER_ROLES.owner)
    ) {
      return {
        code: FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS.forbidden,
        ok: false,
      };
    }

    await transaction.session.deleteMany({
      where: { userId: targetUser.id },
    });

    return { ok: true };
  });
}

function getAdminStatusPolicyRejection({
  currentUserId,
  targetUser,
}: {
  currentUserId: string;
  targetUser: {
    id: string;
    role: UserRole;
  };
}) {
  if (targetUser.id === currentUserId) {
    return UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.selfBan;
  }

  if (
    targetUser.role === USER_ROLES.admin ||
    targetUser.role === USER_ROLES.owner
  ) {
    return UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.protectedUser;
  }

  return null;
}

function getAdminRolePolicyRejection({
  currentUserId,
  ownerEmail,
  targetRole,
  targetUser,
}: {
  currentUserId: string;
  ownerEmail: string | null | undefined;
  targetRole: UserRole;
  targetUser: {
    email: string | null;
    id: string;
    role: UserRole;
  };
}) {
  if (targetRole === USER_ROLES.admin) {
    return null;
  }

  if (
    targetUser.id === currentUserId &&
    (targetUser.role === USER_ROLES.admin ||
      targetUser.role === USER_ROLES.owner)
  ) {
    return UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.selfDemotion;
  }

  if (
    targetUser.role === USER_ROLES.owner ||
    isOwnerEmail(targetUser.email, ownerEmail)
  ) {
    return UPDATE_ADMIN_ACCOUNT_ROLE_ERRORS.ownerDemotion;
  }

  return null;
}

function buildAdminAccountWhere(
  input: AdminAccountPageInput,
): Prisma.UserWhereInput {
  const query = input.query?.trim();
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
  };

  if (input.role) {
    where.role =
      input.role === USER_ROLES.admin
        ? { in: [USER_ROLES.admin, USER_ROLES.owner] }
        : input.role;
  }

  if (query) {
    where.OR = [
      { email: { contains: query, mode: 'insensitive' } },
      { name: { contains: query, mode: 'insensitive' } },
      {
        profile: {
          displayName: { contains: query, mode: 'insensitive' },
        },
      },
    ];
  }

  return where;
}

function isOwnerEmail(
  email: string | null,
  ownerEmail: string | null | undefined,
) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedOwnerEmail = normalizeEmail(ownerEmail);

  return Boolean(
    normalizedEmail &&
    normalizedOwnerEmail &&
    normalizedEmail === normalizedOwnerEmail,
  );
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
    status: user.status,
  };
}
