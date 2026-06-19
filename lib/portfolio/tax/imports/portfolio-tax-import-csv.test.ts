import { describe, expect, it } from '@jest/globals';

import {
  PORTFOLIO_TAX_IMPORT_ROW_STATUSES,
  PORTFOLIO_TAX_LOT_KINDS,
} from '@/lib/constants/portfolio';
import {
  parseBrokerageTaxImportCsv,
  parseCryptoTaxImportCsv,
  parseEmployeeSavingsTaxImportCsv,
  parseLifeInsuranceTaxImportCsv,
} from './portfolio-tax-import-csv';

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

  it('normalizes crypto cash-out aliases as disposal rows', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date;Type;Montant;Frais;Prix total acquisition portefeuille;Valeur portefeuille avant cession;Note',
          '18/03/2026;Cash-out;900,00;6,00;5800,00;7600,00;"Retrait vers EUR"',
          '19/03/2026;Retrait fiat;100,00;1,00;5800,00;7600,00;"Virement bancaire"',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal,
          notes: 'Retrait vers EUR',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal,
          notes: 'Virement bancaire',
        }),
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

  it('accepts zero fees on crypto rows', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date;Type;Montant;Frais;Note',
          '2026-01-10;Achat;1000,00;0;BTC sans frais',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '1000.00',
          feeAmount: '0.00',
          kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('rejects crypto rows with zero optional quantity or unit price', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date;Type;Montant;Quantité;Prix unitaire',
          '2026-01-10;Achat;1000,00;0;40000,00',
          '2026-01-11;Achat;1000,00;0,025;0',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne crypto invalide : quantité (quantité/quantity) et prix unitaire (prix unitaire/unit price) doivent être vides ou strictement positifs.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
      expect.objectContaining({
        errorMessage:
          'Ligne crypto invalide : quantité (quantité/quantity) et prix unitaire (prix unitaire/unit price) doivent être vides ou strictement positifs.',
        rowIndex: 2,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('detects comma-separated crypto CSV exports', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Operation date,Operation,Amount,Fees,Quantity,Unit price,Notes,Asset',
          '2026-01-10,Achat,1000.00,12.50,0.025,40000.00,BTC',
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
          positionLabel: null,
          quantity: '0.025',
          unitPrice: '40000.00',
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
          'Ligne crypto invalide : vérifiez la date (date), au format AAAA-MM-JJ ou JJ/MM/AAAA.',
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

  it('rejects crypto rows with zero main amounts', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: ['Date;Type;Montant;Frais', '2026-01-10;Achat;0,00;0,00'].join(
          '\n',
        ),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne crypto invalide : le montant (montant/amount) doit être strictement positif.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('rejects impossible calendar dates in fiscal CSV imports', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date;Type;Montant',
          '31/02/2026;Achat;1000,00',
          '2026-04-31;Achat;1000,00',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne crypto invalide : vérifiez la date (date), au format AAAA-MM-JJ ou JJ/MM/AAAA.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
      expect.objectContaining({
        errorMessage:
          'Ligne crypto invalide : vérifiez la date (date), au format AAAA-MM-JJ ou JJ/MM/AAAA.',
        rowIndex: 2,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('keeps crypto disposal rows with fees above proceeds in error state', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date;Type;Montant;Frais;Prix total acquisition portefeuille;Valeur portefeuille avant cession',
          '2026-03-18;Cession;100,00;120,00;5800,00;7600,00',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Cession crypto invalide : les frais ne peuvent pas dépasser le montant de cession.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('keeps crypto disposal rows above portfolio value in error state', () => {
    expect(
      parseCryptoTaxImportCsv({
        text: [
          'Date;Type;Montant;Frais;Prix total acquisition portefeuille;Valeur portefeuille avant cession',
          '2026-03-18;Cession;1200,00;100,00;5800,00;1000,00',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Cession crypto invalide : le montant net cédé ne peut pas dépasser la valeur du portefeuille avant cession.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('normalizes CTO acquisition rows with explicit cost basis and fees', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: [
          'Date;Type;Position;Montant;Prix de revient;Frais;Quantité;Prix unitaire;Note',
          '18/03/2026;Achat;ETF World;1200,00;1180,00;8,50;10;120,00;"ETF World"',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          acquiredAt: '2026-03-18',
          amount: '1200.00',
          costBasisAmount: '1180.00',
          feeAmount: '8.50',
          kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
          notes: 'ETF World',
          positionLabel: 'ETF World',
          quantity: '10',
          unitPrice: '120.00',
        }),
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('accepts zero fees on CTO rows', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: [
          'Date;Type;Position;Montant;Prix de revient;Frais;Quantité;Prix unitaire;Note',
          '18/03/2026;Achat;ETF World;1200,00;1180,00;0;10;120,00;"ETF World"',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '1200.00',
          feeAmount: '0.00',
          kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('rejects CTO rows with zero optional quantity or unit price', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: [
          'Date;Type;Montant;Quantité;Prix unitaire',
          '2026-01-10;Achat;1000,00;0;100,00',
          '2026-01-11;Achat;1000,00;10;0',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne CTO invalide : quantité (quantité/quantity) et prix unitaire (prix unitaire/unit price) doivent être vides ou strictement positifs.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
      expect.objectContaining({
        errorMessage:
          'Ligne CTO invalide : quantité (quantité/quantity) et prix unitaire (prix unitaire/unit price) doivent être vides ou strictement positifs.',
        rowIndex: 2,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('normalizes CTO disposal rows with explicit disposed cost basis and fees', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: [
          'Date;Type;Position;Montant;Prix de revient;Frais;Note',
          '18/03/2026;Vente;ETF World;480,00;400,00;8,50;"Vente partielle"',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          acquiredAt: '2026-03-18',
          amount: '480.00',
          costBasisAmount: '400.00',
          feeAmount: '8.50',
          kind: PORTFOLIO_TAX_LOT_KINDS.securityDisposal,
          notes: 'Vente partielle',
          positionLabel: 'ETF World',
        }),
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('rejects CTO rows with zero explicit cost basis', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: [
          'Date;Type;Montant;Prix de revient;Frais',
          '2026-01-10;Achat;1000,00;0,00;0,00',
          '2026-01-11;Vente;500,00;0,00;0,00',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne CTO invalide : le prix de revient (prix de revient/cost basis) doit être vide ou strictement positif.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
      expect.objectContaining({
        errorMessage:
          'Ligne CTO invalide : le prix de revient (prix de revient/cost basis) doit être vide ou strictement positif.',
        rowIndex: 2,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('normalizes common broker English aliases', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: [
          'Transaction date;Transaction type;Asset;Amount;Cost basis;Notes',
          '18/03/2026;Buy;ETF World;1200,00;1180,00;"Achat courtier"',
          '19/03/2026;Sell;ETF World;480,00;400,00;"Vente courtier"',
          '20/03/2026;Transfer in;ETF World;700,00;650,00;"Transfert courtier"',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
          positionLabel: 'ETF World',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.securityDisposal,
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.transferIn,
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('keeps CTO incoming transfers without cost basis as usable but incomplete facts', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: [
          'Date,Type,Montant,Prix de revient,Frais,Note',
          '2026-03-18,Transfert entrant,1200.00,,,Courtier précédent',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '1200.00',
          costBasisAmount: null,
          feeAmount: null,
          kind: PORTFOLIO_TAX_LOT_KINDS.transferIn,
          notes: 'Courtier précédent',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('keeps invalid CTO rows in error state with raw data', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: ['Date;Type;Montant', 'bad;Inconnu;abc'].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne CTO invalide : vérifiez la date (date), au format AAAA-MM-JJ ou JJ/MM/AAAA.',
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

  it('rejects CTO rows with zero main amounts', () => {
    expect(
      parseBrokerageTaxImportCsv({
        text: [
          'Date;Type;Montant;Prix de revient;Frais',
          '2026-01-10;Achat;0,00;0,00;0,00',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne CTO invalide : le montant (montant/amount) doit être strictement positif.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('normalizes assurance-vie premium and taxable product rows', () => {
    expect(
      parseLifeInsuranceTaxImportCsv({
        text: [
          'Date;Type;Montant;Support;Note',
          '2017-09-01;Prime avant 2017;5000,00;Fonds euros;Versement ancien',
          '2026-03-18;Produit taxable;800,00;Unités de compte;Gain UC',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '5000.00',
          kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
          productType: 'EURO_FUND',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '800.00',
          kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct,
          productType: 'UNIT_LINKED',
          taxableProductAmount: '800.00',
          taxRegime: 'LIFE_INSURANCE_POST_2017',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('normalizes assurance-vie historical taxable product rows', () => {
    expect(
      parseLifeInsuranceTaxImportCsv({
        text: [
          'Date;Type;Montant;Support;Note',
          '2026-03-18;Produit avant 2017;800,00;Fonds euros;Gain ancien',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '800.00',
          kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct,
          productType: 'EURO_FUND',
          taxableProductAmount: '800.00',
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('normalizes assurance-vie social contribution rows', () => {
    expect(
      parseLifeInsuranceTaxImportCsv({
        text: [
          'Date,Type,Montant,Support',
          '2026-03-18,Prélèvements sociaux,120.00,Fonds euros',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          amount: '120.00',
          kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid,
          productType: 'EURO_FUND',
          socialContributionsPaidAmount: '120.00',
          taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('normalizes common assurance-vie aliases', () => {
    expect(
      parseLifeInsuranceTaxImportCsv({
        text: [
          'Executed at;Operation type;Amount;Asset type;Notes',
          '2017-09-01;Versement pre-2017;5000,00;Fonds euros;Versement ancien',
          '2026-03-18;Versement post-2017;1000,00;UC;Versement récent',
          '2026-03-19;Plus value;800,00;UC;Gain',
          '2026-03-20;PS;120,00;Fonds euros;Prélèvements sociaux',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
          taxRegime: 'LIFE_INSURANCE_PRE_2017',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium,
          taxRegime: 'LIFE_INSURANCE_POST_2017',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct,
          taxableProductAmount: '800.00',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid,
          socialContributionsPaidAmount: '120.00',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('keeps invalid assurance-vie rows in error state with raw data', () => {
    expect(
      parseLifeInsuranceTaxImportCsv({
        text: ['Date;Type;Montant', 'bad;Inconnu;abc'].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne assurance-vie invalide : vérifiez la date (date), au format AAAA-MM-JJ ou JJ/MM/AAAA.',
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

  it('rejects assurance-vie rows with zero main amounts', () => {
    expect(
      parseLifeInsuranceTaxImportCsv({
        text: [
          'Date;Type;Montant;Support',
          '2026-01-10;Produit taxable;0,00;Unités de compte',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne assurance-vie invalide : le montant (montant/amount) doit être strictement positif.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('normalizes employee savings payment and product rows', () => {
    expect(
      parseEmployeeSavingsTaxImportCsv({
        text: [
          'Date;Type;Montant;Date de disponibilité;Position;Note',
          '2026-01-10;Participation;1200,00;2031-01-10;PEE World;Blocage 5 ans',
          '2026-12-31;Produit;180,00;;PEE World;Gain estimé',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          acquiredAt: '2026-01-10',
          amount: '1200.00',
          availableAt: '2031-01-10',
          kind: PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment,
          notes: 'Blocage 5 ans',
          positionLabel: 'PEE World',
          productType: 'EMPLOYEE_SAVINGS_UNIT',
          taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
        }),
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          acquiredAt: '2026-12-31',
          amount: '180.00',
          availableAt: null,
          kind: PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct,
          productType: 'EMPLOYEE_SAVINGS_UNIT',
          taxableProductAmount: '180.00',
          taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
        }),
        rowIndex: 2,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });

  it('keeps employee savings payments without availability date in error state', () => {
    expect(
      parseEmployeeSavingsTaxImportCsv({
        text: [
          'Date;Type;Montant;Date de disponibilité',
          '2026-01-10;Versement;1200,00;',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne épargne salariale invalide : date de disponibilité (date de disponibilité/available at) requise pour un versement.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('rejects employee savings rows with zero main amounts', () => {
    expect(
      parseEmployeeSavingsTaxImportCsv({
        text: [
          'Date;Type;Montant;Date de disponibilité',
          '2026-01-10;Versement;0,00;2031-01-10',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        errorMessage:
          'Ligne épargne salariale invalide : le montant (montant/amount) doit être strictement positif.',
        rowIndex: 1,
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.error,
      }),
    ]);
  });

  it('normalizes common employee savings aliases', () => {
    expect(
      parseEmployeeSavingsTaxImportCsv({
        text: [
          'Transaction date;Operation;Amount;Available at;Asset;Notes',
          '2026-01-10;Prime;1200,00;2031-01-10;PEE World;Prime bloquée',
          '2026-12-31;Plus value;180,00;;PEE World;Gain estimé',
        ].join('\n'),
      }),
    ).toEqual([
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment,
          positionLabel: 'PEE World',
          taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
      expect.objectContaining({
        normalizedData: expect.objectContaining({
          kind: PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct,
          taxableProductAmount: '180.00',
          taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
        }),
        status: PORTFOLIO_TAX_IMPORT_ROW_STATUSES.ready,
      }),
    ]);
  });
});
