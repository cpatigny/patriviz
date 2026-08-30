import type { ReactNode } from 'react';
import { Building2, CalendarDays } from 'lucide-react';

import { BackLink } from '@/components/ui/action';
import { Badge } from '@/components/ui/badge';
import { PORTFOLIO_ACCOUNT_KIND_LABELS } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { formatDate } from './account-detail-formatters';

type AccountDetailHeaderProps = {
  account: PortfolioAccountDetail;
  actions: ReactNode;
  description?: ReactNode;
  helpTrigger: ReactNode;
  termDepositOverview: ReactNode;
};

/**
 * Account identity and account-level commands, arranged as one responsive
 * header without changing which commands are eligible for the account.
 */
export function AccountDetailHeader({
  account,
  actions,
  description,
  helpTrigger,
  termDepositOverview,
}: AccountDetailHeaderProps) {
  return (
    <header className="space-y-5 border-b border-border pb-6">
      <BackLink href={APP_ROUTES.accounts}>Retour aux comptes</BackLink>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-3">
          <p className="text-sm font-semibold text-app-accent-soft">
            {PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {account.name}
            </h1>
            {account.isArchived ? (
              <Badge size="status" variant="neutral">
                Compte archivé
              </Badge>
            ) : null}
          </div>
          <AccountHeaderMetadata
            institution={account.institution}
            openedAt={account.openedAt}
          />
          {description}
        </div>

        <div
          data-testid="account-detail-header-actions"
          className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end"
        >
          {helpTrigger}
          {actions}
        </div>
      </div>

      {termDepositOverview}
    </header>
  );
}

export function AccountHeaderMetadata({
  institution,
  openedAt,
}: {
  institution: string | null;
  openedAt: Date;
}) {
  return (
    <dl className="flex flex-wrap gap-2 pt-1 text-xs">
      <AccountHeaderMetadataItem
        icon={<Building2 aria-hidden="true" className="h-3.5 w-3.5" />}
        label="Établissement"
        value={institution ?? 'Non renseigné'}
      />
      <AccountHeaderMetadataItem
        icon={<CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />}
        label="Date d’ouverture"
        value={formatDate(openedAt)}
      />
    </dl>
  );
}

function AccountHeaderMetadataItem({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1.5">
      <span className="text-muted-foreground">{icon}</span>
      <dt className="font-medium text-app-text-subtle">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  );
}
