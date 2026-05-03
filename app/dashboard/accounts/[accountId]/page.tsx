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
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { ActionLink } from '@/components/ui/action';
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
import { listPrismaPortfolioTransactionsByAccountId } from '@/lib/portfolio/portfolio-transaction-repository';
import {
  calculatePortfolioAccountCashBalance,
  calculatePortfolioPositionHoldings,
} from '@/lib/portfolio/portfolio-transactions';
import { listPrismaPortfolioValuationSnapshotsByAccountId } from '@/lib/portfolio/portfolio-valuation-repository';
import {
  calculateLatestPortfolioPositionValuations,
  calculatePortfolioAccountValuationTimeline,
} from '@/lib/portfolio/portfolio-valuations';
import type {
  PortfolioAccountKind,
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { ArchivePortfolioAccountButton } from '../archive-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../edit-portfolio-account-dialog';
import { AccountDetailTabs } from './account-detail-tabs';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { AddPortfolioTransactionDialog } from './add-portfolio-transaction-dialog';
import { AddPortfolioValuationDialog } from './add-portfolio-valuation-dialog';
import { PortfolioPositionRowActions } from './portfolio-position-row-actions';
import { PortfolioTransactionRowActions } from './portfolio-transaction-row-actions';
import { PortfolioValuationRowActions } from './portfolio-valuation-row-actions';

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

  const [positionShells, transactions, valuationSnapshots] = await Promise.all([
    listPrismaPortfolioPositionsByAccountId(account.id),
    listPrismaPortfolioTransactionsByAccountId(account.id),
    listPrismaPortfolioValuationSnapshotsByAccountId(account.id),
  ]);
  const accountCashBalance = calculatePortfolioAccountCashBalance(transactions);
  const positions = calculatePortfolioPositionHoldings(
    account.kind,
    positionShells,
    transactions,
  );
  const latestPositionValuations = calculateLatestPortfolioPositionValuations(
    positionShells,
    valuationSnapshots,
  );
  const accountValuationTimeline = calculatePortfolioAccountValuationTimeline(
    transactions,
    valuationSnapshots,
  );
  const latestAccountValuation = accountValuationTimeline[0] ?? null;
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

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(17rem,0.7fr)_minmax(17rem,0.7fr)]">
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

          <AccountValuationSummaryCard
            currency={account.currency}
            latestAccountValuation={latestAccountValuation}
          />
        </section>

        <AccountDetailTabs
          positions={
            <PositionsSection
              accountId={account.id}
              accountKind={account.kind}
              currency={account.currency}
              latestPositionValuations={latestPositionValuations}
              positions={positions}
              positionShells={positionShells}
            />
          }
          transactions={
            <TransactionsSection
              accountId={account.id}
              accountKind={account.kind}
              positionShells={positionShells}
              transactions={transactions}
            />
          }
          valuations={
            <ValuationHistorySection
              accountId={account.id}
              currency={account.currency}
              positions={positionShells}
              valuationSnapshots={valuationSnapshots}
            />
          }
        />
      </AppPage>
    </AppShell>
  );
}

function TransactionsSection({
  accountId,
  accountKind,
  positionShells,
  transactions,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  positionShells: PortfolioPositionSummary[];
  transactions: PortfolioTransactionSummary[];
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Badge size="pill" className="normal-case tracking-normal">
          {transactions.length} opération
          {transactions.length > 1 ? 's' : ''}
        </Badge>
        <AddPortfolioTransactionDialog
          accountId={accountId}
          accountKind={accountKind}
          positions={positionShells}
        />
      </div>

      {transactions.length > 0 ? (
        <>
          <div className="overflow-hidden rounded-[24px] border border-border bg-card lg:hidden">
            <Accordion multiple className="w-full">
              {transactions.map((transaction) => (
                <TransactionMobileAccordionItem
                  accountId={accountId}
                  accountKind={accountKind}
                  key={transaction.id}
                  positions={positionShells}
                  transaction={transaction}
                />
              ))}
            </Accordion>
          </div>

          <div className="hidden lg:block">
            <Table className="table-fixed">
              <TableHeader>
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
                          accountId={accountId}
                          accountKind={accountKind}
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
        </>
      ) : (
        <Card className="px-6 py-8">
          <div className="mx-auto max-w-2xl text-center">
            <CardLabel size="md">Opérations</CardLabel>
            <CardTitle size="xl" className="mt-3">
              Aucune opération pour le moment
            </CardTitle>
            <CardDescription size="lg" className="mt-3">
              Commencez par enregistrer les versements, retraits, dividendes ou
              frais déjà passés sur ce compte.
            </CardDescription>
            <div className="mt-6 flex justify-center">
              <AddPortfolioTransactionDialog
                accountId={accountId}
                accountKind={accountKind}
                positions={positionShells}
              />
            </div>
          </div>
        </Card>
      )}
    </section>
  );
}

