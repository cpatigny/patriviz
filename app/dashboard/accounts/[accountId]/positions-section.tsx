/**
 * @fileoverview Position tab UI for the account detail route.
 */

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioPositionSummary,
  PortfolioTransactionSummary,
} from '@/lib/types/portfolio';

import {
  formatCurrency,
  formatDate,
  formatQuantity,
} from './account-detail-formatters';
import { AddPortfolioPositionDialog } from './add-portfolio-position-dialog';
import { MobileDataRow } from './mobile-data-row';
import { PortfolioPositionRowActions } from './portfolio-position-row-actions';

type PositionsSectionProps = {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  readOnly?: boolean;
  onPositionCreated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  latestPositionValuations: ReadonlyMap<
    string,
    PortfolioPositionLatestValuationSummary
  >;
  positions: PortfolioPositionHoldingSummary[];
  positionShells: PortfolioPositionSummary[];
};

/**
 * Renders account positions with latest valuations and row actions.
 *
 * @param accountId Account identifier used by actions.
 * @param accountKind Account kind controlling quantity labels.
 * @param currency Account currency code.
 * @param latestPositionValuations Latest valuation lookup by position id.
 * @param readOnly Whether mutation controls should be hidden.
 * @param positions Position holdings to display.
 * @param positionShells Position definitions available to actions.
 * @returns Position tab content.
 */
export function PositionsSection({
  accountId,
  accountKind,
  currency,
  readOnly = false,
  onPositionCreated,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
  latestPositionValuations,
  positions,
  positionShells,
}: PositionsSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Badge size="pill" className="normal-case tracking-normal">
          {positions.length} position{positions.length > 1 ? 's' : ''}
        </Badge>
        {readOnly ? null : (
          <AddPortfolioPositionDialog
            accountId={accountId}
            onPositionCreated={onPositionCreated}
          />
        )}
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
                  readOnly={readOnly}
                  onPositionDeleted={onPositionDeleted}
                  onPositionUpdated={onPositionUpdated}
                  onTransactionCreated={onTransactionCreated}
                />
              ))}
            </Accordion>
          </div>

          <div className="hidden lg:block">
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="w-[26%] px-6 py-4 text-muted-foreground">
                    Position
                  </TableHead>
                  <TableHead className="w-[8%] px-4 py-4 text-muted-foreground">
                    Type
                  </TableHead>
                  <TableHead className="w-[10%] px-4 py-4 text-muted-foreground">
                    Symbole
                  </TableHead>
                  <TableHead className="w-[6.5rem] px-4 py-4 text-muted-foreground">
                    ISIN
                  </TableHead>
                  <TableHead className="w-[12%] px-4 py-4 text-right text-muted-foreground">
                    {getPositionHoldingColumnLabel(accountKind)}
                  </TableHead>
                  <TableHead className="w-[18%] px-4 py-4 text-right text-muted-foreground">
                    Dernière valeur
                  </TableHead>
                  {readOnly ? null : (
                    <TableHead className="w-[9rem] px-4 py-4 text-right text-muted-foreground">
                      Actions
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {positions.map((position) => {
                  const latestValuation =
                    latestPositionValuations.get(position.id) ?? null;

                  return (
                    <TableRow key={position.id} className="border-border">
                      <TableCell className="px-6 py-4 whitespace-normal">
                        <div className="space-y-1">
                          <p className="font-medium text-white">
                            {position.label}
                          </p>
                        </div>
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
                      <TableCell className="px-4 py-4 text-right font-medium text-white">
                        {formatPositionHolding(position, currency)}
                      </TableCell>
                      <TableCell className="px-4 py-4 text-right">
                        {latestValuation ? (
                          <div className="space-y-1">
                            <p className="text-sm font-medium text-white">
                              {formatCurrency(latestValuation.value, currency)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(latestValuation.valuedAt)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                      {readOnly ? null : (
                        <TableCell className="px-4 py-4 text-right">
                          <div className="flex min-w-[6.75rem] justify-end">
                            <PortfolioPositionRowActions
                              accountId={accountId}
                              accountKind={accountKind}
                              onPositionDeleted={onPositionDeleted}
                              onPositionUpdated={onPositionUpdated}
                              onTransactionCreated={onTransactionCreated}
                              position={position}
                              positions={positionShells}
                            />
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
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
            {readOnly ? null : (
              <div className="mt-6 flex justify-center">
                <AddPortfolioPositionDialog
                  accountId={accountId}
                  onPositionCreated={onPositionCreated}
                />
              </div>
            )}
          </div>
        </Card>
      )}
    </section>
  );
}

function PositionMobileAccordionItem({
  accountId,
  accountKind,
  currency,
  latestValuation,
  position,
  positions,
  readOnly,
  onPositionDeleted,
  onPositionUpdated,
  onTransactionCreated,
}: {
  accountId: string;
  accountKind: PortfolioAccountKind;
  currency: string;
  latestValuation: PortfolioPositionLatestValuationSummary | null;
  onPositionDeleted?: ((positionId: string) => void) | undefined;
  onPositionUpdated?:
    | ((position: PortfolioPositionSummary) => void)
    | undefined;
  onTransactionCreated?:
    | ((transaction: PortfolioTransactionSummary) => void)
    | undefined;
  position: PortfolioPositionHoldingSummary;
  positions: PortfolioPositionSummary[];
  readOnly: boolean;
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
        {readOnly ? null : (
          <div className="shrink-0">
            <PortfolioPositionRowActions
              accountId={accountId}
              accountKind={accountKind}
              onPositionDeleted={onPositionDeleted}
              onPositionUpdated={onPositionUpdated}
              onTransactionCreated={onTransactionCreated}
              position={position}
              positions={positions}
              showManagementActions={false}
              showTransactionShortcuts
            />
          </div>
        )}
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
          {readOnly ? null : (
            <MobileDataRow
              label="Actions"
              value={
                <PortfolioPositionRowActions
                  accountId={accountId}
                  accountKind={accountKind}
                  layout="inline"
                  onPositionDeleted={onPositionDeleted}
                  onPositionUpdated={onPositionUpdated}
                  onTransactionCreated={onTransactionCreated}
                  position={position}
                  positions={positions}
                  showManagementActions
                  showTransactionShortcuts={false}
                />
              }
            />
          )}
        </dl>
      </AccordionContent>
    </AccordionItem>
  );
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
