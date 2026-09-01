import { Card } from '@/components/ui/card';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCY_LABELS,
} from '@/lib/constants/portfolio';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { formatCurrency, formatDate } from './account-detail-formatters';

type AccountTermDepositOverviewProps = {
  account: PortfolioAccountDetail;
};

/**
 * Presents fixed-term deposit contract facts beside the financial summary.
 * The tracked account value stays in the summary strip to avoid duplication.
 */
export function AccountTermDepositOverview({
  account,
}: AccountTermDepositOverviewProps) {
  if (account.kind !== PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return null;
  }

  const contract = account.termDepositContract;

  if (!contract) {
    return (
      <Card className="max-w-3xl border-amber-300/35 bg-amber-300/10 px-5 py-4">
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-amber-100">
            Conditions du compte à terme à compléter
          </p>
          <p className="text-sm leading-6 text-amber-100/80">
            Ajoutez le capital placé, le taux annuel brut et la date d’échéance
            pour retrouver les informations clés de ce contrat.
          </p>
        </div>
      </Card>
    );
  }

  const maturityStatus = getTermDepositMaturityStatus(contract.maturityDate);
  const interestPaymentLabel = contract.interestPaymentDetails
    ? `${
        PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCY_LABELS[
          contract.interestPaymentFrequency
        ]
      } - ${contract.interestPaymentDetails}`
    : PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCY_LABELS[
        contract.interestPaymentFrequency
      ];

  return (
    <section
      aria-labelledby="term-deposit-overview-title"
      className="border-b border-border py-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h2
            id="term-deposit-overview-title"
            className="text-base font-semibold text-foreground dark:text-white"
          >
            Compte à terme
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Contrat bancaire bloqué jusqu’à l’échéance.
          </p>
        </div>

        {maturityStatus.badge ? (
          <p className={maturityStatus.badge.className}>
            {maturityStatus.badge.label}
          </p>
        ) : null}
      </div>

      <dl className="mt-5 border-t border-border/70 pt-5">
        <div className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Capital placé
          </dt>
          <dd className="mt-2 font-mono text-xl font-semibold tabular-nums text-foreground dark:text-white">
            {formatCurrency(contract.principalAmount, account.currency)}
          </dd>
          <dd className="mt-2 text-sm leading-6 text-muted-foreground">
            Montant bloqué au départ, hors intérêts futurs.
          </dd>
        </div>
      </dl>

      <div className="mt-5 border-t border-border/70 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Conditions du contrat
        </h3>
        <dl className="mt-2 divide-y divide-border/60">
          <TermDepositContractRow
            label="Taux annuel brut"
            value={formatTermDepositRate(contract.annualGrossRateBps)}
          />
          <TermDepositContractRow
            label="Date d’échéance"
            value={formatDate(contract.maturityDate)}
            description={maturityStatus.description}
          />
          <TermDepositContractRow
            label="Versement des intérêts"
            value={interestPaymentLabel}
          />
          {contract.earlyWithdrawalTerms ? (
            <TermDepositContractRow
              label="Retrait avant échéance"
              value={contract.earlyWithdrawalTerms}
            />
          ) : null}
        </dl>
      </div>
    </section>
  );
}

function TermDepositContractRow({
  description,
  label,
  value,
}: {
  description?: string | undefined;
  label: string;
  value: string;
}) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0">
        <p className="break-words text-sm font-semibold leading-6 text-white">
          {value}
        </p>
        {description ? (
          <p className="text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        ) : null}
      </dd>
    </div>
  );
}

function getTermDepositMaturityStatus(maturityDate: Date) {
  const today = new Date();
  const todayUtcTime = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  const maturityUtcTime = Date.UTC(
    maturityDate.getUTCFullYear(),
    maturityDate.getUTCMonth(),
    maturityDate.getUTCDate(),
  );
  const daysUntilMaturity = Math.ceil(
    (maturityUtcTime - todayUtcTime) / (1000 * 60 * 60 * 24),
  );

  if (daysUntilMaturity < 0) {
    return {
      badge: {
        className:
          'inline-flex w-fit rounded-full border border-amber-300/35 bg-amber-300/10 px-3 py-1 text-xs font-medium text-amber-100',
        label: 'Échéance dépassée',
      },
      description: 'Vérifiez si la banque a renouvelé ou clôturé le placement.',
    };
  }

  if (daysUntilMaturity <= 30) {
    return {
      badge: {
        className:
          'inline-flex w-fit rounded-full border border-sky-300/35 bg-sky-300/10 px-3 py-1 text-xs font-medium text-sky-100',
        label: 'Échéance proche',
      },
      description: 'Pensez à vérifier les choix proposés par la banque.',
    };
  }

  return {
    badge: null,
    description: 'Fin prévue du placement.',
  };
}

function formatTermDepositRate(rateBps: number) {
  return `${new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(rateBps / 100)} %`;
}
