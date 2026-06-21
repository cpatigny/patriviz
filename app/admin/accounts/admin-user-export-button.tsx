'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';

import { SensitiveActionDialog } from '@/components/security/sensitive-action-dialog';
import { clearSensitiveActionReturnFromUrl } from '@/components/security/sensitive-action-return';
import { ActionButton } from '@/components/ui/action';
import { assignBrowserLocation } from '@/lib/browser/browser-apis';

import { requestAdminUserManagementReauthAction } from './actions';

type AdminUserExportButtonProps = {
  buttonLabel?: string | undefined;
  errorLabel?: string | undefined;
  exportHref: string;
  reauthDescription?: ReactNode | undefined;
  sensitiveActionReturnPath: string;
  sensitiveActionReturnValue: string;
  sensitiveAuthExpiresAt?: string | null | undefined;
  sensitiveAuthReady: boolean;
  shouldAutoDownload?: boolean | undefined;
};

/**
 * Renders an admin download action behind the shared Google step-up flow.
 *
 * @param props Download URL, return marker, and current sensitive-auth state.
 * @returns Direct download link when verified, otherwise a reauth trigger.
 */
export function AdminUserExportButton({
  buttonLabel = 'Exporter les données',
  errorLabel = 'Export indisponible.',
  exportHref,
  reauthDescription = (
    <>
      Confirmez votre identité avant d&rsquo;exporter les données utilisateur.
    </>
  ),
  sensitiveActionReturnPath,
  sensitiveActionReturnValue,
  sensitiveAuthExpiresAt = null,
  sensitiveAuthReady,
  shouldAutoDownload = false,
}: AdminUserExportButtonProps) {
  const [requestedOpen, setRequestedOpen] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [sensitiveAuthInvalidated, setSensitiveAuthInvalidated] =
    useState(false);
  const effectiveSensitiveAuthReady =
    sensitiveAuthReady && !sensitiveAuthInvalidated;

  const requireFreshVerification = useCallback(() => {
    setSensitiveAuthInvalidated(true);
    setDownloadError(null);
    setRequestedOpen(true);
    clearSensitiveActionReturnFromUrl();
  }, []);

  const requestDownload = useCallback(async () => {
    setDownloadError(null);

    const response = await fetch(exportHref, {
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        requireFreshVerification();
        return;
      }

      setDownloadError(await getDownloadErrorMessage(response, errorLabel));
      return;
    }

    const payload = (await response.json()) as { url?: unknown };

    if (typeof payload.url !== 'string') {
      setDownloadError(`${errorLabel} Relancez le téléchargement.`);
      return;
    }

    setSensitiveAuthInvalidated(true);
    assignBrowserLocation(payload.url);
  }, [errorLabel, exportHref, requireFreshVerification]);

  useEffect(() => {
    if (!effectiveSensitiveAuthReady || !shouldAutoDownload) {
      return;
    }

    const requestAutoDownload = async () => {
      const response = await fetch(exportHref, {
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          requireFreshVerification();
          return;
        }

        setDownloadError(await getDownloadErrorMessage(response, errorLabel));
        return;
      }

      const payload = (await response.json()) as { url?: unknown };

      if (typeof payload.url !== 'string') {
        setDownloadError(`${errorLabel} Relancez le téléchargement.`);
        return;
      }

      setSensitiveAuthInvalidated(true);
      assignBrowserLocation(payload.url);
    };

    clearSensitiveActionReturnFromUrl();
    void requestAutoDownload();
  }, [
    effectiveSensitiveAuthReady,
    errorLabel,
    exportHref,
    requireFreshVerification,
    shouldAutoDownload,
  ]);

  const handleOpenChange = (open: boolean) => {
    setRequestedOpen(open);

    if (!open) {
      clearSensitiveActionReturnFromUrl();
    }
  };
  const handleVerificationExpired = useCallback(() => {
    clearSensitiveActionReturnFromUrl();
  }, []);

  if (effectiveSensitiveAuthReady) {
    return (
      <div className="space-y-2">
        <ActionButton
          onClick={() => void requestDownload()}
          type="button"
          variant="surface"
          size="compact"
          iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
        >
          {buttonLabel}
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
      isVerified={effectiveSensitiveAuthReady}
      verifiedExpiresAt={sensitiveAuthExpiresAt}
      onVerificationExpired={handleVerificationExpired}
      reauthAction={requestAdminUserManagementReauthAction}
      reauthReturnPath={sensitiveActionReturnPath}
      reauthReturnValue={sensitiveActionReturnValue}
      reauthDescription={reauthDescription}
      trigger={
        <ActionButton
          onClick={() => setRequestedOpen(true)}
          type="button"
          variant="surface"
          size="compact"
          iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
        >
          {buttonLabel}
        </ActionButton>
      }
    >
      {null}
    </SensitiveActionDialog>
  );
}

async function getDownloadErrorMessage(response: Response, errorLabel: string) {
  if (response.status === 429) {
    return `${errorLabel} Trop de tentatives. Réessayez plus tard.`;
  }

  try {
    const payload = (await response.json()) as { message?: unknown };

    if (typeof payload.message === 'string' && payload.message.trim()) {
      return `${errorLabel} ${payload.message}`;
    }
  } catch {
    return `${errorLabel} Relancez le téléchargement.`;
  }

  return `${errorLabel} Relancez le téléchargement.`;
}
