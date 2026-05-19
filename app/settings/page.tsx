import type { Metadata } from 'next';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionArrowLink, ActionLink } from '@/components/ui/action';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { findAccountDeletionReadinessByUserId } from '@/lib/auth/account-deletion-repository';
import {
  getSensitiveAuthExpiresAt,
  isSensitiveAuthRecent,
} from '@/lib/auth/account-deletion-policy';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { isAdminRole } from '@/lib/auth/admin';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import { normalizeSensitiveActionReturnValue } from '@/lib/constants/sensitive-actions';

import { AccountDeletionSection } from './account-deletion-section';
import { ProfileDisplayNameForm } from './profile-display-name-form';
import { ProfileTaxSettingsForm } from './profile-tax-settings-form';

type SettingsIdentityCard = {
  description: string;
  icon: typeof UserRound;
  label: string;
  value: string;
};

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
    Array.isArray(sensitiveAction)
      ? (sensitiveAction[0] ?? null)
      : (sensitiveAction ?? null),
  );
  const accountDeletionReadiness = await findAccountDeletionReadinessByUserId(
    currentProfile.userId,
  );
  const accountDeletionReauthExpiresAt = getSensitiveAuthExpiresAt(
    accountDeletionReadiness?.lastSensitiveAuthAt,
  );
  const displayName = currentProfile.profile.displayName ?? user.name;
  const identityCards: SettingsIdentityCard[] = [
    {
      description: 'Nom utilisé dans Patriviz.',
      icon: UserRound,
      label: 'Nom',
      value: displayName ?? 'Non renseigné',
    },
    {
      description: 'Adresse associée à votre compte.',
      icon: Mail,
      label: 'E-mail',
      value: user.email,
    },
    {
      description: 'Niveau d’accès disponible sur Patriviz.',
      icon: ShieldCheck,
      label: 'Rôle',
      value: USER_ROLE_LABELS[user.role],
    },
  ];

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
          <Card>
            <CardHeader
              layout="split"
              className="border-b border-border px-6 py-6"
            >
              <div className="space-y-3">
                <CardLabel>Identité</CardLabel>
                <div className="space-y-2">
                  <CardTitle size="xl">Informations du compte</CardTitle>
                  <CardDescription className="max-w-2xl">
                    Ces informations permettent d’identifier votre espace et les
                    fonctionnalités auxquelles vous avez accès.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <div className="grid gap-0 divide-y divide-border">
              {identityCards.map(
                ({ description, icon: Icon, label, value }) => (
                  <article
                    key={label}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-5 transition-colors hover:bg-muted"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                        <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">
                          {label}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {description}
                        </p>
                      </div>
                    </div>
                    <p className="max-w-[14rem] text-right text-sm font-medium text-white sm:max-w-[20rem]">
                      {value}
                    </p>
                  </article>
                ),
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              layout="split"
              className="border-b border-border px-6 py-6"
            >
              <div className="space-y-3">
                <CardLabel>Profil</CardLabel>
                <div className="space-y-2">
                  <CardTitle size="xl">Nom dans Patriviz</CardTitle>
                  <CardDescription className="max-w-2xl">
                    Choisissez le nom affiché dans Patriviz sans modifier votre
                    compte Google.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <div className="px-6 py-6">
              <ProfileDisplayNameForm
                fallbackName={user.name}
                initialDisplayName={currentProfile.profile.displayName}
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              layout="split"
              className="border-b border-border px-6 py-6"
            >
              <div className="space-y-3">
                <CardLabel>Fiscalité</CardLabel>
                <div className="space-y-2">
                  <CardTitle size="xl">Paramètres fiscaux</CardTitle>
                  <CardDescription className="max-w-2xl">
                    Ces paramètres améliorent les estimations fiscales affichées
                    dans le patrimoine et les comptes.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <div className="px-6 py-6">
              <ProfileTaxSettingsForm
                taxCapitalLossCarryforwardAmount={
                  currentProfile.profile.taxCapitalLossCarryforwardAmount
                }
                taxCapitalLossCarryforwards={
                  currentProfile.profile.taxCapitalLossCarryforwards
                }
                taxCapitalLossCarryforwardTaxYear={
                  currentProfile.profile.taxCapitalLossCarryforwardTaxYear
                }
                taxHouseholdStatus={currentProfile.profile.taxHouseholdStatus}
                taxMarginalIncomeRate={
                  currentProfile.profile.taxMarginalIncomeRate
                }
              />
            </div>
          </Card>

          {isAdminRole(user.role) ? (
            <Card className="px-6 py-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <CardLabel>Administration</CardLabel>
                  <CardTitle size="lg">Ouvrir l’administration</CardTitle>
                  <CardDescription>
                    Gérez les utilisateurs autorisés et les informations
                    techniques réservées aux administrateurs.
                  </CardDescription>
                </div>
                <ActionArrowLink href={APP_ROUTES.admin}>
                  Ouvrir l’administration
                </ActionArrowLink>
              </div>
            </Card>
          ) : null}

          <Card className="px-6 py-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <CardLabel>Données</CardLabel>
                <CardTitle size="lg">Exporter mes données</CardTitle>
                <CardDescription>
                  Téléchargez une archive JSON contenant les informations de
                  votre compte, vos paramètres fiscaux et les données de
                  portefeuille saisies dans Patriviz.
                </CardDescription>
              </div>
              <ActionLink
                href={APP_ROUTES.settingsDataExport}
                iconStart={<Download aria-hidden="true" className="h-4 w-4" />}
                download
              >
                Télécharger mes données
              </ActionLink>
            </div>
          </Card>

          <Card
            id="zone-sensible"
            className="scroll-mt-8 border-red-500/50 bg-card px-6 py-6"
          >
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="text-app-danger-text flex items-center gap-2">
                  <AlertTriangle aria-hidden="true" className="h-4 w-4" />
                  <CardTitle size="default" className="text-app-danger-text">
                    Zone sensible
                  </CardTitle>
                </div>
                <CardDescription className="max-w-2xl text-zinc-300">
                  Actions irréversibles sur votre compte.
                </CardDescription>
              </div>

              <AccountDeletionSection
                reauthExpiresAt={
                  accountDeletionReauthExpiresAt &&
                  isSensitiveAuthRecent(
                    accountDeletionReadiness?.lastSensitiveAuthAt,
                  )
                    ? accountDeletionReauthExpiresAt.toISOString()
                    : null
                }
                requestedSensitiveAction={requestedSensitiveAction}
              />
            </div>
          </Card>
        </section>
      </AppPage>
    </AppShell>
  );
}
