/**
 * @fileoverview Prisma-backed repository helpers for the admin accounts
 * surface.
 */

import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/lib/generated/prisma/client';
import type { ProfileSummary, UserRole, UserStatus } from '@/lib/types/auth';
import { deleteUserAccountInTransaction } from '@/lib/auth/account-deletion-repository';
import {
  recordPrivateAdminDecision,
  findAdminBillingOperationsByTargetUserId,
  type AdminBillingOperationSummary,
} from '@/lib/billing/admin-billing-operation-repository';
import { cancelAdminBillingSubscriptionForProfile } from '@/lib/billing/admin-billing-workflow';
import {
  ADMIN_BILLING_OPERATION_REASONS,
  ADMIN_BILLING_OPERATION_REFUND_POLICIES,
  type AdminBillingOperationReason,
  type AdminBillingOperationRefundPolicy,
} from '@/lib/constants/admin-billing';
import {
  findAdminLegalAcceptancesBySubject,
  type AdminLegalAcceptanceProofSummary,
} from '@/lib/legal/legal-acceptance-repository';
import {
  ACCOUNT_DELETION_CONFIRMATION_TEXT,
  isAccountDeletionConfirmationValid,
} from '@/lib/auth/account-deletion-policy';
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
  subscriptionCancelFailed: 'SUBSCRIPTION_CANCEL_FAILED',
} as const;

export const FORCE_SIGN_OUT_ADMIN_ACCOUNT_ERRORS = {
  confirmationMismatch: 'CONFIRMATION_MISMATCH',
  forbidden: 'FORBIDDEN',
  notFound: 'NOT_FOUND',
  selfSignOut: 'SELF_SIGN_OUT',
} as const;

export const DELETE_ADMIN_ACCOUNT_ERRORS = {
  confirmationMismatch: 'CONFIRMATION_MISMATCH',
  forbidden: 'FORBIDDEN',
  notFound: 'NOT_FOUND',
  protectedUser: 'PROTECTED_USER',
  selfDeletion: 'SELF_DELETION',
  subscriptionCancelFailed: 'SUBSCRIPTION_CANCEL_FAILED',
} as const;

type AdminAccountBillingSubscription = {
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  lastStripeSyncAt: Date | null;
  plan: string;
  priceId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string;
} | null;

