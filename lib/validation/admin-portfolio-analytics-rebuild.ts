/**
 * @fileoverview Validation helpers for owner-only portfolio analytics rebuild
 * actions.
 */

import { z } from 'zod';

export const ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES = {
  account: 'account',
  all: 'all',
  profile: 'profile',
} as const;

export type AdminPortfolioAnalyticsRebuildScope =
  (typeof ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES)[keyof typeof ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES];

export type AdminPortfolioAnalyticsRebuildInput =
  | {
      accountId: string;
      profileId: string;
      scope: 'account';
    }
  | {
      profileId: string;
      scope: 'profile';
    }
  | {
      scope: 'all';
    };

const trimmedStringSchema = z.string().trim().min(1).max(191);

const rebuildFormSchema = z.discriminatedUnion('scope', [
  z.object({
    accountId: trimmedStringSchema,
    profileId: trimmedStringSchema,
    scope: z.literal(ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.account),
  }),
  z.object({
    profileId: trimmedStringSchema,
    scope: z.literal(ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.profile),
  }),
  z.object({
    scope: z.literal(ADMIN_PORTFOLIO_ANALYTICS_REBUILD_SCOPES.all),
  }),
]);

/**
 * Parses the owner-only analytics rebuild form payload.
 *
 * @param formData Raw server-action form payload.
 * @returns Parsed rebuild scope or a validation failure marker.
 */
export function parseAdminPortfolioAnalyticsRebuildFormData(
  formData: FormData,
): { data: AdminPortfolioAnalyticsRebuildInput; ok: true } | { ok: false } {
  const parsed = rebuildFormSchema.safeParse({
    accountId: formData.get('accountId'),
    profileId: formData.get('profileId'),
    scope: formData.get('scope'),
  });

  if (!parsed.success) {
    return { ok: false };
  }

  return {
    data: parsed.data,
    ok: true,
  };
}
