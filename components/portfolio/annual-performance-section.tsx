'use client';

/**
 * @fileoverview Annual portfolio performance table shared by account detail
 * and dashboard views.
 */

import { X } from 'lucide-react';
import { useId, type ReactNode } from 'react';

import { DrawerHelpTrigger } from '@/components/ui/drawer-help-trigger';
import { ResponsiveHelp } from '@/components/ui/help';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { formatSignedMoneyCurrency } from '@/lib/formatters/money';
import {
  PORTFOLIO_ANNUAL_PERFORMANCE_METHODS,
  type PortfolioAnnualPerformanceStatus,
} from '@/lib/portfolio/portfolio-annual-performance';
import type { AnnualPerformanceSectionRow } from './annual-performance-section-model';

export type { AnnualPerformanceSectionRow } from './annual-performance-section-model';

type AnnualPerformanceDisplayValue = Exclude<
  AnnualPerformanceSectionRow['endValue'],
  null
>;

type AnnualPerformanceDisplayMode = 'cards' | 'responsive';

type AnnualPerformanceSectionProps = {
  cardLabel?: string | null;
  currency: string;
  description?: string;
  displayMode?: AnnualPerformanceDisplayMode;
  loading?: boolean;
  rows: readonly AnnualPerformanceSectionRow[];
  scope: 'account' | 'portfolio' | 'position';
  title?: string;
};

const PERCENT_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
  signDisplay: 'exceptZero',
  style: 'percent',
});

/**
 * Renders annual gain/loss, contribution, and performance rows.
 *
 * @param props Annual performance rows plus display scope and currency.
 * @returns A portfolio annual performance card.
 */
