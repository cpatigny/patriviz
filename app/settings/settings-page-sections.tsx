/**
 * @fileoverview Presentational sections used by the account settings page.
 */

import {
  AlertTriangle,
  CreditCard,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

import { ActionArrowLink, ActionLink } from '@/components/ui/action';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { USER_ROLE_LABELS } from '@/lib/constants/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { ProfileSummary, UserRole } from '@/lib/types/auth';

import { AccountDeletionSection } from './account-deletion-section';
import { DataExportButton } from './data-export-button';
import { ProfileDisplayNameForm } from './profile-display-name-form';
import { ProfileTaxSettingsForm } from './profile-tax-settings-form';
import { SettingsAppInstallPanel } from './settings-app-install-panel';

type SettingsIdentityCard = {
  description: string;
  icon: typeof UserRound;
  label: string;
  value: string;
};

/**
 * Renders account identity rows for the settings page.
 *
 * @param props User-facing identity values.
 * @returns Account identity settings card.
 */
export function SettingsIdentitySection({
  displayName,
  email,
  role,
}: {
  displayName: string | null;
  email: string;
  role: UserRole;
}) {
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
      value: email,
    },
    {
      description: 'Niveau d’accès disponible sur Patriviz.',
      icon: ShieldCheck,
      label: 'Rôle',
      value: USER_ROLE_LABELS[role],
    },
  ];

  return (
    <Card>
      <CardHeader layout="split" className="border-b border-border px-6 py-6">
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
        {identityCards.map(({ description, icon: Icon, label, value }) => (
          <article
            key={label}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-5 transition-colors hover:bg-muted"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                <Icon aria-hidden="true" className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">{label}</p>
                <p className="text-muted-foreground text-sm">{description}</p>
              </div>
            </div>
            <p className="max-w-[14rem] text-right text-sm font-medium text-white sm:max-w-[20rem]">
              {value}
            </p>
          </article>
        ))}
      </div>
    </Card>
  );
}

/**
 * Renders editable display-name settings.
 *
 * @param props Current profile display-name values.
 * @returns Display-name settings card.
 */
export function SettingsDisplayNameSection({
  fallbackName,
  initialDisplayName,
}: {
  fallbackName: string | null;
  initialDisplayName: string | null;
}) {
  return (
    <Card>
      <CardHeader layout="split" className="border-b border-border px-6 py-6">
        <div className="space-y-3">
          <CardLabel>Profil</CardLabel>
          <div className="space-y-2">
            <CardTitle size="xl">Nom dans Patriviz</CardTitle>
            <CardDescription className="max-w-2xl">
              Choisissez le nom affiché dans Patriviz sans modifier votre compte
              Google.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <div className="px-6 py-6">
        <ProfileDisplayNameForm
          fallbackName={fallbackName}
          initialDisplayName={initialDisplayName}
        />
      </div>
    </Card>
  );
}

/**
 * Renders fiscal profile settings used by tax estimates.
 *
 * @param props Current profile tax settings.
 * @returns Fiscal settings card.
 */
export function SettingsTaxSection({ profile }: { profile: ProfileSummary }) {
  return (
    <Card>
      <CardHeader layout="split" className="border-b border-border px-6 py-6">
        <div className="space-y-3">
          <CardLabel>Fiscalité</CardLabel>
          <div className="space-y-2">
            <CardTitle size="xl">Paramètres fiscaux</CardTitle>
            <CardDescription className="max-w-2xl">
              Ces paramètres améliorent les estimations fiscales affichées dans
              le patrimoine et les comptes.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <div className="px-6 py-6">
        <ProfileTaxSettingsForm
          taxCapitalLossCarryforwardAmount={
            profile.taxCapitalLossCarryforwardAmount
          }
          taxCapitalLossCarryforwards={profile.taxCapitalLossCarryforwards}
          taxCapitalLossCarryforwardTaxYear={
            profile.taxCapitalLossCarryforwardTaxYear
          }
          taxHouseholdStatus={profile.taxHouseholdStatus}
          taxMarginalIncomeRate={profile.taxMarginalIncomeRate}
        />
      </div>
    </Card>
  );
}

/**
 * Renders the admin entry point for privileged users.
 *
 * @returns Administration settings card.
 */
export function SettingsAdminSection() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <CardLabel>Administration</CardLabel>
          <CardTitle size="lg">Ouvrir l’administration</CardTitle>
          <CardDescription>
            Gérez les utilisateurs autorisés et les informations techniques
            réservées aux administrateurs.
          </CardDescription>
        </div>
        <ActionArrowLink href={APP_ROUTES.admin}>
          Ouvrir l’administration
        </ActionArrowLink>
      </div>
    </Card>
  );
}

/**
 * Renders the personal data export entry point.
 *
 * @param props Sensitive-action reauthentication state.
 * @returns Data export settings card.
 */
export function SettingsDataExportSection({
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
  shouldAutoDownload,
}: {
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
  shouldAutoDownload: boolean;
}) {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <CardLabel>Données</CardLabel>
          <CardTitle size="lg">Exporter mes données</CardTitle>
          <CardDescription>
            Téléchargez une archive JSON contenant les informations de votre
            compte, vos paramètres fiscaux et les données de portefeuille
            saisies dans Patriviz.
          </CardDescription>
        </div>
        <DataExportButton
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
          shouldAutoDownload={shouldAutoDownload}
        />
      </div>
    </Card>
  );
}

/**
 * Renders the billing settings entry point.
 *
 * @returns Billing settings card.
 */
export function SettingsBillingSection() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <CardLabel>Abonnement</CardLabel>
          <CardTitle size="lg">Abonnement Patriviz</CardTitle>
          <CardDescription>
            Consultez votre plan, vos limites et les actions de paiement Stripe.
          </CardDescription>
        </div>
        <ActionLink
          href={APP_ROUTES.settingsBilling}
          iconStart={<CreditCard aria-hidden="true" className="h-4 w-4" />}
        >
          Voir mon abonnement et mes quotas
        </ActionLink>
      </div>
    </Card>
  );
}

/**
 * Renders the app installation guidance for supported devices and browsers.
 *
 * @returns Application installation settings card.
 */
export function SettingsApplicationSection() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <CardLabel>Application</CardLabel>
          <CardTitle size="lg">Ouvrir Patriviz comme une application</CardTitle>
          <CardDescription>
            Retrouvez Patriviz plus facilement depuis votre écran d’accueil ou
            votre bureau.
          </CardDescription>
        </div>
        <SettingsAppInstallPanel />
      </div>
    </Card>
  );
}

/**
 * Renders destructive account actions.
 *
 * @param props Sensitive-action reauthentication state.
 * @returns Sensitive settings card.
 */
export function SettingsSensitiveZoneSection({
  reauthExpiresAt,
  requestedSensitiveAction,
}: {
  reauthExpiresAt: string | null;
  requestedSensitiveAction: string | null;
}) {
  return (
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
          reauthExpiresAt={reauthExpiresAt}
          requestedSensitiveAction={requestedSensitiveAction}
        />
      </div>
    </Card>
  );
}
