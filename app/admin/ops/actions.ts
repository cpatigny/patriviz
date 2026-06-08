'use server';

/**
 * @fileoverview Owner-only operational actions for portfolio analytics
 * aggregate rebuilds.
 */

import { revalidatePath } from 'next/cache';

import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { USER_ROLES } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  rebuildAllPortfolioAnalyticsAggregates,
  rebuildPortfolioAccountAnalyticsAggregate,
  rebuildPortfolioProfileAnalyticsAggregate,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import { enforceServerActionSameOrigin } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { getRateLimitActionMessage } from '@/lib/rate-limit/messages';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import {
  parseAdminPortfolioAnalyticsRebuildFormData,
  type AdminPortfolioAnalyticsRebuildInput,
} from '@/lib/validation/admin-portfolio-analytics-rebuild';

export type AdminPortfolioAnalyticsRebuildState = {
  details: string | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

/**
 * Rebuilds portfolio analytics aggregates from the admin operations page.
 *
 * @param _previousState Previous form state returned by React.
 * @param formData Raw rebuild form payload.
 * @returns User-facing status and aggregate rebuild counts.
 */
export async function rebuildPortfolioAnalyticsAggregatesAction(
  _previousState: AdminPortfolioAnalyticsRebuildState,
  formData: FormData,
): Promise<AdminPortfolioAnalyticsRebuildState> {
  const user = await requireAuthenticatedAdminAppUser();

  if (user.role !== USER_ROLES.owner) {
    return {
      details: null,
      message: 'Action reservee au proprietaire.',
      status: 'error',
    };
  }

  const sameOrigin = await enforceServerActionSameOrigin();

  if (!sameOrigin.ok) {
    return {
      details: null,
      message: sameOrigin.message,
      status: 'error',
    };
  }

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceRateLimit({
    action: 'rebuildPortfolioAnalyticsAggregatesAction',
    actor: currentProfile.userId,
    actorType: 'user',
    policyName: RATE_LIMIT_POLICY_NAMES.adminAggregateRebuild,
    scope: normalizeRebuildRateLimitScope(formData.get('scope')),
  });

  if (!rateLimit.ok) {
    return {
      details: null,
      message: getRateLimitActionMessage(rateLimit),
      status: 'error',
    };
  }

  const parsed = parseAdminPortfolioAnalyticsRebuildFormData(formData);

  if (!parsed.ok) {
    return {
      details: null,
      message: 'Demande de reconstruction invalide.',
      status: 'error',
    };
  }

  const result = await runPortfolioAnalyticsRebuild(parsed.data);

  revalidatePath(APP_ROUTES.adminOps);

  return result;
}

function normalizeRebuildRateLimitScope(value: FormDataEntryValue | null) {
  if (typeof value !== 'string') {
    return 'invalid';
  }

  return value.trim().slice(0, 32) || 'invalid';
}

async function runPortfolioAnalyticsRebuild(
  input: AdminPortfolioAnalyticsRebuildInput,
): Promise<AdminPortfolioAnalyticsRebuildState> {
  if (input.scope === 'account') {
    const result = await rebuildPortfolioAccountAnalyticsAggregate({
      accountId: input.accountId,
      profileId: input.profileId,
      reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.ownerAdmin,
    });

    return result.ok
      ? {
          details: '1 compte recalculé.',
          message: 'Agrégat de compte reconstruit.',
          status: 'success',
        }
      : {
          details:
            result.status === 'NOT_FOUND'
              ? 'Vérifiez le profileId et le accountId saisis.'
              : result.error,
          message:
            result.status === 'NOT_FOUND'
              ? 'Compte introuvable pour ce profil.'
              : "La reconstruction du compte a échoué. Le recours à l'historique complet reste actif.",
          status: 'error',
        };
  }

  if (input.scope === 'profile') {
    const result = await rebuildPortfolioProfileAnalyticsAggregate({
      profileId: input.profileId,
      reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.ownerAdmin,
    });

    return result.ok
      ? {
          details: `${result.accountsRebuilt} compte(s) recalculé(s).`,
          message: 'Agrégat de profil reconstruit.',
          status: 'success',
        }
      : {
          details:
            result.status === 'NOT_FOUND'
              ? 'Vérifiez le profileId saisi.'
              : `${result.accountsRebuilt} compte(s) recalculé(s), ${result.accountsFailed} échec(s). ${result.error}`,
          message:
            result.status === 'NOT_FOUND'
              ? 'Profil introuvable.'
              : "La reconstruction du profil a échoué. Le recours à l'historique complet reste actif.",
          status: 'error',
        };
  }

  const result = await rebuildAllPortfolioAnalyticsAggregates({
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.ownerAdmin,
  });

  return result.ok
    ? {
        details: `${result.profilesProcessed} profil(s), ${result.results.reduce(
          (sum, profileResult) => sum + profileResult.accountsRebuilt,
          0,
        )} compte(s) recalculé(s).`,
        message: 'Reconstruction globale terminée.',
        status: 'success',
      }
    : {
        details: `${result.profilesRebuilt} profil(s) OK, ${result.failedProfiles} profil(s) en échec.`,
        message:
          "La reconstruction globale a terminé avec des échecs. Les recours à l'historique complet restent actifs.",
        status: 'error',
      };
}
