/** Fictional records shaped for the shared account detail views. */
import {
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountValuationTimelinePoint,
  PortfolioPositionHoldingSummary,
  PortfolioPositionLatestValuationSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
} from '@/lib/types/portfolio';

import { getDemoAccount, type DemoAccount } from './demo-accounts';

const valuedAt = new Date('2026-07-12T12:00:00.000Z');
const openedAt = new Date('2024-01-04T12:00:00.000Z');

function assetType(category: string) {
  if (category === 'Gestion pilotée')
    return PORTFOLIO_POSITION_ASSET_TYPES.fund;
  if (category === 'Épargne disponible')
    return PORTFOLIO_POSITION_ASSET_TYPES.cash;
  if (category === 'Espèces') return PORTFOLIO_POSITION_ASSET_TYPES.cash;
  if (category === 'Cryptoactif') return PORTFOLIO_POSITION_ASSET_TYPES.crypto;
  if (category === 'Immobilier') return PORTFOLIO_POSITION_ASSET_TYPES.scpi;
  if (category === 'Obligations') return PORTFOLIO_POSITION_ASSET_TYPES.bond;
  if (category === 'Fonds sécurisé')
    return PORTFOLIO_POSITION_ASSET_TYPES.euroFund;
  return PORTFOLIO_POSITION_ASSET_TYPES.etf;
}

function toDemoTransaction(
  transaction: DemoAccount['transactions'][number],
  index: number,
  id: string,
  positions: PortfolioPositionHoldingSummary[],
): PortfolioTransactionSummary {
  const position = positions.find((item) => item.label === transaction.support);
  const date = new Date(transaction.date + 'T12:00:00.000Z');
  const purchase: Pick<
    PortfolioTransactionSummary,
    'kind' | 'quantity' | 'unitPrice'
  > =
    transaction.kind === 'buy'
      ? {
          kind: PORTFOLIO_TRANSACTION_KINDS.buy,
          quantity: (Math.abs(transaction.amount) / 100).toFixed(2),
          unitPrice: '100.00',
        }
      : {
          kind:
            transaction.kind === 'dividend'
              ? PORTFOLIO_TRANSACTION_KINDS.dividend
              : PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
          quantity: null,
          unitPrice: null,
        };
  return {
    amount: Math.abs(transaction.amount).toFixed(2),
    assetIsin: position?.isin ?? null,
    assetLabel: position?.label ?? null,
    assetSymbol: null,
    assetType: position?.assetType ?? null,
    createdAt: date,
    currency: 'EUR',
    description: transaction.label,
    executedAt: date,
    feeAmount: null,
    id: `${id}-transaction-${index}`,
    ...purchase,
    portfolioPositionId: position?.id ?? null,
    updatedAt: date,
  };
}

/**
 * Builds read-only account detail inputs from the local fictional fixture.
 * @param id Public demo account identifier.
 * @returns Display data, or undefined for any identifier outside the demo.
 */
export function getDemoAccountDetailData(id: string) {
  const account = getDemoAccount(id);
  if (!account) return undefined;

  const isSingleBalance = id === 'demo-bank-savings';
  const isPositionAccount =
    id === 'demo-pea' || id === 'demo-cto' || id === 'demo-crypto';
  const cashBalance = isPositionAccount
    ? (account.positions.find((position) => position.category === 'Espèces')
        ?.value ?? 0)
    : 0;
  const rows = isSingleBalance
    ? [
        {
          name: 'Solde du compte',
          category: 'Épargne disponible',
          value: account.value,
        },
      ]
    : account.positions.filter((position) => position.category !== 'Espèces');
  const positions: PortfolioPositionHoldingSummary[] = rows.map(
    (position, index) => {
      const quotedAsset =
        position.name.startsWith('ETF') ||
        position.category === 'Cryptoactif' ||
        position.category === 'Obligations';
      return {
        assetType: assetType(position.category),
        createdAt: openedAt,
        hasLinkedHistory: true,
        holdingMetric: quotedAsset ? 'QUANTITY' : 'AMOUNT',
        holdingValue: (quotedAsset
          ? position.value / 100
          : position.value
        ).toFixed(2),
        id: `${id}-position-${index}`,
        isin: null,
        isArchived: false,
        label: position.name,
        symbol: null,
        updatedAt: valuedAt,
      };
    },
  );
  const latestPositionValuations: PortfolioPositionLatestValuationSummary[] =
    positions.map((position, index) => ({
      portfolioPositionId: position.id,
      valuedAt,
      value: rows[index]!.value.toFixed(2),
    }));
  const transactions: PortfolioTransactionSummary[] = account.transactions
    .filter((transaction) => transaction.kind !== 'valuation')
    .map((transaction, index) =>
      toDemoTransaction(transaction, index, id, positions),
    );
  const valuationSnapshots: PortfolioValuationSnapshotSummary[] =
    positions.flatMap((position, index) =>
      [
        { position, index, date: valuedAt, factor: 1 },
        {
          position,
          index,
          date: new Date('2026-04-12T12:00:00.000Z'),
          factor: 0.94,
        },
        {
          position,
          index,
          date: new Date('2026-01-12T12:00:00.000Z'),
          factor: 0.87,
        },
      ].map(({ date, factor }) => ({
        createdAt: date,
        id: `${position.id}-valuation-${date.toISOString().slice(0, 10)}`,
        portfolioPositionId: position.id,
        positionAssetType: position.assetType,
        positionLabel: position.label,
        positionSymbol: null,
        source: PORTFOLIO_VALUATION_SOURCES.manual,
        updatedAt: date,
        valuedAt: date,
        value: (rows[index]!.value * factor).toFixed(2),
      })),
    );
  const timeline: PortfolioAccountValuationTimelinePoint[] = [
    { date: valuedAt, factor: 1 },
    { date: new Date('2026-04-12T12:00:00.000Z'), factor: 0.94 },
    { date: new Date('2026-01-12T12:00:00.000Z'), factor: 0.87 },
  ].map(({ date, factor }) => ({
    cashBalance: (cashBalance * factor).toFixed(2),
    positionValueTotal: ((account.value - cashBalance) * factor).toFixed(2),
    positions: positions.map((position, index) => ({
      portfolioPositionId: position.id,
      positionLabel: position.label,
      positionSymbol: null,
      value: (rows[index]!.value * factor).toFixed(2),
    })),
    totalValue: (account.value * factor).toFixed(2),
    valuationCoverage: {
      isComplete: true,
      totalPositionsCount: positions.length,
      valuedPositionsCount: positions.length,
    },
    valuedAt: date,
  }));
  return {
    account,
    cashBalance: cashBalance.toFixed(2),
    latestPositionValuations,
    positions,
    timeline,
    transactions,
    valuationSnapshots,
  };
}
