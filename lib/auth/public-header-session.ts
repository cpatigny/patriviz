/**
 * @fileoverview Minimal session presentation contract shared by the public
 * header endpoint and its progressively enhanced client region.
 */

import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import { USER_ROLES } from '@/lib/constants/auth';
import type { UserRole } from '@/lib/types/auth';

export type PublicHeaderSessionUser = {
  billingPlan: BillingPlan;
  email: string;
  isAdmin: boolean;
  name: string | null;
  role: UserRole;
};

export type PublicHeaderSessionResponse =
  | { authenticated: false }
  | ({ authenticated: true } & PublicHeaderSessionUser);

/**
 * Parses the untrusted JSON returned by the public header session endpoint and
 * reconstructs only the presentation fields the header is allowed to retain.
 *
 * @param value Untrusted response body read in the browser.
 * @returns A validated minimal session response, or `null` when malformed.
 */
export function parsePublicHeaderSessionResponse(
  value: unknown,
): PublicHeaderSessionResponse | null {
  if (!isRecord(value)) {
    return null;
  }

  if (value.authenticated === false) {
    return { authenticated: false };
  }

  if (
    value.authenticated !== true ||
    !isBillingPlan(value.billingPlan) ||
    typeof value.email !== 'string' ||
    !value.email.trim() ||
    typeof value.isAdmin !== 'boolean' ||
    (typeof value.name !== 'string' && value.name !== null) ||
    !isUserRole(value.role)
  ) {
    return null;
  }

  return {
    authenticated: true,
    billingPlan: value.billingPlan,
    email: value.email,
    isAdmin: value.isAdmin,
    name: value.name,
    role: value.role,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isBillingPlan(value: unknown): value is BillingPlan {
  return (
    value === BILLING_PLANS.free ||
    value === BILLING_PLANS.essential ||
    value === BILLING_PLANS.pro
  );
}

function isUserRole(value: unknown): value is UserRole {
  return (
    value === USER_ROLES.user ||
    value === USER_ROLES.admin ||
    value === USER_ROLES.owner
  );
}
