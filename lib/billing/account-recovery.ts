/**
 * @fileoverview Owner-only workflow for recovering paid account access after
 * an authentication provider loss.
 */

import 'server-only';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';

import {
  BillingSubscriptionStatus,
  UserStatus,
  type Prisma,
} from '@/lib/generated/prisma/client';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { prisma } from '@/lib/prisma';

import {
  createAdminBillingOperation,
  updateAdminBillingOperation,
  type AdminBillingOperationSummary,
} from './admin-billing-operation-repository';
import { BILLING_PLANS } from './billing-plans';
import { getStripeClient } from './stripe';

export const RECOVER_ACCOUNT_ACCESS_ERRORS = {
  confirmationMismatch: 'CONFIRMATION_MISMATCH',
  noRecoverableSubscription: 'NO_RECOVERABLE_SUBSCRIPTION',
  notFound: 'NOT_FOUND',
  sameUser: 'SAME_USER',
  sourceNotFound: 'SOURCE_NOT_FOUND',
  sourceProtected: 'SOURCE_PROTECTED',
  stripeFailure: 'STRIPE_FAILURE',
  targetNotFound: 'TARGET_NOT_FOUND',
  targetProfileIdProvided: 'TARGET_PROFILE_ID_PROVIDED',
  targetProtected: 'TARGET_PROTECTED',
  targetNotEmpty: 'TARGET_NOT_EMPTY',
} as const;

export type RecoverAccountAccessInput = {
  adminUserId: string;
  confirmation: string;
  evidenceNote: string;
  sourceUserId: string;
  targetUserId: string;
};

export type RecoverAccountAccessResult =
  | { ok: true }
  | {
      code:
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.confirmationMismatch
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.noRecoverableSubscription
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.notFound
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.sameUser
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.sourceNotFound
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.sourceProtected
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.stripeFailure
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.targetNotFound
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.targetProfileIdProvided
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.targetProtected
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.targetNotEmpty;
      ok: false;
    };

const RECOVERABLE_SUBSCRIPTION_STATUSES = new Set<BillingSubscriptionStatus>([
  BillingSubscriptionStatus.ACTIVE,
  BillingSubscriptionStatus.PAST_DUE,
  BillingSubscriptionStatus.TRIALING,
]);

/**
 * Transfers a paid Patriviz profile from a lost login account to a newly
 * created login account after support identity verification.
 *
 * @param input Source/target users, support evidence, and admin identity.
 * @returns Success or a stable rejection code for the admin UI.
 */
export async function recoverPaidAccountAccess(
  input: RecoverAccountAccessInput,
): Promise<RecoverAccountAccessResult> {
  if (!isLegacyBillingEnabled())
    return {
      code: RECOVER_ACCOUNT_ACCESS_ERRORS.noRecoverableSubscription,
      ok: false,
    };
  if (input.confirmation !== 'CONFIRMER') {
    return {
      code: RECOVER_ACCOUNT_ACCESS_ERRORS.confirmationMismatch,
      ok: false,
    };
  }

  if (input.sourceUserId === input.targetUserId) {
    return { code: RECOVER_ACCOUNT_ACCESS_ERRORS.sameUser, ok: false };
  }

  const operation = await createAdminBillingOperation({
    action: 'ACCOUNT_RECOVERY',
    adminUserId: input.adminUserId,
    internalNote: buildAccountRecoveryOperationNote(input),
    refundPolicy: 'NOT_APPLICABLE',
    targetUserId: input.sourceUserId,
  });
  const prepared = await prepareAccountRecovery(input);

  if (!prepared.ok) {
    await updateAdminBillingOperation(operation.id, {
      errorCode: prepared.code,
      status: 'FAILED',
    });

    return prepared;
  }

  try {
    await updateStripeAccountRecoveryMetadata({
      operation,
      sourceProfileId: prepared.source.profileId,
      stripeCustomerId: prepared.subscription.stripeCustomerId,
      stripeSubscriptionId: prepared.subscription.stripeSubscriptionId,
      targetEmail: prepared.target.email,
      targetUserId: input.targetUserId,
    });
    await applyAccountRecoveryTransfer({
      input,
      operation,
      prepared,
    });
    await updateAdminBillingOperation(operation.id, {
      status: 'COMPLETED',
      stripeCustomerId: prepared.subscription.stripeCustomerId,
      stripeSubscriptionId: prepared.subscription.stripeSubscriptionId,
    });

    // Improvement: send transactional notifications to both known account
    // emails once the product has an email provider and templates.
    return { ok: true };
  } catch (error) {
    captureServerError(error, {
      event: 'billing.account_recovery_failed',
      operation: 'recoverPaidAccountAccess',
    });
    await updateAdminBillingOperation(operation.id, {
      errorCode: RECOVER_ACCOUNT_ACCESS_ERRORS.stripeFailure,
      errorMessage:
        error instanceof Error ? error.message : 'Unknown recovery failure.',
      status: 'FAILED',
    });

    return { code: RECOVER_ACCOUNT_ACCESS_ERRORS.stripeFailure, ok: false };
  }
}