function PositionsSection({
  accountId,
  accountKind,
  currency,
  latestPositionValuations,
  positions,
  positionShells,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  latestPositionValuations: ReadonlyMap<
    string,
    PortfolioPositionLatestValuationSummary
  >;
  positions: PortfolioPositionHoldingSummary[];
  positionShells: PortfolioPositionSummary[];
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Badge size="pill" className="normal-case tracking-normal">
          {positions.length} position{positions.length > 1 ? 's' : ''}
        </Badge>
        <AddPortfolioPositionDialog accountId={accountId} />
      </div>

      {positions.length > 0 ? (
        <>
          <div className="overflow-hidden rounded-[24px] border border-border bg-card lg:hidden">
            <Accordion multiple className="w-full">
              {positions.map((position) => (
                <PositionMobileAccordionItem
                  key={position.id}
                  accountId={accountId}
                  accountKind={accountKind}
                  currency={currency}
                  latestValuation={
                    latestPositionValuations.get(position.id) ?? null
                  }
                  position={position}
                  positions={positionShells}
                />
              ))}
            </Accordion>
          </div>

          <div className="hidden lg:block">
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="w-[38%] px-6 py-4 text-muted-foreground">
                    Position
                  </TableHead>
                  <TableHead className="w-[11%] px-4 py-4 text-muted-foreground">
                    Type
                  </TableHead>
                  <TableHead className="w-[11%] px-4 py-4 text-muted-foreground">
                    Symbole
                  </TableHead>
                  <TableHead className="w-[6.5rem] px-4 py-4 text-muted-foreground">
                    ISIN
                  </TableHead>
                  <TableHead className="w-[16%] px-4 py-4 pr-10 text-right text-muted-foreground">
                    {getPositionHoldingColumnLabel(accountKind)}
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
                      <p className="font-medium text-white">{position.label}</p>
                      {latestPositionValuations.get(position.id) ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatCurrency(
                            latestPositionValuations.get(position.id)!.value,
                            currency,
                          )}{' '}
                          ·{' '}
                          {formatDate(
                            latestPositionValuations.get(position.id)!.valuedAt,
                          )}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-muted-foreground">
                      {PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType]}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-muted-foreground">
                      {position.symbol ?? '—'}
                    </TableCell>
                    <TableCell className="px-4 py-4 text-muted-foreground">
                      {position.isin ?? '—'}
                    </TableCell>
                    <TableCell className="px-4 py-4 pr-10 text-right font-medium text-white">
                      {formatPositionHolding(position, currency)}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-right">
                      <div className="flex justify-end">
                        <PortfolioPositionRowActions
                          accountId={accountId}
                          accountKind={accountKind}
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
        </>
      ) : (
        <Card className="px-6 py-8">
          <div className="mx-auto max-w-2xl text-center">
            <CardLabel size="md">Positions</CardLabel>
            <CardTitle size="xl" className="mt-3">
              Aucune position pour le moment
            </CardTitle>
            <CardDescription size="lg" className="mt-3">
              Ajoutez une première position pour commencer à suivre le contenu
              de ce compte d&apos;investissement.
            </CardDescription>
            <div className="mt-6 flex justify-center">
              <AddPortfolioPositionDialog accountId={accountId} />
            </div>
          </div>
        </Card>
      )}
    </section>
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
        <div className="shrink-0">
          <p
            className={`pt-0.5 text-right text-sm font-medium ${getTransactionAmountTone(
              transaction,
            )}`}
          >
            {formatSignedTransactionAmount(transaction)}
          </p>
        </div>
      </div>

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
                <span className="text-sm text-muted-foreground">{note}</span>
              }
            />
          ) : null}
          <MobileDataRow
            label="Actions"
            value={
              <PortfolioTransactionRowActions
                accountId={accountId}
                accountKind={accountKind}
                layout="inline"
                positions={positions}
                transaction={transaction}
              />
            }
          />
        </dl>
      </AccordionContent>
    </AccordionItem>
  );
}

