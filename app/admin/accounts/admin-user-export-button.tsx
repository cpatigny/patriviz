'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import { clearSensitiveActionReturnFromUrl } from '@/components/security/sensitive-action-return';
import { ActionButton, ActionLink } from '@/components/ui/action';
import { assignBrowserLocation } from '@/lib/browser/browser-apis';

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
    assignBrowserLocation(exportHref);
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
      {null}
    </SensitiveActionDialog>
  );
}
