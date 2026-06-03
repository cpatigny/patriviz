/**
 * @fileoverview Cached runtime helpers that resolve the authenticated app user
 * for the shared protected navigation shell.
 */

import { cache } from 'react';
import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import type { BillingPlan } from '@/lib/billing/billing-plans';
import { getBillingEntitlements } from '@/lib/billing/billing-entitlements';
import { findBillingSubscriptionByProfileId } from '@/lib/billing/billing-repository';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  findAppLegalAcceptanceStatus,
  findCheckoutLegalAcceptanceStatus,
} from '@/lib/legal/legal-acceptance-repository';
import { prisma } from '@/lib/prisma';
import type { UserRole } from '@/lib/types/auth';

import { isAdminRole } from './admin';

export type AuthenticatedAppUser = {
  billingPlan: BillingPlan;
  email: string;
  id: string;
  isAdmin: boolean;
  name: string | null;
  profileId: string;
  globalLegalAcceptanceMode: 'initial' | 'update';
  subscriptionLegalAcceptanceMode: 'initial' | 'update';
  requiresGlobalLegalAcceptance: boolean;
  requiresSubscriptionLegalAcceptance: boolean;
  role: UserRole;
};

type LegalGateState = {
  billingPlan: BillingPlan;
  globalLegalAcceptanceMode: 'initial' | 'update';
  requiresGlobalLegalAcceptance: boolean;
  requiresSubscriptionLegalAcceptance: boolean;
  subscriptionLegalAcceptanceMode: 'initial' | 'update';
};

/**
 * Resolves the authenticated identity used by the protected app shell. Missing
 * sessions are redirected back to the public entry point.
 *
 * @returns The authenticated shell user required by protected app pages.
 */
export const getAuthenticatedAppUser = cache(async () => {
  const session = await auth();
  const user = await resolveAuthenticatedAppUser(session?.user, {
    includeGlobalLegalAcceptance: true,
  });

  if (!user) {
    redirect(APP_ROUTES.home);
  }

  return user;
});

/**
 * Resolves the authenticated shell user when a public server-rendered surface is
 * visited by an already signed-in user.
 *
 * @returns The authenticated shell user, or `null` when no session is present.
 */
export const getOptionalAuthenticatedAppUser = cache(async () => {
  const session = await auth();

  return resolveAuthenticatedAppUser(session?.user, {
    includeGlobalLegalAcceptance: false,
  });
});

async function resolveAuthenticatedAppUser(
  sessionUser:
    | { email?: string | null; id?: string | null; name?: string | null }
    | undefined,
  options: { includeGlobalLegalAcceptance: boolean },
): Promise<AuthenticatedAppUser | null> {
  const identity = resolveSessionIdentity(sessionUser);

  if (!identity) {
    return null;
  }

  const persistedUser = await prisma.user.findFirst({
    select: {
      profile: {
        select: {
          displayName: true,
          id: true,
        },
      },
      role: true,
    },
    where: {
      deletedAt: null,
      id: identity.id,
      profile: {
        deletedAt: null,
      },
    },
  });

  if (!persistedUser) {
    return null;
  }

  const legalGateState = await getLegalGateState({
    includeGlobalLegalAcceptance: options.includeGlobalLegalAcceptance,
    profileId: persistedUser.profile.id,
    userId: identity.id,
  });

  return {
    email: identity.email,
    id: identity.id,
    isAdmin: isAdminRole(persistedUser.role),
    name: persistedUser.profile.displayName ?? identity.name,
    profileId: persistedUser.profile.id,
    ...legalGateState,
    role: persistedUser.role,
  } satisfies AuthenticatedAppUser;
}

async function getLegalGateState(input: {
  includeGlobalLegalAcceptance: boolean;
  profileId: string;
  userId: string;
}): Promise<LegalGateState> {
  const billingSubscription = await findBillingSubscriptionByProfileId(
    input.profileId,
  );
  const billingEntitlements = getBillingEntitlements(billingSubscription);

  if (!input.includeGlobalLegalAcceptance) {
    return {
      billingPlan: billingEntitlements.accessPlan,
      globalLegalAcceptanceMode: 'initial',
      requiresGlobalLegalAcceptance: false,
      requiresSubscriptionLegalAcceptance: false,
      subscriptionLegalAcceptanceMode: 'initial',
    };
  }

  const [globalLegalAcceptanceStatus, checkoutLegalAcceptanceStatus] =
    await Promise.all([
      findAppLegalAcceptanceStatus({
        profileId: input.profileId,
        userId: input.userId,
      }),
      findCheckoutLegalAcceptanceStatus({
        profileId: input.profileId,
        userId: input.userId,
      }),
    ]);

  return {
    billingPlan: billingEntitlements.accessPlan,
    globalLegalAcceptanceMode: globalLegalAcceptanceStatus.hasPriorAcceptance
      ? 'update'
      : 'initial',
    requiresGlobalLegalAcceptance:
      !globalLegalAcceptanceStatus.currentAcceptance,
    requiresSubscriptionLegalAcceptance:
      billingEntitlements.hasPaidAccess &&
      !checkoutLegalAcceptanceStatus.currentAcceptance,
    subscriptionLegalAcceptanceMode:
      checkoutLegalAcceptanceStatus.hasPriorAcceptance ? 'update' : 'initial',
  };
}

function resolveSessionIdentity(
  sessionUser:
    | { email?: string | null; id?: string | null; name?: string | null }
    | undefined,
) {
  const email = sessionUser?.email?.trim();
  const id = sessionUser?.id?.trim();

  if (!email || !id) {
    return null;
  }

  return {
    email,
    id,
    name: sessionUser?.name ?? null,
  };
}

/**
 * Ensures the current authenticated user can access admin-only surfaces.
 *
 * @returns The authenticated shell user after the admin access check passes.
 */
export async function requireAuthenticatedAdminAppUser() {
  const user = await getAuthenticatedAppUser();

  if (!user.isAdmin) {
    redirect(APP_ROUTES.dashboard);
  }

  return user;
}
