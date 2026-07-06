'use server';

import { refresh } from 'next/cache';
import { headers } from 'next/headers';

import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  recordCurrentAppLegalAcceptance,
  recordCurrentCheckoutLegalAcceptance,
} from '@/lib/legal/legal-acceptance-repository';
import { createLegalAcceptanceRequestEvidence } from '@/lib/legal/legal-acceptance-evidence';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

export type AcceptLegalDocumentsState = {
  acceptedError: string | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

export type AcceptGlobalLegalDocumentsState = AcceptLegalDocumentsState;

export type AcceptSubscriptionLegalDocumentsState = AcceptLegalDocumentsState;

export type AcceptCombinedLegalDocumentsState = AcceptLegalDocumentsState;

/**
 * Records the current app-wide legal documents accepted by the authenticated
 * user before allowing access to protected Patriviz pages.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns User-facing form state when acceptance cannot be recorded.
 */
export async function acceptGlobalLegalDocumentsAction(
  _previousState: AcceptGlobalLegalDocumentsState,
  formData: FormData,
): Promise<AcceptGlobalLegalDocumentsState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: false,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'acceptGlobalLegalDocumentsAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      acceptedError: null,
      message: rateLimit.message,
    });
  }

  if (formData.get('acceptedGlobalLegalDocuments') !== 'on') {
    return actionErrorState({
      acceptedError:
        'Cochez la case pour confirmer votre acceptation des documents.',
      message: 'Acceptation requise pour accéder à Patriviz.',
    });
  }

  const requestEvidence = createLegalAcceptanceRequestEvidence(await headers());

  await recordCurrentAppLegalAcceptance({
    ...requestEvidence,
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });

  refresh();

  return actionSuccessState({
    acceptedError: null,
    message: 'Documents légaux acceptés.',
  });
}

/**
 * Records the current paid subscription legal documents accepted by the
 * authenticated user before allowing paid-account access to protected pages.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns User-facing form state when acceptance cannot be recorded.
 */
export async function acceptSubscriptionLegalDocumentsAction(
  _previousState: AcceptSubscriptionLegalDocumentsState,
  formData: FormData,
): Promise<AcceptSubscriptionLegalDocumentsState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: false,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'acceptSubscriptionLegalDocumentsAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      acceptedError: null,
      message: rateLimit.message,
    });
  }

  if (formData.get('acceptedSubscriptionLegalDocuments') !== 'on') {
    return actionErrorState({
      acceptedError:
        "Cochez la case pour confirmer votre acceptation des conditions d'abonnement.",
      message: 'Acceptation requise pour accéder à votre abonnement Patriviz.',
    });
  }

  const requestEvidence = createLegalAcceptanceRequestEvidence(await headers());

  await recordCurrentCheckoutLegalAcceptance({
    ...requestEvidence,
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });

  refresh();

  return actionSuccessState({
    acceptedError: null,
    message: "Conditions d'abonnement acceptées.",
  });
}

/**
 * Records both app-wide and paid subscription legal acceptances from one
 * explicit confirmation when a paid user has both scopes pending.
 *
 * @param _previousState Previous form state returned by the server action.
 * @param formData Raw browser form payload.
 * @returns User-facing form state when acceptance cannot be recorded.
 */
export async function acceptCombinedLegalDocumentsAction(
  _previousState: AcceptCombinedLegalDocumentsState,
  formData: FormData,
): Promise<AcceptCombinedLegalDocumentsState> {
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: false,
  });
  const rateLimit = await enforceCurrentProfileRateLimit({
    action: 'acceptCombinedLegalDocumentsAction',
    currentProfile,
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
  });

  if (!rateLimit.ok) {
    return actionErrorState({
      acceptedError: null,
      message: rateLimit.message,
    });
  }

  if (formData.get('acceptedCombinedLegalDocuments') !== 'on') {
    return actionErrorState({
      acceptedError:
        'Cochez la case pour confirmer votre acceptation des documents.',
      message: 'Acceptation requise pour accéder à Patriviz.',
    });
  }

  const requestEvidence = createLegalAcceptanceRequestEvidence(await headers());
  const legalAcceptanceInput = {
    ...requestEvidence,
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  };

  await recordCurrentAppLegalAcceptance(legalAcceptanceInput);
  await recordCurrentCheckoutLegalAcceptance(legalAcceptanceInput);

  refresh();

  return actionSuccessState({
    acceptedError: null,
    message: 'Documents légaux acceptés.',
  });
}
