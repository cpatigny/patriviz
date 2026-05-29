'use server';

import { refresh } from 'next/cache';

import {
  actionErrorState,
  actionSuccessState,
} from '@/lib/actions/action-state';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { recordCurrentAppLegalAcceptance } from '@/lib/legal/legal-acceptance-repository';
import { enforceCurrentProfileRateLimit } from '@/lib/rate-limit/actions';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

export type AcceptGlobalLegalDocumentsState = {
  acceptedError: string | null;
  message: string | null;
  status: 'error' | 'idle' | 'success';
};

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
  const currentProfile = await requireCurrentProfile();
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

  await recordCurrentAppLegalAcceptance({
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });

  refresh();

  return actionSuccessState({
    acceptedError: null,
    message: 'Documents légaux acceptés.',
  });
}