type AdminAccountRecord = {
  id: string;
  email: string | null;
  name: string | null;
  profile: Omit<
    ProfileSummary,
    'taxCapitalLossCarryforwardAmount' | 'taxCapitalLossCarryforwards'
  > & {
    billingSubscription?: AdminAccountBillingSubscription;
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

export type AdminAccountDetail = AdminAccountEntry & {
  adminCount: number;
  adminBillingOperations: AdminBillingOperationSummary[];
  authProviders: Array<{
    provider: string;
    type: string;
  }>;
  billingSubscription: AdminAccountBillingSubscription;
  counts: {
    portfolioAccounts: number;
    portfolioImportBatches: number;
    portfolioPositions: number;
    portfolioTaxImportBatches: number;
    portfolioTaxLots: number;
    portfolioTransactions: number;
    portfolioValuations: number;
    sessions: number;
  };
  latestPortfolioActivityAt: Date | null;
  latestSessionExpiresAt: Date | null;
  legalAcceptances: AdminLegalAcceptanceProofSummary[];
  portfolioAccounts: AdminAccountPortfolioAccountSummary[];
  profileCreatedAt: Date;
};

export type AdminAccountPortfolioAccountSummary = {
  id: string;
  isArchived: boolean;
  kind: string;
  name: string;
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
  banReason?: AdminBillingOperationReason | null;
  confirmation: string;
  currentUserId: string;
  internalNote?: string | null;
  refundPolicy?: AdminBillingOperationRefundPolicy;
  status: UserStatus;
  userId: string;
};

export type ForceSignOutAdminAccountInput = {
  confirmation: string;
  currentUserId: string;
  currentUserRole: UserRole;
  userId: string;
};

export type DeleteAdminAccountInput = {
  confirmation: string;
  currentUserId: string;
  currentUserRole: UserRole;
  ownerEmail?: string | null;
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
 * Loads a single active user for the admin detail page with non-financial
 * operational counts only.
 *
 * @param userId Persisted authentication user identifier.
 * @returns Admin-facing user detail, or null when the user no longer exists.
 */
export async function findAdminAccountDetailById(
  userId: string,
): Promise<AdminAccountDetail | null> {
  const user = await prisma.user.findFirst({
    select: {
      accounts: {
        orderBy: [{ provider: 'asc' }, { type: 'asc' }],
        select: {
          provider: true,
          type: true,
        },
      },
      email: true,
      id: true,
      name: true,
      profile: {
        select: {
          billingSubscription: {
            select: {
              cancelAtPeriodEnd: true,
              currentPeriodEnd: true,
              lastStripeSyncAt: true,
              plan: true,
              priceId: true,
              stripeCustomerId: true,
              stripeSubscriptionId: true,
              subscriptionStatus: true,
            },
          },
          createdAt: true,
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
      role: true,
      status: true,
    },
    where: {
      deletedAt: null,
      id: userId,
    },
  });

  if (!user) {
    return null;
  }

  const [
    adminCount,
    adminBillingOperations,
    counts,
    latestPortfolioActivityAt,
    latestSessionExpiresAt,
    legalAcceptances,
    portfolioAccounts,
  ] = await Promise.all([
    getActiveAdminCount(),
    findAdminBillingOperationsByTargetUserId(user.id, 10),
    getAdminAccountDetailCounts({
      profileId: user.profile.id,
      userId: user.id,
    }),
    findLatestPortfolioActivityAt(user.profile.id),
    findLatestSessionExpiresAt(user.id),
    findAdminLegalAcceptancesBySubject({
      profileId: user.profile.id,
      userId: user.id,
    }),
    findAdminPortfolioAccountsByProfileId(user.profile.id),
  ]);
  const entry = mapAdminAccountEntry(user);

  return {
    ...entry,
    adminCount,
    adminBillingOperations,
    authProviders: user.accounts,
    billingSubscription: user.profile.billingSubscription,
    counts,
    latestPortfolioActivityAt,
    latestSessionExpiresAt,
    legalAcceptances,
    portfolioAccounts,
    profileCreatedAt: user.profile.createdAt,
  };
}

/**
 * Lists non-financial portfolio account identifiers for admin support and
 * operational rebuild diagnostics.
 *
 * @param profileId Profile whose portfolio accounts should be listed.
 * @returns Minimal account metadata without balances, transactions, or labels
 * from positions.
 */
async function findAdminPortfolioAccountsByProfileId(
  profileId: string,
): Promise<AdminAccountPortfolioAccountSummary[]> {
  return prisma.portfolioAccount.findMany({
    orderBy: [{ isArchived: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      isArchived: true,
      kind: true,
      name: true,
    },
    where: { profileId },
  });
}

function getActiveAdminCount() {
  return prisma.user.count({
    where: {
      deletedAt: null,
      role: { in: [USER_ROLES.admin, USER_ROLES.owner] },
    },
  });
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
        | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.selfBan
        | typeof UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.subscriptionCancelFailed;
      ok: false;
    }
> {
  if (input.confirmation !== ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT) {
    return {
      code: UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.confirmationMismatch,
      ok: false,
    };
  }

  return prisma.$transaction(async (transaction) => {
    const targetUser = await lockAdminTargetUserForMutation(
      transaction,
      input.userId,
    );

    if (!targetUser) {
      return {
        code: UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.notFound,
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

      const legacy = isLegacyBillingEnabled();
      if (!legacy && targetUser.status !== input.status) {
        await recordPrivateAdminDecision(transaction, {
          action: 'BAN',
          adminUserId: input.currentUserId,
          internalNote: input.internalNote ?? null,
          reason: input.banReason ?? ADMIN_BILLING_OPERATION_REASONS.other,
          targetProfileId: targetUser.profileId,
          targetUserId: targetUser.id,
        });
      }
      const cancellationResult =
        !legacy || targetUser.status === input.status
          ? ({ canceled: false, ok: true } as const)
          : await cancelAdminBillingSubscriptionForProfile({
              action: 'BAN',
              adminUserId: input.currentUserId,
              internalNote: input.internalNote ?? null,
              reason: input.banReason ?? ADMIN_BILLING_OPERATION_REASONS.other,
              refundPolicy:
                input.refundPolicy ??
                ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
              targetProfileId: targetUser.profileId,
              targetUserId: targetUser.id,
            });

      if (!cancellationResult.ok) {
        return {
          code: UPDATE_ADMIN_ACCOUNT_STATUS_ERRORS.subscriptionCancelFailed,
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

/**
 * Deletes a regular user's account from the admin detail surface while keeping
 * privileged accounts protected from accidental destructive operations.
 *
 * @param input Current admin id, target user id, and destructive confirmation.
 * @returns Success or a stable rejection code for user-facing actions.
 */
export async function deleteAdminAccount(
  input: DeleteAdminAccountInput,
): Promise<
  | { ok: true }
  | {
      code:
        | typeof DELETE_ADMIN_ACCOUNT_ERRORS.confirmationMismatch
        | typeof DELETE_ADMIN_ACCOUNT_ERRORS.forbidden
        | typeof DELETE_ADMIN_ACCOUNT_ERRORS.notFound
        | typeof DELETE_ADMIN_ACCOUNT_ERRORS.protectedUser
        | typeof DELETE_ADMIN_ACCOUNT_ERRORS.selfDeletion
        | typeof DELETE_ADMIN_ACCOUNT_ERRORS.subscriptionCancelFailed;
      ok: false;
    }
> {
  if (input.currentUserRole !== USER_ROLES.owner) {
    return {
      code: DELETE_ADMIN_ACCOUNT_ERRORS.forbidden,
      ok: false,
    };
  }

  if (
    input.confirmation !== ACCOUNT_DELETION_CONFIRMATION_TEXT ||
    !isAccountDeletionConfirmationValid(input.confirmation)
  ) {
    return {
      code: DELETE_ADMIN_ACCOUNT_ERRORS.confirmationMismatch,
      ok: false,
    };
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    const targetUser = await lockAdminTargetUserForMutation(
      transaction,
      input.userId,
    );

    if (!targetUser) {
      return {
        code: DELETE_ADMIN_ACCOUNT_ERRORS.notFound,
        ok: false as const,
      };
    }

    const policyRejection = getAdminDeletePolicyRejection({
      currentUserId: input.currentUserId,
      ownerEmail: input.ownerEmail,
      targetUser,
    });

    if (policyRejection) {
      return {
        code: policyRejection,
        ok: false as const,
      };
    }

    if (isLegacyBillingEnabled()) {
      const cancellationResult = await cancelAdminBillingSubscriptionForProfile(
        {
          action: 'ADMIN_DELETE',
          adminUserId: input.currentUserId,
          internalNote: 'Suppression administrateur du compte utilisateur.',
          reason: ADMIN_BILLING_OPERATION_REASONS.other,
          refundPolicy: ADMIN_BILLING_OPERATION_REFUND_POLICIES.proratedRefund,
          targetProfileId: targetUser.profileId,
          targetUserId: targetUser.id,
        },
      );

      if (!cancellationResult.ok) {
        return {
          code: DELETE_ADMIN_ACCOUNT_ERRORS.subscriptionCancelFailed,
          ok: false as const,
        };
      }
    }
    const deletionResult = await deleteUserAccountInTransaction(transaction, {
      cancelBillingSubscription: false,
      deletedAt: new Date(),
      email: targetUser.email ?? '',
      profileId: targetUser.profileId,
      userId: targetUser.id,
    });

    if (!deletionResult.ok) {
      return {
        code: DELETE_ADMIN_ACCOUNT_ERRORS.notFound,
        ok: false as const,
      };
    }

    if (!isLegacyBillingEnabled()) {
      await recordPrivateAdminDecision(transaction, {
        action: 'ADMIN_DELETE',
        adminUserId: input.currentUserId,
        reason: ADMIN_BILLING_OPERATION_REASONS.other,
        targetProfileId: targetUser.profileId,
        targetUserId: targetUser.id,
      });
    }
    return deletionResult;
  });
  if (!outcome.ok) return outcome;
  await outcome.invalidateCaches();
  return { ok: true };
}

/**
 * Locks the current target user row before applying ownership-sensitive admin
 * mutations so role/status checks cannot go stale between validation and write.
 *
 * @param transaction Prisma transaction client holding the mutation.
 * @param userId Target user identifier.
 * @returns The locked active user row, or null when the user no longer exists.
 */
async function lockAdminTargetUserForMutation(
  transaction: Prisma.TransactionClient,
  userId: string,
) {
  const rows = await transaction.$queryRaw<
    Array<{
      email: string | null;
      id: string;
      profileId: string;
      role: UserRole;
      status: UserStatus;
    }>
  >`
    SELECT "email", "id", "profileId", "role", "status"
    FROM "User"
    WHERE "id" = ${userId}
      AND "deletedAt" IS NULL
    FOR UPDATE
  `;

  return rows[0] ?? null;
}

function getAdminDeletePolicyRejection({
  currentUserId,
  ownerEmail,
  targetUser,
}: {
  currentUserId: string;
  ownerEmail: string | null | undefined;
  targetUser: {
    email: string | null;
    id: string;
    role: UserRole;
  };
}) {
  if (targetUser.id === currentUserId) {
    return DELETE_ADMIN_ACCOUNT_ERRORS.selfDeletion;
  }

  if (
    targetUser.role === USER_ROLES.admin ||
    targetUser.role === USER_ROLES.owner ||
    isOwnerEmail(targetUser.email, ownerEmail)
  ) {
    return DELETE_ADMIN_ACCOUNT_ERRORS.protectedUser;
  }

  return null;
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
  const profile = omitBillingSubscription(user.profile);

  return {
    email: user.email,
    id: user.id,
    name: user.name,
    profile: {
      ...profile,
      taxCapitalLossCarryforwards: profile.taxCapitalLossCarryforwards.map(
        (carryforward) => ({
          ...carryforward,
          amount: carryforward.amount.toString(),
        }),
      ),
      taxCapitalLossCarryforwardAmount:
        profile.taxCapitalLossCarryforwardAmount?.toString() ?? null,
    },
    role: user.role,
    status: user.status,
  };
}

function omitBillingSubscription(
  profile: AdminAccountRecord['profile'],
): Omit<AdminAccountRecord['profile'], 'billingSubscription'> {
  const { billingSubscription, ...publicProfile } = profile;
  void billingSubscription;

  return publicProfile;
}

async function getAdminAccountDetailCounts(input: {
  profileId: string;
  userId: string;
}): Promise<AdminAccountDetail['counts']> {
  const [
    sessions,
    portfolioAccounts,
    portfolioPositions,
    portfolioTransactions,
    portfolioValuations,
    portfolioImportBatches,
    portfolioTaxImportBatches,
    portfolioTaxLots,
  ] = await Promise.all([
    prisma.session.count({
      where: { userId: input.userId },
    }),
    prisma.portfolioAccount.count({
      where: { profileId: input.profileId },
    }),
    prisma.portfolioPosition.count({
      where: {
        portfolioAccount: {
          profileId: input.profileId,
        },
      },
    }),
    prisma.portfolioTransaction.count({
      where: {
        portfolioAccount: {
          profileId: input.profileId,
        },
      },
    }),
    prisma.portfolioValuationSnapshot.count({
      where: {
        portfolioPosition: {
          portfolioAccount: {
            profileId: input.profileId,
          },
        },
      },
    }),
    prisma.portfolioImportBatch.count({
      where: { profileId: input.profileId },
    }),
    prisma.portfolioTaxImportBatch.count({
      where: { profileId: input.profileId },
    }),
    prisma.portfolioTaxLot.count({
      where: {
        portfolioAccount: {
          profileId: input.profileId,
        },
      },
    }),
  ]);

  return {
    portfolioAccounts,
    portfolioImportBatches,
    portfolioPositions,
    portfolioTaxImportBatches,
    portfolioTaxLots,
    portfolioTransactions,
    portfolioValuations,
    sessions,
  };
}

async function findLatestPortfolioActivityAt(profileId: string) {
  const [
    accounts,
    positions,
    transactions,
    valuations,
    imports,
    taxImports,
    taxLots,
  ] = await Promise.all([
    prisma.portfolioAccount.aggregate({
      _max: { updatedAt: true },
      where: { profileId },
    }),
    prisma.portfolioPosition.aggregate({
      _max: { updatedAt: true },
      where: { portfolioAccount: { profileId } },
    }),
    prisma.portfolioTransaction.aggregate({
      _max: { updatedAt: true },
      where: { portfolioAccount: { profileId } },
    }),
    prisma.portfolioValuationSnapshot.aggregate({
      _max: { updatedAt: true },
      where: { portfolioPosition: { portfolioAccount: { profileId } } },
    }),
    prisma.portfolioImportBatch.aggregate({
      _max: { updatedAt: true },
      where: { profileId },
    }),
    prisma.portfolioTaxImportBatch.aggregate({
      _max: { updatedAt: true },
      where: { profileId },
    }),
    prisma.portfolioTaxLot.aggregate({
      _max: { updatedAt: true },
      where: { portfolioAccount: { profileId } },
    }),
  ]);

  return getLatestDate([
    accounts._max.updatedAt,
    positions._max.updatedAt,
    transactions._max.updatedAt,
    valuations._max.updatedAt,
    imports._max.updatedAt,
    taxImports._max.updatedAt,
    taxLots._max.updatedAt,
  ]);
}

async function findLatestSessionExpiresAt(userId: string) {
  const sessions = await prisma.session.aggregate({
    _max: { expires: true },
    where: { userId },
  });

  return sessions._max.expires ?? null;
}

function getLatestDate(dates: Array<Date | null>) {
  const timestamps = dates
    .filter((date): date is Date => Boolean(date))
    .map((date) => date.getTime());

  if (timestamps.length === 0) {
    return null;
  }

  return new Date(Math.max(...timestamps));
}
