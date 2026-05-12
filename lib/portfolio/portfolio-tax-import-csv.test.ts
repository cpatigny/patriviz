import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_TAX_IMPORT_ROW_STATUSES,
  PORTFOLIO_TAX_LOT_KINDS,
} from '@/lib/constants/portfolio';
import { parseCryptoTaxImportCsv } from './portfolio-tax-import-csv';

describe('portfolio tax import CSV parsers', () => {
  it('normalizes crypto disposal rows with French number and date formats', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date;Type;Montant;Frais;Prix total acquisition portefeuille;Valeur portefeuille avant cession;Note',
          '18/03/2026;Cession;900,00;6,00;5800,00;7600,00;"Cash-out partiel"',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          acquiredAt: '2026-03-18',
          amount: '900.00',
          feeAmount: '6.00',
          kind: PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal,
          metadata: {
            cryptoDisposal: {
              globalAcquisitionCostAmount: '5800.00',
              globalPortfolioValueBeforeDisposalAmount: '7600.00',
            },
          },
          notes: 'Cash-out partiel',
        }),
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('normalizes crypto acquisition and conversion rows', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date;Type;Montant;Frais;Note',
          '2026-01-10;Achat;1000.00;12.50;BTC',
          '2026-02-10;Conversion;250.00;;BTC vers ETH',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '1000.00',
          costBasisAmount: '1000.00',
          feeAmount: '12.50',
          kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '250.00',
          feeAmount: null,
          kind: PORTFOLIO_TAX_LOT_KINDS.cryptoConversion,
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('detects comma-separated crypto CSV exports', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date,Type,Montant,Frais,Note',
          '2026-01-10,Achat,1000.00,12.50,BTC',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          acquiredAt: '2026-01-10',
          amount: '1000.00',
          feeAmount: '12.50',
          kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
          notes: 'BTC',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('keeps invalid crypto rows in error state with raw data', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: ['Date;Type;Montant', 'bad;Inconnu;abc'].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne crypto invalide : date, type ou montant non reconnu.',
        rawData: {
          Date: 'bad',
          Montant: 'abc',
          Type: 'Inconnu',
        },
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });
});