function PositionMobileAccordionItem({
  accountId,
  accountKind,
  currency,
  latestValuation,
  position,
  positions,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  position: PortfolioPositionHoldingSummary;
  positions: PortfolioPositionSummary[];
}) {
  return (
    <AccordionItem value={position.id} className="border-border px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-medium text-white">{position.label}</h3>
          {latestValuation ? (
            <p className="text-xs text-muted-foreground">
              {formatCurrency(latestValuation.value, currency)} ·{' '}
              {formatDate(latestValuation.valuedAt)}
            </p>
          ) : null}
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
        <AccordionTrigger className="w-auto rounded-md px-0 py-0 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground hover:no-underline">
          Détails de la position
        </AccordionTrigger>
        <div className="shrink-0">
          <PortfolioPositionRowActions
            accountId={accountId}
            accountKind={accountKind}
            position={position}
            positions={positions}
            showManagementActions={false}
            showTransactionShortcuts
          />
        </div>
      </div>

      <AccordionContent className="pt-4">
        <dl className="space-y-3">
          <MobileDataRow
            label="Type"
            value={
              <span className="text-sm text-muted-foreground">
                {PORTFOLIO_POSITION_ASSET_TYPE_LABELS[position.assetType]}
              </span>
            }
          />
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
          <MobileDataRow
            label="Actions"
            value={
              <PortfolioPositionRowActions
                accountId={accountId}
                accountKind={accountKind}
                layout="inline"
                position={position}
                positions={positions}
                showManagementActions
                showTransactionShortcuts={false}
              />
            }
          />
        </dl>
      </AccordionContent>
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

function AccountValuationSummaryCard({
  currency,
  latestAccountValuation,
}: {
  currency: string;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint | null;
}) {
  return (
    <Card className="px-6 py-6">
      <CardLabel>Dernière valorisation</CardLabel>
      {latestAccountValuation ? (
        <>
          <CardTitle size="xl" className="mt-3">
            {formatCurrency(latestAccountValuation.totalValue, currency)}
          </CardTitle>
          <CardDescription className="mt-3">
            Au {formatDate(latestAccountValuation.valuedAt)} ·{' '}
            {formatCurrency(
              latestAccountValuation.positionValueTotal,
              currency,
            )}{' '}
            en positions et{' '}
            {formatCurrency(latestAccountValuation.cashBalance, currency)} en
            liquidités.
          </CardDescription>
        </>
      ) : (
        <>
          <CardTitle size="lg" className="mt-3">
            Aucune valorisation
          </CardTitle>
          <CardDescription className="mt-3">
            Ajoutez une première valorisation pour suivre l’évolution de ce
            compte dans le temps.
          </CardDescription>
        </>
      )}
    </Card>
  );
}

function ValuationHistorySection({
  accountId,
  currency,
  positions,
  valuationSnapshots,
}: {
  accountId: string;
  currency: string;
  positions: PortfolioPositionSummary[];
  valuationSnapshots: PortfolioValuationSnapshotSummary[];
}) {
  const snapshotsByDate = groupValuationSnapshotsByDate(valuationSnapshots);

  return (
    <section className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Badge size="pill" className="normal-case tracking-normal">
          {valuationSnapshots.length} valorisation
          {valuationSnapshots.length > 1 ? 's' : ''}
        </Badge>
        <AddPortfolioValuationDialog
          accountId={accountId}
          positions={positions}
        />
      </div>

      {valuationSnapshots.length > 0 ? (
        <div className="space-y-4">
          <div className="hidden md:block">
            <Table
              className="table-fixed border-separate [border-spacing:0]"
              containerClassName="rounded-none border-0 bg-transparent"
            >
              <TableHeader>
                <TableRow className="border-border bg-card hover:bg-card">
                  <TableHead className="w-[6rem] rounded-l-xl border-y border-l border-border bg-[#15181D] px-6 py-4 text-muted-foreground">
                    Date
                  </TableHead>
                  <TableHead className="w-[50%] border-y border-border bg-[#15181D] px-4 py-4 text-muted-foreground">
                    Position
                  </TableHead>
                  <TableHead className="w-[10%] border-y border-border bg-[#15181D] px-4 py-4 text-muted-foreground">
                    Détail
                  </TableHead>
                  <TableHead className="w-[10rem] border-y border-border bg-[#15181D] px-4 py-4 text-right text-muted-foreground">
                    Valeur
                  </TableHead>
                  <TableHead className="w-[6.5rem] rounded-r-xl border-y border-r border-border bg-[#15181D] px-6 py-4 text-right text-muted-foreground">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              {snapshotsByDate.map(([dateKey, datedSnapshots]) => (
                <TableBody
                  key={dateKey}
                  className="before:block before:h-2 before:content-['']"
                >
                  {datedSnapshots.map((snapshot, snapshotIndex) => {
                    const isFirstSnapshot = snapshotIndex === 0;
                    const isLastSnapshot =
                      snapshotIndex === datedSnapshots.length - 1;
                    const sharedCellClassName = [
                      'bg-card',
                      'transition-colors',
                      'group-hover:bg-[var(--surface-hover-subtle)]',
                      'border-border',
                      'border-b',
                      isFirstSnapshot ? 'border-t' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <TableRow
                        key={snapshot.id}
                        className="group border-0 hover:bg-transparent"
                      >
                        {isFirstSnapshot ? (
                          <TableCell
                            rowSpan={datedSnapshots.length}
                            className="peer/date rounded-l-xl border-x border-y border-border bg-card px-6 py-4 align-middle text-center text-sm text-muted-foreground"
                          >
                            {formatDate(snapshot.valuedAt)}
                          </TableCell>
                        ) : null}
                        <TableCell
                          className={`px-4 py-4 whitespace-normal ${sharedCellClassName} ${
                            isFirstSnapshot
                              ? 'rounded-tl-none peer-hover/date:bg-card'
                              : ''
                          }`}
                        >
                          <p className="font-medium text-white">
                            {snapshot.positionLabel}
                          </p>
                        </TableCell>
                        <TableCell
                          className={`px-4 py-4 text-sm text-muted-foreground ${sharedCellClassName} ${
                            isFirstSnapshot ? 'peer-hover/date:bg-card' : ''
                          }`}
                        >
                          {getValuationSnapshotMetadata(snapshot) || '—'}
                        </TableCell>
                        <TableCell
                          className={`px-6 py-4 text-right text-sm font-medium text-white ${sharedCellClassName} ${
                            isFirstSnapshot ? 'peer-hover/date:bg-card' : ''
                          }`}
                        >
                          {formatCurrency(snapshot.value, currency)}
                        </TableCell>
                        <TableCell
                          className={`border-r px-6 py-4 text-right ${sharedCellClassName} ${
                            isFirstSnapshot ? 'rounded-tr-xl' : ''
                          } ${isLastSnapshot ? 'rounded-br-xl' : ''} ${
                            isFirstSnapshot ? 'peer-hover/date:bg-card' : ''
                          }`}
                        >
                          <div className="flex justify-end">
                            <PortfolioValuationRowActions
                              accountId={accountId}
                              snapshot={snapshot}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              ))}
            </Table>
          </div>

          <div className="space-y-2 md:hidden">
            {snapshotsByDate.map(([dateKey, datedSnapshots]) => (
              <section
                key={dateKey}
                className="overflow-hidden rounded-xl border border-border bg-card"
              >
                <div className="border-b border-border px-5 py-4">
                  <p className="text-sm font-medium text-white">
                    {formatDate(datedSnapshots[0]!.valuedAt)}
                  </p>
                </div>

                <div className="divide-y divide-border">
                  {datedSnapshots.map((snapshot) => (
                    <article key={snapshot.id} className="space-y-3 px-5 py-4">
                      <div className="flex items-start justify-between gap-4">
                        <p className="min-w-0 text-sm font-medium text-white">
                          {snapshot.positionLabel}
                        </p>
                        <p className="shrink-0 text-right text-sm font-medium text-white">
                          {formatCurrency(snapshot.value, currency)}
                        </p>
                      </div>

                      <dl className="space-y-3">
                        <div className="text-sm text-muted-foreground">
                          {
                            PORTFOLIO_POSITION_ASSET_TYPE_LABELS[
                              snapshot.positionAssetType
                            ]
                          }
                        </div>
                        {snapshot.positionSymbol ? (
                          <MobileDataRow
                            label="Symbole"
                            value={
                              <span className="text-sm text-muted-foreground">
                                {snapshot.positionSymbol}
                              </span>
                            }
                          />
                        ) : null}
                        <div>
                          <PortfolioValuationRowActions
                            accountId={accountId}
                            layout="inline"
                            snapshot={snapshot}
                          />
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <Card className="px-6 py-8">
          <div className="mx-auto max-w-2xl text-center">
            <CardLabel size="md">Valorisations</CardLabel>
            <CardTitle size="xl" className="mt-3">
              Aucune valorisation pour le moment
            </CardTitle>
            <CardDescription size="lg" className="mt-3">
              Enregistrez la valeur d’une position à une date donnée, puis
              ajoutez-en d’autres au fil du temps pour suivre l’évolution
              globale du compte.
            </CardDescription>
            <div className="mt-6 flex justify-center">
              <AddPortfolioValuationDialog
                accountId={accountId}
                positions={positions}
              />
            </div>
          </div>
        </Card>
      )}
    </section>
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

function getValuationSnapshotMetadata(
  snapshot: PortfolioValuationSnapshotSummary,
) {
  return [
    PORTFOLIO_POSITION_ASSET_TYPE_LABELS[snapshot.positionAssetType],
    snapshot.positionSymbol,
  ]
    .filter(Boolean)
    .join(' · ');
}

function getDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function groupValuationSnapshotsByDate(
  snapshots: readonly PortfolioValuationSnapshotSummary[],
) {
  const groupedSnapshots = new Map<
    string,
    PortfolioValuationSnapshotSummary[]
  >();

  for (const snapshot of snapshots) {
    const dayKey = getDateKey(snapshot.valuedAt);
    const existingSnapshots = groupedSnapshots.get(dayKey);

    if (existingSnapshots) {
      existingSnapshots.push(snapshot);
      continue;
    }

    groupedSnapshots.set(dayKey, [snapshot]);
  }

  return Array.from(groupedSnapshots.entries());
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
