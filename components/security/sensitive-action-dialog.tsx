'use client';

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';

import { ShieldCheck } from 'lucide-react';

import { ActionButton } from '@/components/ui/action';
import {
  AlertDialog,
  AlertDialogCancelButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  SENSITIVE_ACTION_QUERY_PARAM,
  SENSITIVE_ACTION_RETURN_TO_PARAM,
} from '@/lib/constants/sensitive-actions';

type SensitiveActionDialogProps = {
  children: ReactNode;
  isVerified: boolean;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  reauthAction: (formData: FormData) => Promise<void>;
  reauthButtonLabel?: string | undefined;
  reauthDescription: ReactNode;
  reauthReturnPath?: string | undefined;
  reauthReturnValue?: string | undefined;
  reauthTitle?: string | undefined;
  onVerificationExpired?: (() => void) | undefined;
  trigger: ReactNode;
  verifiedExpiresAt?: string | null | undefined;
};

/**
 * Shared two-step dialog for sensitive flows that first need a fresh Google
 * verification before rendering their final confirmation form.
 *
 * @param props Trigger, verification copy, and verified confirmation body.
 * @returns Dialog content that switches between verification and final action.
 */
export function SensitiveActionDialog({
  children,
  isVerified,
  onOpenChange,
  open,
  reauthAction,
  reauthButtonLabel = 'Vérifier avec Google',
  reauthDescription,
  reauthReturnPath,
  reauthReturnValue,
  reauthTitle = 'Vérification requise',
  onVerificationExpired,
  trigger,
  verifiedExpiresAt,
}: SensitiveActionDialogProps) {
  const [expiredVerifiedExpiresAt, setExpiredVerifiedExpiresAt] = useState<
    string | null
  >(null);
  const effectivelyVerified =
    isVerified &&
    (!verifiedExpiresAt || verifiedExpiresAt !== expiredVerifiedExpiresAt);

  const expireVerification = useCallback(() => {
    if (verifiedExpiresAt) {
      setExpiredVerifiedExpiresAt(verifiedExpiresAt);
    }

    onVerificationExpired?.();
  }, [onVerificationExpired, verifiedExpiresAt]);

  const hasVerificationExpired = () => {
    if (!verifiedExpiresAt) {
      return false;
    }

    const expiresAtMs = new Date(verifiedExpiresAt).getTime();

    return Number.isFinite(expiresAtMs) && expiresAtMs <= Date.now();
  };

  useEffect(() => {
    if (!isVerified || !verifiedExpiresAt) {
      return;
    }

    const expiresAtMs = new Date(verifiedExpiresAt).getTime();

    if (!Number.isFinite(expiresAtMs)) {
      return;
    }

    const expiresInMs = expiresAtMs - Date.now();

    const timeoutId = window.setTimeout(
      () => {
        expireVerification();
      },
      Math.max(expiresInMs, 0),
    );

    return () => window.clearTimeout(timeoutId);
  }, [expireVerification, isVerified, verifiedExpiresAt]);

  const handleVerifiedSubmitCapture = (event: FormEvent<HTMLDivElement>) => {
    if (!effectivelyVerified || !hasVerificationExpired()) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    expireVerification();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger}

      <AlertDialogContent>
        {effectivelyVerified ? (
          <div onSubmitCapture={handleVerifiedSubmitCapture}>{children}</div>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle className="text-lg font-semibold text-white">
                {reauthTitle}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
                {reauthDescription}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <form action={reauthAction} className="space-y-5 pt-3">
              {reauthReturnValue ? (
                <input
                  type="hidden"
                  name={SENSITIVE_ACTION_QUERY_PARAM}
                  value={reauthReturnValue}
                />
              ) : null}
              {reauthReturnPath ? (
                <input
                  type="hidden"
                  name={SENSITIVE_ACTION_RETURN_TO_PARAM}
                  value={reauthReturnPath}
                />
              ) : null}

              <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-zinc-300">
                Cette vérification ouvre Google puis vous ramène sur Patriviz.
                Elle reste valable quelques minutes.
              </div>

              <AlertDialogFooter>
                <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
                <ActionButton
                  type="submit"
                  variant="surface"
                  className="w-full sm:w-auto"
                  iconStart={
                    <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                  }
                >
                  {reauthButtonLabel}
                </ActionButton>
              </AlertDialogFooter>
            </form>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
