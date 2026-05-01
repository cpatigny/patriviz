import type { ReactNode } from 'react';

import {
  ArrowLeft,
  BadgeEuro,
  BriefcaseBusiness,
  Building2,
  Landmark,
  Shield,
  WalletCards,
} from 'lucide-react';
import { notFound, redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import { ActionLink } from '@/components/ui/action';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { StatusAlert } from '@/components/ui/status-alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_TRANSACTION_KIND_DIRECTIONS,
  PORTFOLIO_TRANSACTION_KIND_LABELS,
} from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { findPrismaPortfolioAccountByIdForProfile } from '@/lib/portfolio/portfolio-account-repository';
import { listPrismaPortfolioPositionsByAccountId } from '@/lib/portfolio/portfolio-position-repository';
import {
  calculatePortfolioAccountCashBalance,
  calculatePortfolioPositionHoldings,
} from '@/lib/portfolio/portfolio-transactions';
import { listPrismaPortfolioTransactionsByAccountId } from '@/lib/portfolio/portfolio-transaction-repository';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import { PortfolioPositionRowActions } from './portfolio-position-row-actions';
import { PortfolioTransactionRowActions } from './portfolio-transaction-row-actions';
import { ArchivePortfolioAccountButton } from '../archive-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../edit-portfolio-account-dialog';

const portfolioAccountKindIcons = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: Landmark,
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: Shield,
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: BriefcaseBusiness,
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: WalletCards,
} as const;

type DashboardAccountDetailPageProps = {
  params: Promise<{
    accountId: string;
  }>;
};

/**
 * Account detail page showing summary cards, transaction timeline, and
 * currently tracked positions.
 */
