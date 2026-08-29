'use server';

/** @fileoverview Authenticated mutations for splits and reverse splits. */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { invalidatePortfolioCachesForAccount } from '@/lib/cache/portfolio-cache-invalidation';
import {
  assertCanCreatePortfolioTransactions,
  withBillingQuotaLock,
} from '@/lib/billing/billing-usage';
import { PORTFOLIO_CORPORATE_ACTION_SOURCES } from '@/lib/constants/portfolio';
import {
  PORTFOLIO_ANALYTICS_REBUILD_REASONS,
  recomputePortfolioAnalyticsForTouchedAccounts,
} from '@/lib/portfolio/portfolio-analytics-aggregate-rebuild';
import {
  PortfolioCorporateActionPersistenceError,
  createPrismaPortfolioCorporateAction,
  deletePrismaPortfolioCorporateAction,
  updatePrismaPortfolioCorporateAction,
} from '@/lib/portfolio/portfolio-corporate-action-repository';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { parsePortfolioCorporateActionFormData } from '@/lib/validation/portfolio-corporate-actions';

export type PortfolioCorporateActionFormState = {
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

const IDLE_STATE: PortfolioCorporateActionFormState = {
  message: null,
  status: 'idle',
};

/** Creates a split or reverse split in the current profile. */
export async function createPortfolioCorporateActionAction(
  previousState: PortfolioCorporateActionFormState = IDLE_STATE,
  formData: FormData,
): Promise<PortfolioCorporateActionFormState> {
  void previousState;
  return mutatePortfolioCorporateAction('create', formData);
}

/** Updates a split or reverse split in the current profile. */
export async function updatePortfolioCorporateActionAction(
  previousState: PortfolioCorporateActionFormState = IDLE_STATE,
  formData: FormData,
): Promise<PortfolioCorporateActionFormState> {
  void previousState;
  return mutatePortfolioCorporateAction('update', formData);
}

/** Deletes a split or reverse split after ownership and ledger checks. */
export async function deletePortfolioCorporateActionAction(
  previousState: PortfolioCorporateActionFormState = IDLE_STATE,
  formData: FormData,
): Promise<PortfolioCorporateActionFormState> {
  void previousState;
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = String(formData.get('accountId') ?? '');
  const actionId = String(formData.get('actionId') ?? '');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'deletePortfolioCorporateActionAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    scope: actionId,
  });
  if (!rateLimit.ok) return { message: rateLimit.message, status: 'error' };
  if (!accountId || !actionId) return invalidState();

  try {
    const deleted = await deletePrismaPortfolioCorporateAction({
      accountId,
      actionId,
      profileId: currentProfile.profile.id,
    });
    if (!deleted)
      return { message: 'Cette opération est introuvable.', status: 'error' };
    await refreshCorporateActionData(currentProfile.profile, accountId);
    return { message: 'Opération sur titres supprimée.', status: 'success' };
  } catch (error) {
    return persistenceErrorState(error);
  }
}

async function mutatePortfolioCorporateAction(
  mode: 'create' | 'update',
  formData: FormData,
): Promise<PortfolioCorporateActionFormState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const accountId = String(formData.get('accountId') ?? '');
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: `${mode}PortfolioCorporateActionAction`,
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    scope: accountId,
  });
  if (!rateLimit.ok) return { message: rateLimit.message, status: 'error' };
  const parsed = parsePortfolioCorporateActionFormData(formData);
  if (!parsed.success) {
    return {
      message:
        parsed.error.issues[0]?.message ?? 'Vérifiez les informations saisies.',
      status: 'error',
    };
  }
  const input = {
    cashInLieuAmount: parsed.data.cashInLieuAmount,
    description: parsed.data.description,
    effectiveAt: new Date(`${parsed.data.effectiveAt}T00:00:00.000Z`),
    externalId: null,
    intradayOrder: parsed.data.intradayOrder,
    kind: parsed.data.kind,
    portfolioAccountId: parsed.data.accountId,
    portfolioPositionId: parsed.data.positionId,
    profileId: currentProfile.profile.id,
    ratioDenominator: parsed.data.ratioDenominator,
    ratioNumerator: parsed.data.ratioNumerator,
    resultingQuantity: parsed.data.resultingQuantity,
    source: PORTFOLIO_CORPORATE_ACTION_SOURCES.manual,
  };

  try {
    const result = await withBillingQuotaLock(
      currentProfile.profile.id,
      async () => {
        if (mode === 'create') {
          const quota = await assertCanCreatePortfolioTransactions(
            currentProfile.profile.id,
            1,
          );
          if (!quota.ok) return quota;
          return createPrismaPortfolioCorporateAction(input);
        }
        if (!parsed.data.actionId) return null;
        return updatePrismaPortfolioCorporateAction(
          parsed.data.actionId,
          input,
        );
      },
    );
    if (result && 'ok' in result && result.ok === false) {
      return { message: result.message, status: 'error' };
    }
    if (!result)
      return { message: 'Cette opération est introuvable.', status: 'error' };
    await refreshCorporateActionData(
      currentProfile.profile,
      parsed.data.accountId,
    );
    return {
      message:
        mode === 'create'
          ? 'Opération sur titres ajoutée.'
          : 'Opération sur titres mise à jour.',
      status: 'success',
    };
  } catch (error) {
    return persistenceErrorState(error);
  }
}

async function refreshCorporateActionData(
  profile: Awaited<ReturnType<typeof requireCurrentProfile>>['profile'],
  accountId: string,
) {
  await recomputePortfolioAnalyticsForTouchedAccounts({
    accountIds: [accountId],
    profileId: profile.id,
    reason: PORTFOLIO_ANALYTICS_REBUILD_REASONS.mutation,
  });
  await invalidatePortfolioCachesForAccount({ accountId, profile });
}

function invalidState(): PortfolioCorporateActionFormState {
  return { message: 'La demande est invalide.', status: 'error' };
}

function persistenceErrorState(
  error: unknown,
): PortfolioCorporateActionFormState {
  if (error instanceof PortfolioCorporateActionPersistenceError) {
    return {
      message:
        error.code === 'INVALID_HISTORY'
          ? 'Cette modification rendrait une détention ultérieure négative.'
          : 'Cette opération sur titres est incompatible avec le compte ou la position.',
      status: 'error',
    };
  }
  throw error;
}
