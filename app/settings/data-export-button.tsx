'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import { clearSensitiveActionReturnFromUrl } from '@/components/security/sensitive-action-return';
import { ActionButton } from '@/components/ui/action';
import { assignBrowserLocation } from '@/lib/browser/browser-apis';
import { APP_ROUTES } from '@/lib/constants/routes';
import { SETTINGS_DATA_EXPORT_SENSITIVE_ACTION } from '@/lib/constants/sensitive-actions';

import { requestDataExportReauthAction } from './actions';

type DataExportButtonProps = {
  sensitiveAuthExpiresAt?: string | null | undefined;
  sensitiveAuthReady: boolean;
  shouldAutoDownload?: boolean | undefined;
};

/**
 * Renders the personal data export action behind the shared Google step-up flow.
 *
 * @param props Current data-export sensitive-auth state.
 * @returns Download trigger when verified, otherwise a reauth trigger.
 */
export function DataExportButton({
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  shouldAutoDownload = false,
}: DataExportButtonProps) {
  const [requestedOpen, setRequestedOpen] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const requestDownload = useCallback(async () => {
    setDownloadError(null);

    const response = await fetch(APP_ROUTES.settingsDataExport, {
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });

    if (!response.ok) {
      setDownloadError(
        'Export indisponible. Confirmez de nouveau votre identite.',
      );
      return;
    }

    const payload = (await response.json()) as { url?: unknown };

    if (typeof payload.url !== 'string') {
      setDownloadError('Export indisponible. Relancez le telechargement.');
      return;
    }

    assignBrowserLocation(payload.url);
  }, []);

  useEffect(() => {
    if (!sensitiveAuthReady || !shouldAutoDownload) {
      return;
    }

    const requestAutoDownload = async () => {
      const response = await fetch(APP_ROUTES.settingsDataExport, {
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      });

      if (!response.ok) {
        setDownloadError(
          'Export indisponible. Confirmez de nouveau votre identite.',
        );
        return;
      }

      const payload = (await response.json()) as { url?: unknown };

      if (typeof payload.url !== 'string') {
        setDownloadError('Export indisponible. Relancez le telechargement.');
        return;
      }

      assignBrowserLocation(payload.url);
    };

    clearSensitiveActionReturnFromUrl();
    void requestAutoDownload();
  }, [sensitiveAuthReady, shouldAutoDownload]);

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
      <div className="space-y-2">
        <ActionButton
          onClick={() => void requestDownload()}
          type="button"
          iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
        >
          T&eacute;l&eacute;charger mes donn&eacute;es
        </ActionButton>
        {downloadError ? (
          <p className="text-app-danger-text text-sm" role="alert">
            {downloadError}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <SensitiveActionDialog
      open={requestedOpen}
      onOpenChange={handleOpenChange}
      isVerified={sensitiveAuthReady}
      verifiedExpiresAt={sensitiveAuthExpiresAt}
      onVerificationExpired={handleVerificationExpired}
      reauthAction={requestDataExportReauthAction}
      reauthReturnPath={APP_ROUTES.settings}
      reauthReturnValue={SETTINGS_DATA_EXPORT_SENSITIVE_ACTION}
      reauthDescription={
        <>
          Confirmez votre identit&eacute; avant de t&eacute;l&eacute;charger vos
          donn&eacute;es personnelles.
        </>
      }
      trigger={
        <ActionButton
          onClick={() => setRequestedOpen(true)}
          type="button"
          iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
        >
          T&eacute;l&eacute;charger mes donn&eacute;es
        </ActionButton>
      }
    >
      {null}
    </SensitiveActionDialog>
  );
}