type RecoveryPreparation =
  | {
      ok: true;
      source: RecoveryUserRecord;
      subscription: RecoverableSubscription;
      target: RecoveryUserRecord;
    }
  | {
      code:
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.noRecoverableSubscription
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.notFound
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.sourceNotFound
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.sourceProtected
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.targetNotFound
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.targetProfileIdProvided
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.targetProtected
        | typeof RECOVER_ACCOUNT_ACCESS_ERRORS.targetNotEmpty;
      ok: false;
    };

type RecoveryUserRecord = NonNullable<
  Awaited<ReturnType<typeof findRecoveryUserById>>
>;

type RecoverableSubscription = {
  stripeCustomerId: string;
  stripeSubscriptionId: string;
};

async function prepareAccountRecovery(
  input: RecoverAccountAccessInput,
): Promise<RecoveryPreparation> {
  const [source, target] = await Promise.all([
    findRecoveryUserById(input.sourceUserId),
    findRecoveryUserById(input.targetUserId),
  ]);

  if (!source) {
    return { code: RECOVER_ACCOUNT_ACCESS_ERRORS.sourceNotFound, ok: false };
  }

  if (!target) {
    if (await profileExists(input.targetUserId)) {
      return {
        code: RECOVER_ACCOUNT_ACCESS_ERRORS.targetProfileIdProvided,
        ok: false,
      };
    }

    return { code: RECOVER_ACCOUNT_ACCESS_ERRORS.targetNotFound, ok: false };
  }

  if (source.role !== 'USER') {
    return { code: RECOVER_ACCOUNT_ACCESS_ERRORS.sourceProtected, ok: false };
  }

  if (target.role !== 'USER' || target.status !== UserStatus.ACTIVE) {
    return { code: RECOVER_ACCOUNT_ACCESS_ERRORS.targetProtected, ok: false };
  }

  const subscription = getRecoverableSubscription(source);

  if (!subscription) {
    return {
      code: RECOVER_ACCOUNT_ACCESS_ERRORS.noRecoverableSubscription,
      ok: false,
    };
  }

  if (!isEmptyRecoveryTargetProfile(target.profile)) {
    return { code: RECOVER_ACCOUNT_ACCESS_ERRORS.targetNotEmpty, ok: false };
  }

  return {
    ok: true,
    source,
    subscription,
    target,
  };
}

async function findRecoveryUserById(userId: string) {
  return prisma.user.findFirst({
    select: {
      email: true,
      id: true,
      profile: {
        select: {
          _count: {
            select: {
              portfolioAccounts: true,
              portfolioImports: true,
              portfolioTaxImports: true,
              taxCapitalLossCarryforwards: true,
            },
          },
          billingSubscription: {
            select: {
              plan: true,
              stripeCustomerId: true,
              stripeSubscriptionId: true,
              subscriptionStatus: true,
            },
          },
          displayName: true,
          id: true,
          taxCapitalLossCarryforwardAmount: true,
          taxCapitalLossCarryforwardTaxYear: true,
          taxHouseholdStatus: true,
          taxMarginalIncomeRate: true,
        },
      },
      profileId: true,
      role: true,
      status: true,
    },
    where: {
      deletedAt: null,
      id: userId,
    },
  });
}

async function profileExists(profileId: string) {
  const profile = await prisma.profile.findUnique({
    select: { id: true },
    where: { id: profileId },
  });

  return Boolean(profile);
}

