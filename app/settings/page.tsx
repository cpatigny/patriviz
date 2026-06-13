import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink } from '@/components/ui/action';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { isAdminRole } from '@/lib/auth/admin';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  findSensitiveAuthReadinessByUserId,
  type SensitiveAuthReadiness,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  normalizeSensitiveActionReturnValue,
  SETTINGS_DATA_EXPORT_SENSITIVE_ACTION,
} from '@/lib/constants/sensitive-actions';

import {
  SettingsAdminSection,
  SettingsApplicationSection,
  SettingsBillingSection,
  SettingsDataExportSection,
  SettingsDisplayNameSection,
  SettingsIdentitySection,
  SettingsSensitiveZoneSection,
  SettingsTaxSection,
} from './settings-page-sections';

export const metadata: Metadata = {
  title: 'Compte',
  robots: {
    index: false,
    follow: false,
  },
};

type SettingsPageProps = {
  searchParams?: Promise<{
    sensitiveAction?: string | string[];
  }>;
};

/**
 * Renders user-facing account and session settings for the authenticated user.
 */
export default async function SettingsPage({
  searchParams = Promise.resolve({}),
}: SettingsPageProps) {
  const [{ sensitiveAction }, user, currentProfile] = await Promise.all([
    searchParams,
    getAuthenticatedAppUser(),
    requireCurrentProfile(),
  ]);
  const requestedSensitiveAction = normalizeSensitiveActionReturnValue(
    getFirstSearchParamValue(sensitiveAction),
  );
  const [accountDeletionReadiness, dataExportReadiness] = await Promise.all([
    findSensitiveAuthReadinessByUserId({
      purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
      userId: currentProfile.userId,
    }),
    findSensitiveAuthReadinessByUserId({
      purpose: SENSITIVE_AUTH_PURPOSES.dataExport,
      userId: currentProfile.userId,
    }),
  ]);
  const accountDeletionReauthExpiresAt =
    accountDeletionReadiness?.expiresAt ?? null;
  const dataExportReauthExpiresAt = dataExportReadiness?.expiresAt ?? null;
  const displayName = currentProfile.profile.displayName ?? user.name;

  return (
    <AppShell user={user}>
      <AppPage className="max-w-4xl">
        <header className="border-b border-border pb-6">
          <div className="max-w-3xl space-y-4">
            <ActionLink
              href={APP_ROUTES.dashboard}
              variant="subtle"
              size="compact"
              iconStart={
                <ArrowLeft
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                />
              }
            >
              Retour au tableau de bord
            </ActionLink>
            <div className="space-y-2">
              <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Paramètres
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Compte
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Consultez les informations de votre compte Patriviz et les accès
              disponibles.
            </p>
          </div>
        </header>

        <section className="flex flex-col gap-4">
          <SettingsIdentitySection
            displayName={displayName}
            email={user.email}
            role={user.role}
          />

          <SettingsDisplayNameSection
            fallbackName={user.name}
            initialDisplayName={currentProfile.profile.displayName}
          />

          <SettingsBillingSection />

          <SettingsApplicationSection />

          <SettingsTaxSection profile={currentProfile.profile} />

          {isAdminRole(user.role) ? <SettingsAdminSection /> : null}

          <SettingsDataExportSection
            sensitiveAuthExpiresAt={formatSensitiveAuthExpiresAt(
              dataExportReadiness,
              dataExportReauthExpiresAt,
            )}
            sensitiveAuthReady={Boolean(dataExportReadiness)}
            shouldAutoDownload={
              requestedSensitiveAction === SETTINGS_DATA_EXPORT_SENSITIVE_ACTION
            }
          />

          <SettingsSensitiveZoneSection
            reauthExpiresAt={formatSensitiveAuthExpiresAt(
              accountDeletionReadiness,
              accountDeletionReauthExpiresAt,
            )}
            requestedSensitiveAction={requestedSensitiveAction}
          />
        </section>
      </AppPage>
    </AppShell>
  );
}

function getFirstSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

function formatSensitiveAuthExpiresAt(
  readiness: SensitiveAuthReadiness | null,
  expiresAt: Date | null,
) {
  return readiness && expiresAt ? expiresAt.toISOString() : null;
}
