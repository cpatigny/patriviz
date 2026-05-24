'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import { clearSensitiveActionReturnFromUrl } from '@/components/security/sensitive-action-return';
import { ActionButton, ActionLink } from '@/components/ui/action';
import {
  AlertDialogCancelButton,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

import { requestAdminUserManagementReauthAction } from './actions';

type AdminUserExportButtonProps = {
  exportHref: string;
  sensitiveActionReturnPath: string;
  sensitiveActionReturnValue: string;
  sensitiveAuthExpiresAt?: string | null | undefined;
  sensitiveAuthReady: boolean;
  shouldAutoDownload?: boolean | undefined;
};

/**
 * Renders the admin data export action behind the shared Google step-up flow.
 *
 * @param props Export URL, return marker, and current sensitive-auth state.
 * @returns Direct download link when verified, otherwise a reauth trigger.
 */
export function AdminUserExportButton({
  exportHref,
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  shouldAutoDownload = false,
}: AdminUserExportButtonProps) {
  const [requestedOpen, setRequestedOpen] = useState(false);

  useEffect(() => {
    if (!sensitiveAuthReady || !shouldAutoDownload) {
      return;
    }

    clearSensitiveActionReturnFromUrl();
    window.location.assign(exportHref);
  }, [exportHref, sensitiveAuthReady, shouldAutoDownload]);

  const handleOpenChange = (open: boolean) => {
    setRequestedOpen(open);

    if (!open) {
      clearSensitiveActionReturnFromUrl();
    }
  };
  const handleVerificationExpired = useCallback(() => {
    clearSensitiveActionReturnFromUrl();
  }, []);

  if (sensitiveAuthReady) {
    return (
      <ActionLink
        href={exportHref}
        download
        variant="surface"
        size="compact"
        iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
      >
        Exporter les donn&eacute;es
      </ActionLink>
    );
  }

  return (
    <SensitiveActionDialog
      open={requestedOpen}
      onOpenChange={handleOpenChange}
      isVerified={sensitiveAuthReady}
      verifiedExpiresAt={sensitiveAuthExpiresAt}
      onVerificationExpired={handleVerificationExpired}
      reauthAction={requestAdminUserManagementReauthAction}
      reauthReturnPath={sensitiveActionReturnPath}
      reauthReturnValue={sensitiveActionReturnValue}
      reauthDescription={
        <>
          Confirmez votre identit&eacute; avant d&rsquo;exporter les
          donn&eacute;es utilisateur.
        </>
      }
      trigger={
        <ActionButton
          onClick={() => setRequestedOpen(true)}
          type="button"
          variant="surface"
          size="compact"
          iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
        >
          Exporter les donn&eacute;es
        </ActionButton>
      }
    >
      <AlertDialogHeader>
        <AlertDialogTitle className="text-lg font-semibold text-white">
          Export pr&ecirc;t
        </AlertDialogTitle>
        <AlertDialogDescription className="text-sm leading-6 text-zinc-400">
          Votre v&eacute;rification est active. Lancez le
          t&eacute;l&eacute;chargement depuis cette session.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter className="mt-5">
        <AlertDialogCancelButton>Annuler</AlertDialogCancelButton>
        <ActionLink
          href={exportHref}
          download
          variant="surface"
          size="compact"
          iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
        >
          T&eacute;l&eacute;charger l&rsquo;export
        </ActionLink>
      </AlertDialogFooter>
    </SensitiveActionDialog>
  );
}