export function AnnualPerformanceSection({
  cardLabel = 'Performance',
  currency,
  displayMode = 'responsive',
  loading = false,
  description = 'Performance estimée en %, gain ou perte en euros, et apports nets cash par année civile.',
  rows,
  scope,
  title = 'Performance annuelle',
}: AnnualPerformanceSectionProps) {
  const titleId = useId();
  const methodDescription = getAnnualPerformanceMethodDescription(rows);

  return (
    <section aria-labelledby={titleId}>
      <div className="rounded-[1.5rem] border border-border bg-card px-5 py-5 sm:px-6 sm:py-6">
        <CardHeader className="space-y-2">
          {cardLabel ? <CardLabel>{cardLabel}</CardLabel> : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <CardTitle id={titleId} size="lg">
                {title}
              </CardTitle>
              <CardDescription className="hidden sm:block">
                {description}
              </CardDescription>
            </div>
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <AnnualPerformanceHelpDrawer />
              {methodDescription ? (
                <p className="max-w-sm text-xs leading-5 text-muted-foreground sm:text-right">
                  {methodDescription}
                </p>
              ) : null}
              {scope === 'portfolio' ? (
                <p className="hidden max-w-sm text-xs leading-5 text-muted-foreground sm:block sm:text-right">
                  Les virements entre vos comptes peuvent être comptés comme des
                  flux externes, ce qui peut rendre cette estimation moins
                  précise.
                </p>
              ) : null}
            </div>
          </div>
        </CardHeader>

        <AnnualPerformanceRowsContent
          currency={currency}
          displayMode={displayMode}
          loading={loading}
          rows={rows}
        />
      </div>
    </section>
  );
}

function getAnnualPerformanceMethodDescription(
  rows: readonly AnnualPerformanceSectionRow[],
) {
  return rows.some(
    (row) => row.method === PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.modifiedDietz,
  )
    ? 'Méthode : Modified Dietz estimé.'
    : null;
}

function AnnualPerformanceLoadingState() {
  return (
    <div className="mt-5 rounded-xl border border-border bg-muted/30 px-4 py-5">
      <p className="animate-pulse text-sm leading-6 text-muted-foreground">
        Chargement de la performance annuelle…
      </p>
    </div>
  );
}

function AnnualPerformanceRowsContent({
  currency,
  displayMode,
  loading,
  rows,
}: {
  currency: string;
  displayMode: AnnualPerformanceDisplayMode;
  loading: boolean;
  rows: readonly AnnualPerformanceSectionRow[];
}) {
  if (loading) {
    return <AnnualPerformanceLoadingState />;
  }

  if (rows.length === 0) {
    return <AnnualPerformanceEmptyState />;
  }

  return (
    <>
      <AnnualPerformanceMobileRows
        currency={currency}
        displayMode={displayMode}
        rows={rows}
      />
      {displayMode === 'responsive' ? (
        <AnnualPerformanceDesktopTable currency={currency} rows={rows} />
      ) : null}
    </>
  );
}

function AnnualPerformanceEmptyState() {
  return (
    <div className="mt-5 rounded-xl border border-border bg-muted/30 px-4 py-5">
      <p className="text-sm leading-6 text-muted-foreground">
        Ajoutez des valorisations historiques pour calculer une performance
        annuelle fiable.
      </p>
    </div>
  );
}

function AnnualPerformanceMobileRows({
  currency,
  displayMode,
  rows,
}: {
  currency: string;
  displayMode: AnnualPerformanceDisplayMode;
  rows: readonly AnnualPerformanceSectionRow[];
}) {
  const className = displayMode === 'cards' ? 'mt-5' : 'mt-5 xl:hidden';
  const shouldConstrainRows = rows.length > 3;

  return (
    <div
      className={`${className} overflow-hidden rounded-xl border border-border bg-background/35`}
    >
      <ScrollArea
        className={
          shouldConstrainRows
            ? 'max-h-[28rem] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100'
            : undefined
        }
        contentClassName="min-w-0 divide-y divide-border/70"
        viewportClassName="overscroll-auto"
      >
        {rows.map((row) => (
          <AnnualPerformanceMobileRow
            key={row.year}
            currency={currency}
            row={row}
          />
        ))}
        {shouldConstrainRows ? <ScrollBar keepMounted={false} /> : null}
      </ScrollArea>
    </div>
  );
}

function AnnualPerformanceDesktopTable({
  currency,
  rows,
}: {
  currency: string;
  rows: readonly AnnualPerformanceSectionRow[];
}) {
  return (
    <div className="mt-5 hidden overflow-x-auto rounded-xl border border-border bg-card xl:block">
      <Table
        containerClassName="overflow-visible rounded-none border-0 bg-transparent"
        className="min-w-[50rem] table-fixed"
      >
        <TableHeader>
          <TableRow>
            <TableHead className="bg-app-surface-raised">Année</TableHead>
            <TableHead className="bg-app-surface-raised text-right">
              <span className="inline-flex items-center justify-end gap-1.5">
                Valeur au début
                <StartValueHelp />
              </span>
            </TableHead>
            <TableHead className="bg-app-surface-raised text-right">
              Apports nets
            </TableHead>
            <TableHead className="bg-app-surface-raised text-right">
              Gain/perte
            </TableHead>
            <TableHead className="bg-app-surface-raised text-right">
              <span className="inline-flex items-center justify-end gap-1.5">
                Performance estimée
                <AnnualPerformanceDetailHelp />
              </span>
            </TableHead>
          </TableRow>
        </TableHeader>
      </Table>
      <ScrollArea
        className="max-h-[17.5rem] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100"
        contentClassName="min-w-0"
      >
        <Table
          containerClassName="overflow-visible rounded-none border-0 bg-transparent"
          className="min-w-[50rem] table-fixed"
        >
          <TableBody>
            {rows.map((row) => (
              <AnnualPerformanceDesktopRow
                key={row.year}
                currency={currency}
                row={row}
              />
            ))}
          </TableBody>
        </Table>
        <ScrollBar keepMounted={false} />
      </ScrollArea>
    </div>
  );
}

function AnnualPerformanceDesktopRow({
  currency,
  row,
}: {
  currency: string;
  row: AnnualPerformanceSectionRow;
}) {
  return (
    <TableRow>
      <TableCell className="px-4 py-4 font-medium text-white">
        <div className="space-y-1">
          <div>{row.label}</div>
          {row.usesCarriedEndValue ? <CarriedValueHelp /> : null}
        </div>
      </TableCell>
      <TableCell className="px-4 py-4 text-right">
        <div className="space-y-1">
          <div className="font-medium text-white">
            {formatNullableUnsignedCurrency(row.startValue, currency)}
          </div>
          {row.usesCarriedStartValue ? <CarriedValueHelp align="end" /> : null}
        </div>
      </TableCell>
      <TableCell className="px-4 py-4 text-right text-muted-foreground">
        {formatOptionalSignedCurrency(row.netCashContributionsAmount, currency)}
      </TableCell>
      <TableCell className="px-4 py-4 text-right font-medium text-white">
        {formatNullableSignedCurrency(row.gainLossAmount, currency)}
      </TableCell>
      <TableCell className="px-4 py-4 text-right">
        <PerformanceCell row={row} />
      </TableCell>
    </TableRow>
  );
}

function PerformanceCell({ row }: { row: AnnualPerformanceSectionRow }) {
  if (row.performanceRate !== null) {
    return (
      <span className="font-medium text-white">
        {PERCENT_FORMATTER.format(row.performanceRate)}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-end gap-0.5 text-right">
      <span className="font-medium text-muted-foreground">Non calculable</span>
      <span className="text-xs font-normal leading-5 text-muted-foreground">
        {getUnavailablePerformanceShortReason(row.status)}
      </span>
    </span>
  );
}

function AnnualPerformanceMobileRow({
  currency,
  row,
}: {
  currency: string;
  row: AnnualPerformanceSectionRow;
}) {
  return (
    <article className="px-4 py-3.5 sm:px-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-medium text-white">{row.label}</h3>
          {row.usesCarriedEndValue ? <CarriedValueHelp /> : null}
        </div>
        <MobilePerformanceValue row={row} />
      </div>
      <dl className="mt-3 grid gap-2.5 text-sm min-[30rem]:grid-cols-3">
        <AnnualPerformanceMobileMetric
          label="Valeur au début"
          value={
            <span className="inline-flex flex-col items-end gap-1">
              {formatNullableUnsignedCurrency(row.startValue, currency)}
              {row.usesCarriedStartValue ? (
                <CarriedValueHelp align="end" />
              ) : null}
            </span>
          }
          help={<StartValueHelp />}
        />
        <AnnualPerformanceMobileMetric
          label="Apports nets"
          value={formatOptionalSignedCurrency(
            row.netCashContributionsAmount,
            currency,
          )}
        />
        <AnnualPerformanceMobileMetric
          label="Gain/perte"
          value={formatNullableSignedCurrency(row.gainLossAmount, currency)}
        />
      </dl>
    </article>
  );
}

function MobilePerformanceValue({ row }: { row: AnnualPerformanceSectionRow }) {
  if (row.performanceRate !== null) {
    return (
      <p
        className={`shrink-0 font-mono text-lg font-semibold tabular-nums ${
          row.performanceRate >= 0 ? 'text-accent' : 'text-destructive'
        }`}
      >
        {PERCENT_FORMATTER.format(row.performanceRate)}
      </p>
    );
  }

  return (
    <span className="inline-flex shrink-0 flex-col items-end gap-0.5 text-right">
      <span className="font-medium text-muted-foreground">Non calculable</span>
      <span className="text-xs font-normal leading-5 text-muted-foreground">
        {getUnavailablePerformanceShortReason(row.status)}
      </span>
    </span>
  );
}

function AnnualPerformanceMobileMetric({
  help,
  label,
  value,
}: {
  help?: ReactNode;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="inline-flex min-w-0 items-center gap-1 text-xs leading-5 text-muted-foreground">
        {label}
        {help}
      </dt>
      <dd className="break-words font-mono text-sm font-medium tabular-nums text-zinc-100">
        {value}
      </dd>
    </div>
  );
}

function getUnavailablePerformanceShortReason(
  status: PortfolioAnnualPerformanceStatus,
) {
  if (status === 'missing_start_value') {
    return 'Valeur de départ manquante';
  }

  if (status === 'missing_end_value') {
    return 'Valeur de fin manquante';
  }

  return 'Historique insuffisant';
}

function AnnualPerformanceHelpDrawer() {
  return (
    <Drawer direction="right">
      <DrawerHelpTrigger>Comprendre le calcul</DrawerHelpTrigger>
      <AnnualPerformanceDrawerContent />
    </Drawer>
  );
}

function AnnualPerformanceDetailHelp() {
  return (
    <Drawer direction="right">
      <ResponsiveHelp
        action={
          <DrawerTrigger
            data-slot="help-action"
            className="mt-1 rounded-sm text-left text-xs font-medium text-app-accent-soft underline underline-offset-4 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            Voir le détail
          </DrawerTrigger>
        }
        contentClassName="max-w-[18rem]"
        description="Performance Modified Dietz, adaptée aux valorisations périodiques et aux apports ou retraits entre deux valorisations."
        label="Performance estimée"
      />
      <AnnualPerformanceDrawerContent />
    </Drawer>
  );
}

function StartValueHelp() {
  return (
    <ResponsiveHelp
      contentClassName="max-w-[18rem]"
      label="Valeur au début"
      description="Valeur utilisée au début de l’année pour calculer la performance. Elle peut différer de la position initiale saisie dans les opérations."
    />
  );
}

function AnnualPerformanceDrawerContent() {
  return (
    <DrawerContent className="w-full max-w-[min(100vw,42rem)] overflow-hidden border-border bg-card text-card-foreground sm:max-w-[42rem]">
      <DrawerHeader className="border-b border-border/70 px-5 py-5 text-left">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-3">
            <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
              Performance annuelle
            </p>
            <DrawerTitle className="text-2xl font-semibold tracking-tight text-zinc-100">
              Comprendre les indicateurs de performance
            </DrawerTitle>
            <DrawerDescription className="leading-6 text-muted-foreground">
              Patriviz utilise Modified Dietz pour la performance annuelle du
              dashboard. Le TRI et le TWR apparaissent surtout dans les
              métriques de position lorsque les données nécessaires existent.
            </DrawerDescription>
          </div>
          <DrawerClose
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-app-fill text-muted-foreground transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            aria-label="Fermer l’explication de la performance annuelle"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </DrawerClose>
        </div>
      </DrawerHeader>
      <ScrollArea
        className="min-h-0 flex-1 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100"
        contentClassName="min-w-0 px-5 py-5"
        viewportClassName="pr-5"
      >
        <div className="space-y-5">
          <div className="rounded-lg border border-app-accent/30 bg-app-accent-muted/15 px-4 py-4 text-sm leading-6 text-muted-foreground">
            <p className="font-medium text-zinc-100">
              Les indicateurs ne répondent pas à la même question
            </p>
            <p className="mt-2">
              La performance annuelle affichée ici est une performance ajustée
              des flux. Le rendement personnel annualisé et la performance hors
              effet des flux demandent d’autres conventions et ne sont pas des
              synonymes.
            </p>
          </div>
          <AnnualPerformanceHelpPanel
            eyebrow="Méthode Modified Dietz"
            title="Performance ajustée des flux"
            body="Cette méthode pondère les apports et retraits selon leur date. Elle permet d’estimer la performance de la période lorsque le portefeuille n’est pas valorisé autour de chaque flux. Patriviz l’utilise pour la performance annuelle du dashboard quand les valeurs de début, de fin et les flux sont disponibles."
          />
          <AnnualPerformanceHelpPanel
            eyebrow="TRI à dates irrégulières / XIRR"
            title="Rendement personnel annualisé"
            body="Il mesure le rendement annualisé obtenu par votre argent selon les dates d’investissement, de retrait, de revenu et de dernière valorisation. Dans Patriviz, il concerne surtout les métriques de position et peut être absent si les flux ne permettent pas un taux interprétable."
          />
          <AnnualPerformanceHelpPanel
            eyebrow="TWR"
            title="Performance hors effet des flux"
            body="Elle cherche à isoler la performance des investissements de vos apports et retraits. Son calcul nécessite des valorisations autour des flux ; sinon Patriviz ne doit pas le présenter comme directement calculable."
          />
          <AnnualPerformanceHelpPanel
            title="Apports nets"
            body="La colonne Apports nets affiche uniquement les versements cash moins les retraits cash. Le calcul de performance peut aussi neutraliser des flux non cash comme les positions initiales importées, afin qu’elles ne soient pas comptées comme un gain."
          />
          <div className="rounded-md border border-app-accent/25 bg-app-accent-muted/12 px-4 py-4 text-sm leading-6">
            <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
              Exemple
            </p>
            <p className="mt-2 text-zinc-200">
              Si l’année commence à 10 000 €, qu’un apport de 5 000 € arrive au
              milieu de l’année et que la valeur finale est 16 000 €, le gain
              est de 1 000 €. L’apport n’a été exposé qu’une demi-année, donc le
              capital moyen est proche de 12 500 € et la performance estimée est
              proche de 8 %.
            </p>
          </div>
          <AnnualPerformanceHelpPanel
            title="Quand rester prudent"
            body="Modified Dietz donne une performance sur la période, le TRI/XIRR donne un rendement personnel annualisé, et le TWR demande des valorisations autour des flux. Les virements entre vos comptes peuvent être comptés comme des flux externes dans la performance consolidée."
          />
        </div>
        <ScrollBar />
      </ScrollArea>
    </DrawerContent>
  );
}

function CarriedValueHelp({ align = 'start' }: { align?: 'end' | 'start' }) {
  return (
    <div
      className={`flex w-fit items-center gap-1 text-xs font-normal text-muted-foreground ${
        align === 'end' ? 'ml-auto justify-end' : ''
      }`}
    >
      <span>Valeur portée</span>
      <ResponsiveHelp
        label="Valeur portée"
        description="La valeur exacte à la date de début ou de fin n’existe pas. Patriviz utilise la dernière valorisation connue avant cette date."
      />
    </div>
  );
}

function AnnualPerformanceHelpPanel({
  body,
  eyebrow,
  title,
}: {
  body: string;
  eyebrow?: string;
  title: string;
}) {
  return (
    <section className="text-sm leading-6">
      {eyebrow ? (
        <p className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
          {eyebrow}
        </p>
      ) : null}
      <h3 className="text-accent text-xs font-medium uppercase tracking-[0.14em]">
        {title}
      </h3>
      <p className="mt-1 text-muted-foreground">{body}</p>
    </section>
  );
}

function formatNullableSignedCurrency(
  amount: AnnualPerformanceDisplayValue | null,
  currency: string,
) {
  return amount === null ? '—' : formatSignedCurrency(amount, currency);
}

function formatNullableUnsignedCurrency(
  amount: AnnualPerformanceDisplayValue | null,
  currency: string,
) {
  return amount === null ? '—' : formatUnsignedCurrency(amount, currency);
}

function formatOptionalSignedCurrency(
  amount: AnnualPerformanceDisplayValue | null | undefined,
  currency: string,
) {
  return amount === null || amount === undefined
    ? '—'
    : formatSignedCurrency(amount, currency);
}

function formatSignedCurrency(
  amount: AnnualPerformanceDisplayValue,
  currency: string,
) {
  return formatSignedMoneyCurrency(Number(amount), currency);
}

function formatUnsignedCurrency(
  amount: AnnualPerformanceDisplayValue,
  currency: string,
) {
  return formatSignedMoneyCurrency(Number(amount), currency).replace(/^\+/, '');
}
