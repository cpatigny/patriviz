'use client';

import { useActionState } from 'react';
import { KeyRound } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import {
  SensitiveConfirmationField,
  SensitiveConfirmationSubmitButton,
} from '@/components/security/sensitive-confirmation';
import { ActionButton } from '@/components/ui/action';
import {
  AlertDialogCancelButton,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { StatusAlert } from '@/components/ui/status-alert';
import { Textarea } from '@/components/ui/textarea';
import { ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT } from '@/lib/constants/auth';
import { getAdminUserAccountRecoverySensitiveAction } from '@/lib/constants/sensitive-actions';

import { useAdminSensitiveActionDialogState } from './admin-sensitive-action-dialog-state';
import {
  recoverAccountAccessAction,
  requestAdminUserManagementReauthAction,
  type RecoverAccountAccessState,
} from './actions';

const INITIAL_RECOVER_ACCOUNT_ACCESS_STATE: RecoverAccountAccessState = {
  message: null,
  status: 'idle',
};
const ACCOUNT_RECOVERY_EVIDENCE_NOTE_MAX_LENGTH = 1_000;
const ACCOUNT_RECOVERY_EVIDENCE_NOTE_MIN_LENGTH = 12;

type AdminAccountRecoveryFormProps = {
  sensitiveAuthExpiresAt?: string | null | undefined;
  sensitiveAuthReady: boolean;
  sensitiveActionReturnPath?: string | undefined;
  sensitiveActionReturnValue?: string | undefined;
  shouldAutoOpen?: boolean | undefined;
  sourceUserEmail: string | null;
  sourceUserId: string;
};

/**
 * Renders the owner-only account recovery flow for paid users who lost access
 * to their authentication provider.
 *
 * @param props Source account identity and current sensitive-auth state.
 * @returns Guarded account recovery dialog.
 */
export function AdminAccountRecoveryForm({
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  shouldAutoOpen = false,
  sourceUserEmail,
  sourceUserId,
}: AdminAccountRecoveryFormProps) {
  const [state, formAction, pending] = useActionState(
    recoverAccountAccessAction,
    INITIAL_RECOVER_ACCOUNT_ACCESS_STATE,
  );
  const confirmationLabel = sourceUserEmail ?? sourceUserId;
  const {
    confirmationState,
    handleOpenChange,
    handleVerificationExpired,
    requestedOpen,
    setRequestedOpen,
  } = useAdminSensitiveActionDialogState({
    confirmationText: ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT,
    sensitiveAuthReady,
    shouldAutoOpen,
    state,
  });
  const reauthReturnValue =
    sensitiveActionReturnValue ??
    getAdminUserAccountRecoverySensitiveAction(sourceUserId);

  return (
    <SensitiveActionDialog
      open={requestedOpen}
      onOpenChange={handleOpenChange}
      isVerified={sensitiveAuthReady}
      verifiedExpiresAt={sensitiveAuthExpiresAt}
      onVerificationExpired={handleVerificationExpired}
      reauthAction={requestAdminUserManagementReauthAction}
      reauthReturnPath={sensitiveActionReturnPath}
      reauthReturnValue={reauthReturnValue}
      reauthDescription={
        <>
          Confirmez votre identité avant de transférer l’accès payant de{' '}
          <span className="font-medium text-zinc-200">{confirmationLabel}</span>
          .
        </>
      }
      trigger={
        <ActionButton
          onClick={() => setRequestedOpen(true)}
          type="button"
          variant="surface"
          size="compact"
          iconStart={<KeyRound aria-hidden="true" className="h-4 w-4" />}
        >
          Récupérer l’accès
        </ActionButton>
      }
    >
      <AlertDialogHeader>
        <AlertDialogTitle className="text-lg font-semibold text-white">
          Transférer l’accès payant ?
        </AlertDialogTitle>
        <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
          Le nouveau compte sera rattaché au profil patrimonial payant. Le
          compte source sera déplacé vers le profil vierge du nouveau compte,
          banni, et ses sessions seront fermées.
        </AlertDialogDescription>
      </AlertDialogHeader>

      {state.message ? (
        <StatusAlert
          className="mt-5 rounded-xl !px-3 !py-3"
          variant={state.status === 'success' ? 'success' : 'error'}
          description={state.message}
        />
      ) : null}

      <form action={formAction} className="mt-5 space-y-5">
        <input type="hidden" name="sourceUserId" value={sourceUserId} />

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor={`account-recovery-target-${sourceUserId}`}
          >
            ID utilisateur du nouveau compte
          </label>
          <Input
            autoFocus
            id={`account-recovery-target-${sourceUserId}`}
            name="targetUserId"
            placeholder="ID utilisateur, pas ID profil"
            required
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Copiez la valeur “ID utilisateur” depuis la fiche admin du nouveau
            compte. Le compte doit être standard, actif, vierge et sans
            abonnement local.
          </p>
        </div>

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-zinc-200"
            htmlFor={`account-recovery-evidence-${sourceUserId}`}
          >
            Note de preuve
          </label>
          <Textarea
            id={`account-recovery-evidence-${sourceUserId}`}
            maxLength={ACCOUNT_RECOVERY_EVIDENCE_NOTE_MAX_LENGTH}
            minLength={ACCOUNT_RECOVERY_EVIDENCE_NOTE_MIN_LENGTH}
            name="evidenceNote"
            placeholder="Facture Stripe, email de facturation, contexte vérifié..."
            required
          />
          <p className="text-xs leading-5 text-muted-foreground">
            Minimum {ACCOUNT_RECOVERY_EVIDENCE_NOTE_MIN_LENGTH} caractères.
          </p>
        </div>

        <SensitiveConfirmationField
          confirmationState={confirmationState}
          inputId={`account-recovery-confirmation-${sourceUserId}`}
          label={`Saisissez ${ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}`}
          text={ADMIN_USER_MANAGEMENT_CONFIRMATION_TEXT}
        />

        <AlertDialogFooter>
          <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
          <SensitiveConfirmationSubmitButton
            variant="primary"
            className="w-full sm:w-auto"
            confirmationState={confirmationState}
            pending={pending}
            iconStart={<KeyRound aria-hidden="true" className="h-4 w-4" />}
          >
            {pending ? 'Transfert...' : 'Transférer l’accès'}
          </SensitiveConfirmationSubmitButton>
        </AlertDialogFooter>
      </form>
    </SensitiveActionDialog>
  );
}