export default async function DashboardAccountDetailPage({
  params,
}: DashboardAccountDetailPageProps) {
  const [{ accountId }, user, currentProfile] = await Promise.all([
    params,
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const account = await findPrismaPortfolioAccountByIdForProfile(
    currentProfile.profile.id,
    accountId,
  );

  if (!account) {
    notFound();
  }

  const [positionShells, transactions] = await Promise.all([
    listPrismaPortfolioPositionsByAccountId(account.id),
    listPrismaPortfolioTransactionsByAccountId(account.id),
  ]);
  const accountCashBalance = calculatePortfolioAccountCashBalance(transactions);
  const positions = calculatePortfolioPositionHoldings(
    account.kind,
    positionShells,
    transactions,
  );
  const AccountIcon = portfolioAccountKindIcons[account.kind];
  const hasNegativeCashBalance = Number(accountCashBalance) < 0;

  return (
    <AppShell user={user}>
      <AppPage>
        <header className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-3">
              <ActionLink
                href={APP_ROUTES.dashboardAccounts}
                variant="subtle"
                size="compact"
                iconStart={
                  <ArrowLeft
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
                  />
                }
              >
                Retour aux comptes
              </ActionLink>
              <div className="space-y-2">
                <CardLabel size="md">
                  {PORTFOLIO_ACCOUNT_KIND_LABELS[account.kind]}
                </CardLabel>
                <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  {account.name}
                </h1>
              </div>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {getAccountDetailDescription(account.kind)}
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <EditPortfolioAccountDialog account={account} />
            <ArchivePortfolioAccountButton accountId={account.id} />
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
          <Card className="px-6 py-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <CardLabel>Compte</CardLabel>
                  <CardTitle size="lg">{account.name}</CardTitle>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
                  <AccountIcon aria-hidden="true" className="h-4.5 w-4.5" />
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Building2 aria-hidden="true" className="h-4 w-4" />
                  <span>
                    {account.institution ?? 'Établissement non renseigné'}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <BadgeEuro aria-hidden="true" className="h-4 w-4" />
                  <span>{account.currency}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="px-6 py-6">
            <CardLabel>Liquidités</CardLabel>
            <CardTitle size="xl" className="mt-3">
              {formatCurrency(accountCashBalance, account.currency)}
            </CardTitle>
            <CardDescription className="mt-3">
              Solde déduit des opérations déjà enregistrées sur ce compte.
            </CardDescription>
            {hasNegativeCashBalance ? (
              <StatusAlert
                variant="notice"
                title="Liquidités négatives"
                description="Certaines opérations ont probablement été saisies avant les versements correspondants."
                className="mt-4 rounded-xl"
              />
            ) : null}
          </Card>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Badge
              variant="surface"
              size="pill"
              className="normal-case tracking-normal"
            >
              {transactions.length} opération
              {transactions.length > 1 ? 's' : ''}
            </Badge>
            <AddPortfolioTransactionDialog
              accountId={account.id}
              accountKind={account.kind}
              positions={positionShells}
            />
          </div>

          {transactions.length > 0 ? (
            <Card className="overflow-hidden px-0 py-0">
              <div className="lg:hidden">
                <Accordion multiple className="w-full">
                  {transactions.map((transaction) => (
                    <TransactionMobileAccordionItem
                      accountId={account.id}
                      accountKind={account.kind}
                      key={transaction.id}
                      positions={positionShells}
                      transaction={transaction}
                    />
                  ))}
                </Accordion>
              </div>

              <div className="hidden lg:block">
                <Table className="table-fixed">
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="w-[15%] px-6 py-4 text-muted-foreground">
                        Date
                      </TableHead>
                      <TableHead className="w-[13%] px-4 py-4 text-muted-foreground">
                        Type
                      </TableHead>
                      <TableHead className="w-[30%] px-4 py-4 text-muted-foreground">
                        Détail
                      </TableHead>
                      <TableHead className="w-[17%] px-4 py-4 text-muted-foreground">
                        Note
                      </TableHead>
                      <TableHead className="w-[15%] px-4 py-4 text-right text-muted-foreground">
                        Montant
                      </TableHead>
                      <TableHead className="w-[10%] px-6 py-4 text-right text-muted-foreground">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((transaction) => (
                      <TableRow key={transaction.id} className="border-border">
                        <TableCell className="px-6 py-4 text-muted-foreground">
                          {formatDate(transaction.executedAt)}
                        </TableCell>
                        <TableCell className="px-4 py-4 text-muted-foreground">
                          {PORTFOLIO_TRANSACTION_KIND_LABELS[transaction.kind]}
                        </TableCell>
                        <TableCell className="px-4 py-4">
                          <TransactionDetailCell transaction={transaction} />
                        </TableCell>
                        <TableCell className="px-4 py-4 whitespace-normal text-muted-foreground">
                          {transaction.description ?? '—'}
                        </TableCell>
                        <TableCell
                          className={`px-4 py-4 text-right font-medium ${getTransactionAmountTone(
                            transaction,
                          )}`}
                        >
                          {formatSignedTransactionAmount(transaction)}
                        </TableCell>
                        <TableCell className="px-6 py-4 text-right">
                          <div className="flex justify-end">
                            <PortfolioTransactionRowActions
                              accountId={account.id}
                              accountKind={account.kind}
                              positions={positionShells}
                              transaction={transaction}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          ) : (
            <Card className="px-6 py-8">
              <div className="mx-auto max-w-2xl text-center">
                <CardLabel size="md">Opérations</CardLabel>
                <CardTitle size="xl" className="mt-3">
                  Aucune opération pour le moment
                </CardTitle>
                <CardDescription size="lg" className="mt-3">
                  Commencez par enregistrer les versements, retraits, dividendes
                  ou frais déjà passés sur ce compte.
                </CardDescription>
                <div className="mt-6 flex justify-center">
                  <AddPortfolioTransactionDialog
                    accountId={account.id}
                    accountKind={account.kind}
                    positions={positionShells}
                  />
                </div>
              </div>
            </Card>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Badge
              variant="surface"
              size="pill"
              className="normal-case tracking-normal"
            >
              {positions.length} position{positions.length > 1 ? 's' : ''}
            </Badge>
            <AddPortfolioPositionDialog accountId={account.id} />
          </div>

          {positions.length > 0 ? (
            <Card className="overflow-hidden px-0 py-0">
              <div className="lg:hidden">
                <Accordion multiple className="w-full">
                  {positions.map((position) => (
                    <PositionMobileAccordionItem
                      key={position.id}
                      accountId={account.id}
                      accountKind={account.kind}
                      currency={account.currency}
                      position={position}
                      positions={positionShells}
                    />
                  ))}
                </Accordion>
              </div>

              <div className="hidden lg:block">
                <Table className="table-fixed">
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="w-[34%] px-6 py-4 text-muted-foreground">
                        Position
                      </TableHead>
                      <TableHead className="w-[11%] px-4 py-4 text-muted-foreground">
                        Type
                      </TableHead>
                      <TableHead className="w-[11%] px-4 py-4 text-muted-foreground">
                        Symbole
                      </TableHead>
                      <TableHead className="w-[8rem] px-4 py-4 text-muted-foreground">
                        ISIN
                      </TableHead>
                      <TableHead className="w-[16%] px-4 py-4 pr-10 text-right text-muted-foreground">
                        {getPositionHoldingColumnLabel(account.kind)}
                      </TableHead>
                      <TableHead className="w-28 px-6 py-4 text-right text-muted-foreground">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {positions.map((position) => (
                      <TableRow key={position.id} className="border-border">
                        <TableCell className="px-6 py-4 whitespace-normal">
                          <p className="font-medium text-white">
                            {position.label}
                          </p>
                        </TableCell>
                        <TableCell className="px-4 py-4 text-muted-foreground">
                          {
                            PORTFOLIO_POSITION_ASSET_TYPE_LABELS[
                              position.assetType
                            ]
                          }
                        </TableCell>
                        <TableCell className="px-4 py-4 text-muted-foreground">
                          {position.symbol ?? '—'}
                        </TableCell>
                        <TableCell className="px-4 py-4 text-muted-foreground">
                          {position.isin ?? '—'}
                        </TableCell>
                        <TableCell className="px-4 py-4 pr-10 text-right font-medium text-white">
                          {formatPositionHolding(position, account.currency)}
                        </TableCell>
                        <TableCell className="px-6 py-4 text-right">
                          <div className="flex justify-end">
                            <PortfolioPositionRowActions
                              accountId={account.id}
                              accountKind={account.kind}
                              position={position}
                              positions={positionShells}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          ) : (
            <Card className="px-6 py-8">
              <div className="mx-auto max-w-2xl text-center">
                <CardLabel size="md">Positions</CardLabel>
                <CardTitle size="xl" className="mt-3">
                  Aucune position pour le moment
                </CardTitle>
                <CardDescription size="lg" className="mt-3">
                  Ajoutez une première position pour commencer à suivre le
                  contenu de ce compte d&apos;investissement.
                </CardDescription>
                <div className="mt-6 flex justify-center">
                  <AddPortfolioPositionDialog accountId={account.id} />
                </div>
              </div>
            </Card>
          )}
        </section>
      </AppPage>
    </AppShell>
  );
}

function TransactionMobileAccordionItem({
  accountId,
  accountKind,
  positions,
  transaction,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  positions: PortfolioPositionSummary[];
  transaction: PortfolioTransactionSummary;
}) {
  const summaryLabel = getTransactionMobileSummaryLabel(transaction);
  const summaryHeading = getTransactionMobileSummaryHeading(transaction);
  const note = transaction.description?.trim() || null;
  const showsDetailDisclosure =
    isPositionValuationTransaction(transaction) ||
    (summaryLabel !== null && summaryLabel !== note);
  const hasDisclosureContent = showsDetailDisclosure || note !== null;

  return (
    <AccordionItem value={transaction.id} className="border-border px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium text-white">{summaryHeading}</p>
          <p className="text-sm text-muted-foreground">
            {formatDate(transaction.executedAt)}
          </p>
          {summaryLabel &&
          summaryLabel !== transaction.assetLabel &&
          summaryLabel !== note ? (
            <p className="pt-1 text-sm text-muted-foreground">{summaryLabel}</p>
          ) : null}
        </div>
        <div className="shrink-0 flex items-start gap-2">
          <p
            className={`pt-0.5 text-right text-sm font-medium ${getTransactionAmountTone(
              transaction,
            )}`}
          >
            {formatSignedTransactionAmount(transaction)}
          </p>
          <PortfolioTransactionRowActions
            accountId={accountId}
            accountKind={accountKind}
            positions={positions}
            transaction={transaction}
          />
        </div>
      </div>

      {hasDisclosureContent ? (
        <>
          <AccordionTrigger className="mt-3 w-full rounded-md px-0 py-0 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground hover:no-underline">
            Détails de l’opération
          </AccordionTrigger>
          <AccordionContent className="pt-4">
            <dl className="space-y-3">
              {showsDetailDisclosure ? (
                <MobileDataRow
                  label="Détail"
                  value={
                    <TransactionDetailCell
                      transaction={transaction}
                      hidePrimaryLabel={Boolean(transaction.assetLabel)}
                    />
                  }
                />
              ) : null}
              {note ? (
                <MobileDataRow
                  label="Note"
                  value={
                    <span className="text-sm text-muted-foreground">
                      {note}
                    </span>
                  }
                />
              ) : null}
            </dl>
          </AccordionContent>
        </>
      ) : null}
    </AccordionItem>
  );
}

function PositionMobileAccordionItem({
  accountId,
  accountKind,
  currency,
  position,
  positions,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  position: PortfolioPositionHoldingSummary;
  positions: PortfolioPositionSummary[];
}) {
  const hasDisclosureContent = Boolean(position.symbol || position.isin);

  return (
    <AccordionItem value={position.id} className="border-border px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-medium text-white">{position.label}</h3>
          <p className="text-sm text-muted-foreground">
            {PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType]}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {getPositionHoldingColumnLabel(accountKind)}
          </p>
          <p className="mt-1 text-sm font-medium text-white">
            {formatPositionHolding(position, currency)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-4">
        {hasDisclosureContent ? (
          <AccordionTrigger className="w-auto rounded-md px-0 py-0 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground hover:no-underline">
            Détails de la position
          </AccordionTrigger>
        ) : (
          <span />
        )}
        <div className="shrink-0">
          <PortfolioPositionRowActions
            accountId={accountId}
            accountKind={accountKind}
            position={position}
            positions={positions}
          />
        </div>
      </div>

      {hasDisclosureContent ? (
        <AccordionContent className="pt-4">
          <dl className="space-y-3">
            {position.symbol ? (
              <MobileDataRow
                label="Symbole"
                value={
                  <span className="text-sm text-muted-foreground">
                    {position.symbol}
                  </span>
                }
              />
            ) : null}
            {position.isin ? (
              <MobileDataRow
                label="ISIN"
                value={
                  <span className="text-sm text-muted-foreground">
                    {position.isin}
                  </span>
                }
              />
            ) : null}
          </dl>
        </AccordionContent>
      ) : null}
    </AccordionItem>
  );
}

function MobileDataRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-300">
        {label}
      </dt>
      <dd className="min-w-0">{value}</dd>
    </div>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(value);
}

function formatCurrency(amount: string, currency: string) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency,
  }).format(Number(amount));
}

function formatSignedTransactionAmount(
  transaction: PortfolioTransactionSummary,
) {
  const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

  if (direction === 'neutral') {
    return transaction.amount === '0.00'
      ? '—'
      : formatCurrency(transaction.amount, transaction.currency);
  }

  const sign = direction === 'credit' ? '+' : '-';

  return `${sign}${formatCurrency(transaction.amount, transaction.currency)}`;
}

function getTransactionAmountTone(transaction: PortfolioTransactionSummary) {
  const direction = PORTFOLIO_TRANSACTION_KIND_DIRECTIONS[transaction.kind];

  if (direction === 'neutral') {
    return 'text-white';
  }

  return direction === 'credit' ? 'text-accent' : 'text-red-300';
}

function TransactionDetailCell({
  hidePrimaryLabel = false,
  transaction,
}: {
  hidePrimaryLabel?: boolean;
  transaction: PortfolioTransactionSummary;
}) {
  if (!isPositionValuationTransaction(transaction)) {
    return (
      <span className="text-sm text-muted-foreground">
        {transaction.description ?? '—'}
      </span>
    );
  }

  const metadata = getTransactionDetailMetadata(transaction);

  return (
    <div className="space-y-1 whitespace-normal">
      {!hidePrimaryLabel ? (
        <p className="font-medium text-white">
          {transaction.assetLabel ?? transaction.description ?? '—'}
        </p>
      ) : null}
      {metadata.length > 0 ? (
        <p className="text-sm text-muted-foreground">{metadata.join(' · ')}</p>
      ) : null}
    </div>
  );
}

function getTransactionDetailMetadata(
  transaction: PortfolioTransactionSummary,
) {
  return [
    transaction.assetSymbol,
    getPositionOpeningQuantitySummary(transaction),
    getTransactionQuantityAndPriceSummary(transaction),
    getTransactionFeeSummary(transaction),
  ].filter(Boolean);
}

function getPositionOpeningQuantitySummary(
  transaction: PortfolioTransactionSummary,
) {
  if (
    transaction.kind !== PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    !transaction.quantity
  ) {
    return null;
  }

  return formatQuantity(transaction.quantity);
}

function getTransactionQuantityAndPriceSummary(
  transaction: PortfolioTransactionSummary,
) {
  if (!transaction.quantity || !transaction.unitPrice) {
    return null;
  }

  return `${formatQuantity(transaction.quantity)} × ${formatCurrency(
    transaction.unitPrice,
    transaction.currency,
  )}`;
}

function getTransactionFeeSummary(transaction: PortfolioTransactionSummary) {
  if (!transaction.feeAmount) {
    return null;
  }

  return `frais ${formatCurrency(transaction.feeAmount, transaction.currency)}`;
}

function getTransactionMobileSummaryLabel(
  transaction: PortfolioTransactionSummary,
) {
  if (transaction.assetLabel) {
    return transaction.assetLabel;
  }

  if (!isPositionValuationTransaction(transaction)) {
    return transaction.description ?? null;
  }

  return null;
}

function getTransactionMobileSummaryHeading(
  transaction: PortfolioTransactionSummary,
) {
  const typeLabel = PORTFOLIO_TRANSACTION_KIND_LABELS[transaction.kind];

  if (!transaction.assetLabel) {
    return typeLabel;
  }

  return `${typeLabel} · ${transaction.assetLabel}`;
}

function isPositionValuationTransaction(
  transaction: PortfolioTransactionSummary,
) {
  return (
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.positionOpening ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.buy ||
    transaction.kind === PORTFOLIO_TRANSACTION_KINDS.sell
  );
}

function formatQuantity(quantity: string) {
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 8,
  }).format(Number(quantity));
}

function getPositionHoldingColumnLabel(accountKind: PortfolioAccountKind) {
  return accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance
    ? 'Montant'
    : 'Quantité';
}

function formatPositionHolding(
  position: PortfolioPositionHoldingSummary,
  currency: string,
) {
  return position.holdingMetric === 'AMOUNT'
    ? formatCurrency(position.holdingValue, currency)
    : formatQuantity(position.holdingValue);
}

function getAccountDetailDescription(accountKind: PortfolioAccountKind) {
  switch (accountKind) {
    case PORTFOLIO_ACCOUNT_KINDS.pea:
      return 'Retrouvez les opérations passées sur ce PEA et suivez l’évolution de vos lignes au fil du temps.';
    case PORTFOLIO_ACCOUNT_KINDS.brokerage:
      return 'Retrouvez les opérations passées sur ce CTO et suivez l’évolution de vos lignes au fil du temps.';
    case PORTFOLIO_ACCOUNT_KINDS.lifeInsurance:
      return 'Retrouvez les opérations passées sur ce contrat et suivez l’évolution de vos supports dans le temps.';
    case PORTFOLIO_ACCOUNT_KINDS.crypto:
      return 'Retrouvez les opérations passées sur ce compte crypto et suivez l’évolution de vos actifs dans le temps.';
  }
}
