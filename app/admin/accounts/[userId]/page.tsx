import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import {
  Database,
  FileCheck2,
  FileWarning,
  KeyRound,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AdminTableCard } from '@/components/admin/admin-table-card';
import { AdminWithdrawalsList } from '@/components/admin/admin-withdrawals-list';
import { listAdminWithdrawals } from '@/lib/billing/admin-withdrawal-repository';
import { getAdminWithdrawalsHref } from '@/lib/billing/admin-withdrawal-presentation';
import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink, BackLink } from '@/components/ui/action';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { CardDescription, CardTitle } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
import {
  findAdminAccountDetailById,
  type AdminAccountDetail,
} from '@/lib/auth/accounts-admin-repository';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import {
  findSensitiveAuthReadinessByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import {
  USER_ROLES,
  USER_ROLE_LABELS,
  USER_STATUS_LABELS,
  USER_STATUSES,
} from '@/lib/constants/auth';
import {
  APP_ROUTES,
  getAdminAccountExportRoute,
  getAdminAccountLegalAcceptanceProofRoute,
  getAdminAccountRoute,
} from '@/lib/constants/routes';
import {
  getAdminUserDeletionSensitiveAction,
  getAdminUserAccountRecoverySensitiveAction,
  getAdminUserExportSensitiveAction,
  getAdminUserForceSignOutSensitiveAction,
  getAdminUserFreeSubscriptionSensitiveAction,
  getAdminUserTemporaryTrialSensitiveAction,
  getAdminUserLegalAcceptanceProofSensitiveAction,
  getAdminUserRoleSensitiveAction,
  getAdminUserStatusSensitiveAction,
  normalizeSensitiveActionReturnValue,
} from '@/lib/constants/sensitive-actions';
import {
  BILLING_PLAN_LABELS,
  isPaidBillingPlan,
} from '@/lib/billing/billing-plans';
import {
  ADMIN_BILLING_OPERATION_ACTION_LABELS,
  ADMIN_BILLING_OPERATION_REASON_LABELS,
  ADMIN_BILLING_OPERATION_REFUND_POLICY_LABELS,
  ADMIN_BILLING_OPERATION_STATUS_LABELS,
} from '@/lib/constants/admin-billing';

import { AdminFreeSubscriptionForm } from '../admin-free-subscription-form';
import { AdminTemporaryTrialForm } from '../admin-temporary-trial-form';
import { AdminAccountRecoveryForm } from '../admin-account-recovery-form';
import { AdminUserDeleteForm } from '../admin-user-delete-form';
import { AdminUserExportButton } from '../admin-user-export-button';
import { AdminUserForceSignOutForm } from '../admin-user-force-sign-out-form';
import { AdminUserRoleForm } from '../admin-user-role-form';
import { AdminUserStatusForm } from '../admin-user-status-form';
import { AdminCopyIdentifierButton } from './admin-copy-identifier-button';

type AdminAccountDetailPageProps = {
  params: Promise<{
    userId: string;
  }>;
  searchParams?: Promise<{
    sensitiveAction?: string | string[];
  }>;
};

export const metadata: Metadata = {
  title: 'Détail utilisateur',
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Admin read-only user detail page for support and privacy operations.
 */
export default async function AdminAccountDetailPage({
  params,
  searchParams = Promise.resolve({}),
}: AdminAccountDetailPageProps) {
  const [{ userId }, { sensitiveAction }, adminUser, currentProfile] =
    await Promise.all([
      params,
      searchParams,
      requireAuthenticatedAdminAppUser(),
      requireCurrentProfile(),
    ]);
  const [account, sensitiveAuthReadiness] = await Promise.all([
    findAdminAccountDetailById(userId),
    findSensitiveAuthReadinessByUserId({
      purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
      userId: currentProfile.userId,
    }),
  ]);
  const requestedSensitiveAction = normalizeSensitiveActionReturnValue(
    normalizeSearchParamValue(sensitiveAction),
  );
  const sensitiveAuthContext = getSensitiveAuthContext(sensitiveAuthReadiness);

  if (!account) {
    notFound();
  }
  const withdrawalScope = { userId: account.id, profileId: account.profile.id };
  const withdrawals = await listAdminWithdrawals({
    ...withdrawalScope,
    limit: 5,
  });

  return (
    <AppShell user={adminUser}>
      <AppPage>
        <BackLink href={APP_ROUTES.adminAccounts} className="self-start">
          Retour aux utilisateurs
        </BackLink>

        <AdminPageHeader
          eyebrow="Administration"
          title={account.email ?? 'Utilisateur sans e-mail'}
          description="Consultez les informations opérationnelles utiles pour le support, la sécurité et les demandes RGPD sans exposer le détail financier du portefeuille."
        />

        <div className="grid gap-8">
          <AdminAccountIdentitySection account={account} />
          <AdminAccountPermissionsSection
            account={account}
            currentUserId={currentProfile.userId}
            currentUserRole={adminUser.role}
            requestedSensitiveAction={requestedSensitiveAction}
            sensitiveAuthExpiresAt={sensitiveAuthContext.expiresAt}
            sensitiveAuthReady={sensitiveAuthContext.ready}
          />
          <AdminAccountSecuritySection
            account={account}
            currentUserId={currentProfile.userId}
            currentUserRole={adminUser.role}
            requestedSensitiveAction={requestedSensitiveAction}
            sensitiveAuthExpiresAt={sensitiveAuthContext.expiresAt}
            sensitiveAuthReady={sensitiveAuthContext.ready}
          />
          <AdminAccountBillingSection
            account={account}
            currentUserRole={adminUser.role}
            requestedSensitiveAction={requestedSensitiveAction}
            sensitiveAuthExpiresAt={sensitiveAuthContext.expiresAt}
            sensitiveAuthReady={sensitiveAuthContext.ready}
          />
          <AdminAccountBillingOperationsSection account={account} />
          <section
            id="retractations"
            aria-labelledby="account-withdrawals-title"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <h2
                  id="account-withdrawals-title"
                  className="text-2xl font-semibold text-foreground"
                >
                  Rétractations
                </h2>
                <p className="text-sm text-muted-foreground">
                  Les cinq dernières demandes de cet utilisateur, avec le suivi
                  des remboursements et des accusés.
                </p>
              </div>
              <ActionLink
                href={getAdminWithdrawalsHref(withdrawalScope)}
                variant="subtle"
              >
                Voir tout l’historique des rétractations
              </ActionLink>
            </div>
            <AdminWithdrawalsList items={withdrawals.items} showUser={false} />
          </section>
          <AdminAccountLegalAcceptancesSection
            account={account}
            requestedSensitiveAction={requestedSensitiveAction}
            sensitiveAuthExpiresAt={sensitiveAuthContext.expiresAt}
            sensitiveAuthReady={sensitiveAuthContext.ready}
          />
          <AdminAccountDataSummarySection account={account} />
          <AdminAccountPrivacySection
            account={account}
            currentUserId={currentProfile.userId}
            currentUserRole={adminUser.role}
            requestedSensitiveAction={requestedSensitiveAction}
            sensitiveAuthExpiresAt={sensitiveAuthContext.expiresAt}
            sensitiveAuthReady={sensitiveAuthContext.ready}
          />
        </div>
      </AppPage>
    </AppShell>
  );
}

function AdminAccountIdentitySection({
  account,
}: {
  account: AdminAccountDetail;
}) {
  return (
    <AdminTableCard
      eyebrow="Identité"
      title="Compte utilisateur"
      description="Informations de compte nécessaires pour identifier la personne et le profil applicatif lié."
      actions={
        <div className="flex flex-wrap gap-2">
          <AdminRoleBadge role={account.role} />
          <AdminStatusBadge status={account.status} />
        </div>
      }
    >
      <DetailGrid>
        <DetailItem label="E-mail" value={account.email ?? 'Non renseigné'} />
        <DetailItem label="Nom" value={account.name ?? 'Non renseigné'} />
        <DetailItem label="Rôle" value={USER_ROLE_LABELS[account.role]} />
        <DetailItem
          label="ID utilisateur"
          value={
            <CopyableIdentifier label="ID utilisateur" value={account.id} />
          }
        />
        <DetailItem
          label="Profil"
          value={account.profile.displayName ?? 'Profil sans nom'}
        />
        <DetailItem
          label="ID profil"
          value={
            <CopyableIdentifier label="ID profil" value={account.profile.id} />
          }
        />
        <DetailItem
          label="Profil créé le"
          value={formatDateTime(account.profileCreatedAt)}
        />
      </DetailGrid>
    </AdminTableCard>
  );
}

function AdminAccountSecuritySection({
  account,
  currentUserId,
  currentUserRole,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountDetail;
  currentUserId: string;
  currentUserRole: AdminAccountDetail['role'];
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const providerLabel =
    account.authProviders.length > 0
      ? account.authProviders
          .map((provider) => `${provider.provider} (${provider.type})`)
          .join(', ')
      : 'Aucun provider lié';

  return (
    <AdminTableCard
      eyebrow="Sécurité"
      title="Accès et sessions"
      description="Vue limitée aux métadonnées nécessaires pour vérifier l’accès, sans exposer de jetons OAuth ou de sessions."
      actions={
        <AdminAccountAccessActions
          account={account}
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          requestedSensitiveAction={requestedSensitiveAction}
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
        />
      }
    >
      <DetailGrid>
        <DetailItem label="Providers OAuth" value={providerLabel} />
        <DetailItem
          label="Sessions actives"
          value={formatCount(account.counts.sessions)}
        />
        <DetailItem
          label="Dernière expiration de session"
          value={formatOptionalDateTime(account.latestSessionExpiresAt)}
        />
        <DetailItem
          label="Statut de connexion"
          value={USER_STATUS_LABELS[account.status]}
        />
      </DetailGrid>
    </AdminTableCard>
  );
}

function AdminAccountPermissionsSection({
  account,
  currentUserId,
  currentUserRole,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountDetail;
  currentUserId: string;
  currentUserRole: AdminAccountDetail['role'];
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const capabilities = getAdminAccountManagementCapabilities({
    account,
    currentUserId,
    currentUserRole,
  });
  const roleSensitiveAction = getAdminUserRoleSensitiveAction(account.id);
  const adminAccountRoute = getAdminAccountRoute(account.id);

  return (
    <AdminTableCard
      eyebrow="Permissions"
      title="Rôle et gouvernance"
      description="Gestion du niveau d’accès applicatif. Seul le propriétaire peut modifier les rôles administrateurs."
      actions={
        capabilities.showsRoleAction ? (
          <AdminUserRoleForm
            adminCount={account.adminCount}
            currentRole={account.role}
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            sensitiveActionReturnValue={roleSensitiveAction}
            sensitiveActionReturnPath={adminAccountRoute}
            sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
            sensitiveAuthReady={sensitiveAuthReady}
            shouldAutoOpen={requestedSensitiveAction === roleSensitiveAction}
            triggerMode="button"
            userEmail={account.email}
            userId={account.id}
          />
        ) : null
      }
    >
      <DetailGrid>
        <DetailItem
          label="Rôle actuel"
          value={USER_ROLE_LABELS[account.role]}
        />
        <DetailItem
          label="Modification"
          value={
            capabilities.showsRoleAction
              ? 'Disponible pour ce compte'
              : 'Non disponible pour votre rôle ou ce compte'
          }
        />
      </DetailGrid>
    </AdminTableCard>
  );
}

function AdminAccountAccessActions({
  account,
  currentUserId,
  currentUserRole,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountDetail;
  currentUserId: string;
  currentUserRole: AdminAccountDetail['role'];
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const capabilities = getAdminAccountManagementCapabilities({
    account,
    currentUserId,
    currentUserRole,
  });
  const statusSensitiveAction = getAdminUserStatusSensitiveAction(account.id);
  const forceSignOutSensitiveAction = getAdminUserForceSignOutSensitiveAction(
    account.id,
  );
  const adminAccountRoute = getAdminAccountRoute(account.id);

  if (!capabilities.canManageStatus && !capabilities.canForceSignOut) {
    return (
      <Badge variant="surface">
        <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
        {account.counts.sessions} session
        {account.counts.sessions > 1 ? 's' : ''}
      </Badge>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {capabilities.canManageStatus ? (
        <AdminUserStatusForm
          currentRole={account.role}
          currentStatus={account.status}
          currentUserId={currentUserId}
          sensitiveActionReturnValue={statusSensitiveAction}
          sensitiveActionReturnPath={adminAccountRoute}
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
          shouldAutoOpen={requestedSensitiveAction === statusSensitiveAction}
          triggerMode="button"
          userEmail={account.email}
          userId={account.id}
        />
      ) : null}
      {capabilities.canForceSignOut ? (
        <AdminUserForceSignOutForm
          sensitiveActionReturnValue={forceSignOutSensitiveAction}
          sensitiveActionReturnPath={adminAccountRoute}
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
          shouldAutoOpen={
            requestedSensitiveAction === forceSignOutSensitiveAction
          }
          triggerMode="button"
          userEmail={account.email}
          userId={account.id}
        />
      ) : null}
    </div>
  );
}

type AdminAccountManagementCapabilities = {
  canDeleteAccount: boolean;
  canForceSignOut: boolean;
  canManageStatus: boolean;
  showsRoleAction: boolean;
};

function getAdminAccountManagementCapabilities({
  account,
  currentUserId,
  currentUserRole,
}: {
  account: AdminAccountDetail;
  currentUserId: string;
  currentUserRole: AdminAccountDetail['role'];
}): AdminAccountManagementCapabilities {
  const isCurrentUser = account.id === currentUserId;
  const isOwnerTarget = account.role === USER_ROLES.owner;
  const isOwnerViewer = currentUserRole === USER_ROLES.owner;
  const canManageStatus = account.role === USER_ROLES.user;

  return {
    canDeleteAccount: account.role === USER_ROLES.user && !isCurrentUser,
    canForceSignOut:
      !isCurrentUser && !isOwnerTarget && (canManageStatus || isOwnerViewer),
    canManageStatus,
    showsRoleAction: isOwnerViewer && !isOwnerTarget && !isCurrentUser,
  };
}

function AdminAccountBillingSection({
  account,
  currentUserRole,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountDetail;
  currentUserRole: AdminAccountDetail['role'];
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const freeSubscriptionSensitiveAction =
    getAdminUserFreeSubscriptionSensitiveAction(account.id);
  const temporaryTrialSensitiveAction =
    getAdminUserTemporaryTrialSensitiveAction(account.id);
  const accountRecoverySensitiveAction =
    getAdminUserAccountRecoverySensitiveAction(account.id);
  const action = getAdminAccountBillingAction({
    accountRecoverySensitiveAction,
    account,
    currentUserRole,
    freeSubscriptionSensitiveAction,
    temporaryTrialSensitiveAction,
    requestedSensitiveAction,
    sensitiveAuthExpiresAt,
    sensitiveAuthReady,
  });
  const detailItems = getAdminAccountBillingDetailItems(account);

  return (
    <AdminTableCard
      eyebrow="Facturation"
      title="Abonnement"
      description="État local de facturation et actions propriétaire pour attribuer un essai temporaire ou un abonnement offert permanent via Stripe."
      actions={action}
    >
      <DetailGrid>
        {detailItems.map((item) => (
          <DetailItem key={item.label} label={item.label} value={item.value} />
        ))}
      </DetailGrid>
    </AdminTableCard>
  );
}

function getAdminAccountBillingAction({
  accountRecoverySensitiveAction,
  account,
  currentUserRole,
  freeSubscriptionSensitiveAction,
  temporaryTrialSensitiveAction,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  accountRecoverySensitiveAction: string;
  account: AdminAccountDetail;
  currentUserRole: AdminAccountDetail['role'];
  freeSubscriptionSensitiveAction: string;
  temporaryTrialSensitiveAction: string;
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  if (currentUserRole !== USER_ROLES.owner) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isLegacyBillingEnabled() ? (
        <>
          <AdminTemporaryTrialForm
            currentPlan={account.billingSubscription?.plan ?? 'FREE'}
            sensitiveActionReturnPath={getAdminAccountRoute(account.id)}
            sensitiveActionReturnValue={temporaryTrialSensitiveAction}
            sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
            sensitiveAuthReady={sensitiveAuthReady}
            shouldAutoOpen={
              requestedSensitiveAction === temporaryTrialSensitiveAction
            }
            userEmail={account.email}
            userId={account.id}
          />
          <AdminFreeSubscriptionForm
            currentPlan={account.billingSubscription?.plan ?? 'FREE'}
            sensitiveActionReturnPath={getAdminAccountRoute(account.id)}
            sensitiveActionReturnValue={freeSubscriptionSensitiveAction}
            sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
            sensitiveAuthReady={sensitiveAuthReady}
            shouldAutoOpen={
              requestedSensitiveAction === freeSubscriptionSensitiveAction
            }
            userEmail={account.email}
            userId={account.id}
          />
        </>
      ) : null}
      {isLegacyBillingEnabled() &&
      account.billingSubscription?.stripeSubscriptionId ? (
        <AdminAccountRecoveryForm
          sensitiveActionReturnPath={getAdminAccountRoute(account.id)}
          sensitiveActionReturnValue={accountRecoverySensitiveAction}
          sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
          sensitiveAuthReady={sensitiveAuthReady}
          shouldAutoOpen={
            requestedSensitiveAction === accountRecoverySensitiveAction
          }
          sourceUserEmail={account.email}
          sourceUserId={account.id}
        />
      ) : null}
    </div>
  );
}

function getAdminAccountBillingDetailItems(account: AdminAccountDetail) {
  const subscription = account.billingSubscription;

  return [
    {
      label: 'Plan',
      value: formatBillingPlanLabel(subscription?.plan),
    },
    {
      label: 'Statut Stripe',
      value: subscription?.subscriptionStatus ?? 'NONE',
    },
    {
      label: 'Customer Stripe',
      value: subscription?.stripeCustomerId ?? 'Aucun',
    },
    {
      label: 'Abonnement Stripe',
      value: subscription?.stripeSubscriptionId ?? 'Aucun',
    },
    {
      label: 'Dernière synchro Stripe',
      value: formatOptionalDateTime(subscription?.lastStripeSyncAt ?? null),
    },
  ];
}

function AdminAccountBillingOperationsSection({
  account,
}: {
  account: AdminAccountDetail;
}) {
  return (
    <AdminTableCard
      eyebrow="Audit facturation"
      title="Opérations administrateur"
      description="Historique des actions sensibles qui touchent Stripe et l'état local Patriviz. Les échecs restent visibles pour faciliter la réconciliation."
    >
      {account.adminBillingOperations.length > 0 ? (
        <div className="grid gap-3">
          {account.adminBillingOperations.map((operation) => (
            <article
              key={operation.id}
              className="rounded-[1.25rem] border border-border bg-card px-5 py-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle size="default">
                    {formatAdminBillingOperationAction(operation.action)}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Créée le {formatDateTime(operation.createdAt)}
                  </CardDescription>
                </div>
                <Badge
                  variant={operation.status === 'FAILED' ? 'danger' : 'surface'}
                >
                  {formatAdminBillingOperationStatus(operation.status)}
                </Badge>
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <CompactDetailItem
                  label="Motif"
                  value={formatAdminBillingOperationReason(operation.reason)}
                />
                <CompactDetailItem
                  label="Remboursement"
                  value={formatAdminBillingRefund(operation)}
                />
                <CompactDetailItem
                  label="Abonnement Stripe"
                  value={operation.stripeSubscriptionId ?? 'Aucun'}
                />
                <CompactDetailItem
                  label="Refund Stripe"
                  value={operation.stripeRefundId ?? 'Aucun'}
                />
                {operation.errorCode ? (
                  <CompactDetailItem
                    label="Erreur"
                    value={operation.errorCode}
                  />
                ) : null}
                {operation.internalNote ? (
                  <CompactDetailItem
                    label="Note interne"
                    value={operation.internalNote}
                  />
                ) : null}
              </dl>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-[1.5rem] border border-border bg-card px-6 py-5">
          <CardTitle size="default">Aucune opération enregistrée</CardTitle>
          <CardDescription className="mt-2 max-w-2xl">
            Les suspensions, suppressions administrateur et abonnements offerts
            apparaîtront ici dès qu&apos;une opération durable sera créée.
          </CardDescription>
        </div>
      )}
    </AdminTableCard>
  );
}

function AdminAccountLegalAcceptancesSection({
  account,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountDetail;
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const hasCheckoutAcceptance = account.legalAcceptances.some(
    (acceptance) =>
      acceptance.source === 'CHECKOUT' &&
      Boolean(
        acceptance.subscriptionTermsHash && acceptance.subscriptionTermsVersion,
      ),
  );
  const paidPlan = account.billingSubscription?.plan ?? 'FREE';
  const shouldWarnMissingSubscriptionTerms =
    isPaidBillingPlan(paidPlan) && !hasCheckoutAcceptance;

  return (
    <AdminTableCard
      eyebrow="Preuves légales"
      title="Acceptations légales"
      description="Registre des acceptations existantes. L'export produit une preuve PDF lisible sans créer une nouvelle acceptation."
      actions={
        <Badge variant="surface">
          <FileCheck2 aria-hidden="true" className="h-3.5 w-3.5" />
          {formatCount(account.legalAcceptances.length)} preuve
          {account.legalAcceptances.length > 1 ? 's' : ''}
        </Badge>
      }
    >
      {shouldWarnMissingSubscriptionTerms ? (
        <Alert className="mb-4">
          <FileWarning aria-hidden="true" className="h-4 w-4" />
          <AlertTitle>Preuve CGV absente</AlertTitle>
          <AlertDescription>
            Ce compte a un plan {formatBillingPlanLabel(paidPlan)}, mais aucune
            acceptation Checkout couvrant les CGV / Conditions d&apos;abonnement
            n&apos;est présente dans le registre.
          </AlertDescription>
        </Alert>
      ) : null}
      {account.legalAcceptances.length > 0 ? (
        <ScrollArea
          className="max-h-[36rem] rounded-[1.25rem]"
          contentClassName="min-w-0"
          viewportClassName="pr-3"
        >
          <div className="grid gap-3">
            {account.legalAcceptances.map((acceptance) => {
              const proofSensitiveAction =
                getAdminUserLegalAcceptanceProofSensitiveAction(
                  account.id,
                  acceptance.id,
                );

              return (
                <article
                  key={acceptance.id}
                  className="rounded-[1.25rem] border border-border bg-card px-5 py-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle size="default">
                        {formatLegalAcceptanceSource(acceptance)}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Acceptée le {formatDateTime(acceptance.acceptedAt)}
                      </CardDescription>
                    </div>
                    <AdminUserExportButton
                      buttonLabel="Exporter la preuve"
                      errorLabel="Preuve indisponible."
                      exportHref={getAdminAccountLegalAcceptanceProofRoute(
                        account.id,
                        acceptance.id,
                      )}
                      reauthDescription={
                        <>
                          Confirmez votre identité avant d&rsquo;exporter une
                          preuve d&rsquo;acceptation légale.
                        </>
                      }
                      sensitiveActionReturnPath={getAdminAccountRoute(
                        account.id,
                      )}
                      sensitiveActionReturnValue={proofSensitiveAction}
                      sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
                      sensitiveAuthReady={sensitiveAuthReady}
                      shouldAutoDownload={
                        requestedSensitiveAction === proofSensitiveAction
                      }
                    />
                  </div>
                  <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
                    <LegalAcceptanceDocuments acceptance={acceptance} />
                    <LegalAcceptanceTechnicalProof acceptance={acceptance} />
                  </div>
                </article>
              );
            })}
          </div>
          <ScrollBar />
        </ScrollArea>
      ) : (
        <div className="rounded-[1.5rem] border border-border bg-card px-6 py-5">
          <CardTitle size="default">
            Aucune acceptation légale enregistrée
          </CardTitle>
          <CardDescription className="mt-2 max-w-2xl">
            Aucun PDF de preuve ne peut être exporté tant qu&apos;aucune
            acceptation n&apos;existe dans le registre.
          </CardDescription>
        </div>
      )}
    </AdminTableCard>
  );
}

function LegalAcceptanceDocuments({
  acceptance,
}: {
  acceptance: AdminAccountDetail['legalAcceptances'][number];
}) {
  return (
    <section className="min-w-0 space-y-2.5" aria-label="Documents acceptés">
      <CardTitle size="default">Documents acceptés</CardTitle>
      <div className="overflow-hidden rounded-[1rem] border border-border">
        {getLegalAcceptanceDocuments(acceptance).map((document) => (
          <div
            key={document.label}
            className="grid gap-2 border-b border-border px-3.5 py-3 last:border-b-0 md:grid-cols-[minmax(9rem,12rem)_minmax(0,1fr)] md:items-center"
          >
            <div className="flex min-w-0 items-center gap-2 md:block md:space-y-1">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {document.label}
              </p>
              <Badge
                className="w-fit"
                variant={document.hash ? 'surface' : 'danger'}
              >
                {document.hash ? 'Couvert' : 'Non couvert'}
              </Badge>
            </div>
            <dl className="grid min-w-0 gap-1.5">
              <InlineProofField
                label="Version"
                value={document.version ?? 'Non disponible'}
              />
              <InlineProofField
                label="Hash"
                value={document.hash ?? 'Non disponible'}
              />
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

function LegalAcceptanceTechnicalProof({
  acceptance,
}: {
  acceptance: AdminAccountDetail['legalAcceptances'][number];
}) {
  return (
    <section className="min-w-0 space-y-2.5" aria-label="Preuve technique">
      <CardTitle size="default">Preuve technique</CardTitle>
      <dl className="overflow-hidden rounded-[1rem] border border-border">
        <InlineProofField label="ID acceptation" value={acceptance.id} />
        <InlineProofField
          label="Source"
          value={formatLegalAcceptanceTechnicalSource(acceptance.source)}
        />
        <InlineProofField
          label="IP hashée"
          value={acceptance.ipHash ?? 'Non disponible'}
        />
        <InlineProofField
          label="User-agent"
          value={acceptance.userAgent ?? 'Non disponible'}
        />
      </dl>
    </section>
  );
}

function InlineProofField({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid min-w-0 gap-1 border-b border-border px-3.5 py-2.5 last:border-b-0 md:grid-cols-[7rem_minmax(0,1fr)] md:items-baseline">
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd
        className="min-w-0 truncate font-mono text-xs leading-5 text-foreground"
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

function getLegalAcceptanceDocuments(
  acceptance: AdminAccountDetail['legalAcceptances'][number],
) {
  return [
    {
      hash: acceptance.termsHash,
      label: 'CGU',
      version: acceptance.termsVersion,
    },
    {
      hash: acceptance.subscriptionTermsHash,
      label: "CGV / Conditions d'abonnement",
      version: acceptance.subscriptionTermsVersion,
    },
    {
      hash: acceptance.privacyHash,
      label: 'Confidentialité',
      version: acceptance.privacyVersion,
    },
  ];
}

function AdminAccountDataSummarySection({
  account,
}: {
  account: AdminAccountDetail;
}) {
  return (
    <AdminTableCard
      eyebrow="Données"
      title="Résumé patrimonial"
      description="Volumes de données liées au profil. Cette page ne montre pas les montants, libellés de comptes, opérations ou contenus importés."
      actions={
        <Badge variant="surface">
          <Database aria-hidden="true" className="h-3.5 w-3.5" />
          {formatCount(account.counts.portfolioAccounts)} compte
          {account.counts.portfolioAccounts > 1 ? 's' : ''}
        </Badge>
      }
    >
      <DetailGrid>
        <DetailItem
          label="Comptes suivis"
          value={formatCount(account.counts.portfolioAccounts)}
        />
        <DetailItem
          label="Supports"
          value={formatCount(account.counts.portfolioPositions)}
        />
        <DetailItem
          label="Opérations"
          value={formatCount(account.counts.portfolioTransactions)}
        />
        <DetailItem
          label="Valorisations"
          value={formatCount(account.counts.portfolioValuations)}
        />
        <DetailItem
          label="Imports portefeuille"
          value={formatCount(account.counts.portfolioImportBatches)}
        />
        <DetailItem
          label="Imports fiscaux"
          value={formatCount(account.counts.portfolioTaxImportBatches)}
        />
        <DetailItem
          label="Historique fiscal"
          value={formatCount(account.counts.portfolioTaxLots)}
        />
        <DetailItem
          label="Dernière activité patrimoniale"
          value={formatOptionalDateTime(account.latestPortfolioActivityAt)}
        />
      </DetailGrid>
      <PortfolioAccountIdentifierList account={account} />
    </AdminTableCard>
  );
}

function PortfolioAccountIdentifierList({
  account,
}: {
  account: AdminAccountDetail;
}) {
  if (account.portfolioAccounts.length === 0) {
    return (
      <div className="mt-4 rounded-[1.25rem] border border-border bg-card px-5 py-4">
        <CardTitle size="default">Aucun compte portfolio</CardTitle>
        <CardDescription className="mt-2">
          Aucun accountId n&apos;est disponible pour ce profil.
        </CardDescription>
      </div>
    );
  }

  return (
    <div className="mt-5 space-y-3">
      <div>
        <CardTitle size="default">Comptes portfolio</CardTitle>
        <CardDescription className="mt-1">
          Identifiants techniques utiles pour reconstruire un compte précis.
        </CardDescription>
      </div>
      <ScrollArea
        className="max-h-[24rem] rounded-[1.25rem]"
        contentClassName="min-w-0"
        viewportClassName="pr-3"
      >
        <div aria-label="Comptes portfolio" className="grid gap-3" role="list">
          {account.portfolioAccounts.map((portfolioAccount) => (
            <article
              key={portfolioAccount.id}
              className="rounded-[1.25rem] border border-border bg-card px-5 py-4"
              role="listitem"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle size="default">{portfolioAccount.name}</CardTitle>
                  <CardDescription className="mt-1">
                    {portfolioAccount.kind}
                  </CardDescription>
                </div>
                {portfolioAccount.isArchived ? (
                  <Badge variant="surface">Archivé</Badge>
                ) : (
                  <Badge variant="surface">Actif</Badge>
                )}
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <CompactDetailItem
                  label="Identifiant profil"
                  value={account.profile.id}
                />
                <CompactDetailItem
                  label="Identifiant compte"
                  value={portfolioAccount.id}
                />
              </dl>
            </article>
          ))}
        </div>
        <ScrollBar />
      </ScrollArea>
    </div>
  );
}

function AdminAccountPrivacySection({
  account,
  currentUserId,
  currentUserRole,
  requestedSensitiveAction,
  sensitiveAuthExpiresAt,
  sensitiveAuthReady,
}: {
  account: AdminAccountDetail;
  currentUserId: string;
  currentUserRole: AdminAccountDetail['role'];
  requestedSensitiveAction: string | null;
  sensitiveAuthExpiresAt: string | null;
  sensitiveAuthReady: boolean;
}) {
  const capabilities = getAdminAccountManagementCapabilities({
    account,
    currentUserId,
    currentUserRole,
  });
  const deletionSensitiveAction = getAdminUserDeletionSensitiveAction(
    account.id,
  );
  const exportSensitiveAction = getAdminUserExportSensitiveAction(account.id);
  const adminAccountRoute = getAdminAccountRoute(account.id);

  return (
    <AdminTableCard
      eyebrow="RGPD"
      title="Opérations de confidentialité"
      description="Utilisez ces informations uniquement après vérification de l’identité du demandeur et conservez une trace minimale de la demande traitée."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <AdminUserExportButton
            exportHref={getAdminAccountExportRoute(account.id)}
            sensitiveActionReturnPath={adminAccountRoute}
            sensitiveActionReturnValue={exportSensitiveAction}
            sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
            sensitiveAuthReady={sensitiveAuthReady}
            shouldAutoDownload={
              requestedSensitiveAction === exportSensitiveAction
            }
          />
          {capabilities.canDeleteAccount ? (
            <AdminUserDeleteForm
              sensitiveActionReturnValue={deletionSensitiveAction}
              sensitiveActionReturnPath={adminAccountRoute}
              sensitiveAuthExpiresAt={sensitiveAuthExpiresAt}
              sensitiveAuthReady={sensitiveAuthReady}
              shouldAutoOpen={
                requestedSensitiveAction === deletionSensitiveAction
              }
              userEmail={account.email}
              userId={account.id}
            />
          ) : null}
        </div>
      }
    >
      <div className="rounded-[1.5rem] border border-border bg-card px-6 py-5">
        <CardTitle size="default">Suppression de compte</CardTitle>
        <CardDescription className="mt-2 max-w-2xl">
          {capabilities.canDeleteAccount
            ? 'La suppression admin retire les données patrimoniales, les imports, les sessions et les comptes OAuth, puis anonymise le compte et le profil.'
            : 'La suppression admin est disponible uniquement pour les comptes utilisateur non administrateurs et ne peut pas cibler votre propre compte.'}
        </CardDescription>
      </div>
    </AdminTableCard>
  );
}

function DetailGrid({ children }: { children: ReactNode }) {
  return (
    <dl className="overflow-hidden rounded-[1.5rem] border border-border bg-card">
      {children}
    </dl>
  );
}

function DetailItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-border px-5 py-3.5 last:border-b-0 sm:grid-cols-[minmax(10rem,14rem)_minmax(0,1fr)] sm:items-center sm:gap-6">
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="break-words text-sm font-medium leading-6 text-white">
        {value}
      </dd>
    </div>
  );
}

function CopyableIdentifier({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className="break-all">{value}</span>
      <AdminCopyIdentifierButton label={label} value={value} />
    </span>
  );
}

function CompactDetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 break-words font-medium leading-6 text-foreground">
        {value}
      </dd>
    </div>
  );
}

function AdminRoleBadge({ role }: { role: AdminAccountDetail['role'] }) {
  return (
    <Badge variant="surface">
      <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
      {USER_ROLE_LABELS[role]}
    </Badge>
  );
}

function AdminStatusBadge({
  status,
}: {
  status: AdminAccountDetail['status'];
}) {
  return (
    <Badge
      variant={status === USER_STATUSES.banned ? 'danger' : 'surface'}
      className="w-fit"
    >
      <UserRound aria-hidden="true" className="h-3.5 w-3.5" />
      {USER_STATUS_LABELS[status]}
    </Badge>
  );
}

function formatCount(value: number) {
  return new Intl.NumberFormat('fr-FR').format(value);
}

function formatOptionalDateTime(value: Date | null) {
  return value ? formatDateTime(value) : 'Aucune donnée';
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(value);
}

function formatBillingPlanLabel(plan: string | null | undefined) {
  if (plan && plan in BILLING_PLAN_LABELS) {
    return BILLING_PLAN_LABELS[plan as keyof typeof BILLING_PLAN_LABELS];
  }

  return BILLING_PLAN_LABELS.FREE;
}

function formatAdminBillingOperationAction(action: string) {
  return (
    ADMIN_BILLING_OPERATION_ACTION_LABELS[
      action as keyof typeof ADMIN_BILLING_OPERATION_ACTION_LABELS
    ] ?? action
  );
}

function formatAdminBillingOperationStatus(status: string) {
  return (
    ADMIN_BILLING_OPERATION_STATUS_LABELS[
      status as keyof typeof ADMIN_BILLING_OPERATION_STATUS_LABELS
    ] ?? status
  );
}

function formatAdminBillingOperationReason(reason: string | null) {
  if (!reason) {
    return 'Non applicable';
  }

  return (
    ADMIN_BILLING_OPERATION_REASON_LABELS[
      reason as keyof typeof ADMIN_BILLING_OPERATION_REASON_LABELS
    ] ?? reason
  );
}

function formatAdminBillingRefund(
  operation: AdminAccountDetail['adminBillingOperations'][number],
) {
  const policy =
    ADMIN_BILLING_OPERATION_REFUND_POLICY_LABELS[
      operation.refundPolicy as keyof typeof ADMIN_BILLING_OPERATION_REFUND_POLICY_LABELS
    ] ?? operation.refundPolicy;

  if (!operation.refundAmountCents || !operation.refundCurrency) {
    return policy;
  }

  const amount = new Intl.NumberFormat('fr-FR', {
    currency: operation.refundCurrency.toUpperCase(),
    style: 'currency',
  }).format(operation.refundAmountCents / 100);

  return `${policy} - ${amount}`;
}

function formatLegalAcceptanceSource(
  acceptance: AdminAccountDetail['legalAcceptances'][number],
) {
  if (acceptance.source === 'APP_GATE') {
    return 'CGU + Confidentialité';
  }

  if (acceptance.source === 'CHECKOUT') {
    return 'CGU + CGV + Confidentialité';
  }

  return acceptance.source;
}

function formatLegalAcceptanceTechnicalSource(
  source: AdminAccountDetail['legalAcceptances'][number]['source'],
) {
  if (source === 'APP_GATE') {
    return 'Accès application';
  }

  if (source === 'CHECKOUT') {
    return 'Checkout';
  }

  return source;
}

function getSensitiveAuthContext(
  readiness: Awaited<ReturnType<typeof findSensitiveAuthReadinessByUserId>>,
) {
  return {
    expiresAt: readiness?.expiresAt.toISOString() ?? null,
    ready: Boolean(readiness),
  };
}

function normalizeSearchParamValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}
