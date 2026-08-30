import { Card } from '@/components/ui/card';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCY_LABELS,
} from '@/lib/constants/portfolio';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import { formatCurrency, formatDate } from './account-detail-formatters';
import type { AccountSummaryServerData } from '../_services/account-detail-server-data';

type AccountTermDepositOverviewProps = {
  account: PortfolioAccountDetail;
  accountSummaryDataPromise: Promise<AccountSummaryServerData>;
};

/**
 * Presents fixed-term deposit contract facts in the account header flow.
 * It consumes the existing summary promise without deriving new account data.
 */
export async function AccountTermDepositOverview({
  account,
  accountSummaryDataPromise,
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

  const accountSummaryData = await accountSummaryDataPromise;
  const latestAccountValuation = accountSummaryData.latestAccountValuation;
  const maturityStatus = getTermDepositMaturityStatus(contract.maturityDate);
  const latestValuationValue = latestAccountValuation
    ? formatCurrency(latestAccountValuation.totalValue, account.currency)
    : 'À renseigner';
  const latestValuationDescription = latestAccountValuation
    ? `Valeur visible au ${formatDate(latestAccountValuation.valuedAt)}.`
    : 'Ajoutez la valeur actuelle visible sur votre relevé pour intégrer ce compte au tableau de bord.';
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
    <Card className="max-w-3xl px-5 py-5 sm:px-6">
      <section aria-labelledby="term-deposit-overview-title">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h2
              id="term-deposit-overview-title"
              className="text-base font-semibold text-white"
            >
              Compte à terme
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              Contrat bancaire bloqué jusqu’à l’échéance, suivi avec la valeur
              visible sur votre relevé.
            </p>
          </div>

          {maturityStatus.badge ? (
            <p className={maturityStatus.badge.className}>
              {maturityStatus.badge.label}
            </p>
          ) : null}
        </div>

        <dl className="mt-5 grid gap-5 border-t border-border/70 pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.65fr)]">
          <div className="min-w-0">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Valeur suivie
            </dt>
            <dd className="mt-2 break-words text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {latestValuationValue}
            </dd>
            <dd className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              {latestValuationDescription}
            </dd>
          </div>

          <div className="min-w-0 border-t border-border/70 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Capital placé
            </dt>
            <dd className="mt-2 text-xl font-semibold text-white">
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
    </Card>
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