function getRecoverableSubscription(
  source: RecoveryUserRecord,
): RecoverableSubscription | null {
  const subscription = source.profile.billingSubscription;

  if (
    !subscription ||
    subscription.plan === BILLING_PLANS.free ||
    !subscription.stripeCustomerId ||
    !subscription.stripeSubscriptionId ||
    !RECOVERABLE_SUBSCRIPTION_STATUSES.has(subscription.subscriptionStatus)
  ) {
    return null;
  }

  return {
    stripeCustomerId: subscription.stripeCustomerId,
    stripeSubscriptionId: subscription.stripeSubscriptionId,
  };
}

function isEmptyRecoveryTargetProfile(profile: RecoveryUserRecord['profile']) {
  return (
    !profile.billingSubscription &&
    !profile.taxCapitalLossCarryforwardAmount &&
    !profile.taxCapitalLossCarryforwardTaxYear &&
    !profile.taxHouseholdStatus &&
    !profile.taxMarginalIncomeRate &&
    profile._count.portfolioAccounts === 0 &&
    profile._count.portfolioImports === 0 &&
    profile._count.portfolioTaxImports === 0 &&
    profile._count.taxCapitalLossCarryforwards === 0
  );
}

async function updateStripeAccountRecoveryMetadata({
  operation,
  sourceProfileId,
  stripeCustomerId,
  stripeSubscriptionId,
  targetEmail,
  targetUserId,
}: {
  operation: AdminBillingOperationSummary;
  sourceProfileId: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  targetEmail: string | null;
  targetUserId: string;
}) {
  const stripe = getStripeClient();
  const metadata = {
    adminBillingOperationId: operation.id,
    profileId: sourceProfileId,
    recoveredBy: 'ADMIN_ACCOUNT_RECOVERY',
    userId: targetUserId,
  };

  await stripe.customers.update(
    stripeCustomerId,
    {
      ...(targetEmail ? { email: targetEmail } : {}),
      metadata,
    },
    { idempotencyKey: `${operation.idempotencyKey}:customer-metadata` },
  );
  await stripe.subscriptions.update(
    stripeSubscriptionId,
    { metadata },
    { idempotencyKey: `${operation.idempotencyKey}:subscription-metadata` },
  );
}

async function applyAccountRecoveryTransfer({
  input,
  operation,
  prepared,
}: {
  input: RecoverAccountAccessInput;
  operation: AdminBillingOperationSummary;
  prepared: Extract<RecoveryPreparation, { ok: true }>;
}) {
  await prisma.$transaction(async (transaction) => {
    const lockedSource = await lockRecoveryUserForMutation(
      transaction,
      input.sourceUserId,
    );
    const lockedTarget = await lockRecoveryUserForMutation(
      transaction,
      input.targetUserId,
    );

    if (
      !lockedSource ||
      !lockedTarget ||
      lockedSource.profileId !== prepared.source.profileId ||
      lockedTarget.profileId !== prepared.target.profileId
    ) {
      throw new Error('Account recovery users changed before transfer.');
    }

    await transaction.user.update({
      data: {
        profileId: prepared.source.profileId,
        status: UserStatus.ACTIVE,
      },
      where: { id: input.targetUserId },
    });
    await transaction.user.update({
      data: {
        profileId: prepared.target.profileId,
        status: UserStatus.BANNED,
      },
      where: { id: input.sourceUserId },
    });
    await transaction.session.deleteMany({
      where: { userId: input.sourceUserId },
    });
    await transaction.adminBillingOperation.update({
      data: {
        stripeCustomerId: prepared.subscription.stripeCustomerId,
        stripeSubscriptionId: prepared.subscription.stripeSubscriptionId,
        targetProfileId: prepared.source.profileId,
      },
      where: { id: operation.id },
    });
  });
}

async function lockRecoveryUserForMutation(
  transaction: Prisma.TransactionClient,
  userId: string,
) {
  const rows = await transaction.$queryRaw<
    Array<{ id: string; profileId: string }>
  >`
    SELECT "id", "profileId"
    FROM "User"
    WHERE "id" = ${userId}
      AND "deletedAt" IS NULL
    FOR UPDATE
  `;

  return rows[0] ?? null;
}

function buildAccountRecoveryOperationNote(input: RecoverAccountAccessInput) {
  return [
    `Compte source: ${input.sourceUserId}`,
    `Nouveau compte: ${input.targetUserId}`,
    `Preuve support: ${input.evidenceNote.trim()}`,
  ].join('\n');
}
