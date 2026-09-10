/**
 * @fileoverview Import copy and CSV examples adapted to the account envelope.
 */

import {
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_POSITION_ASSET_TYPE_LABELS,
} from '@/lib/constants/portfolio';
import { getDefaultPortfolioPositionAssetTypeForAccountKind } from '@/lib/portfolio/portfolio-position-capabilities';
import type {
  PortfolioAccountKind,
  PortfolioPositionAssetType,
  PortfolioImportKind,
} from '@/lib/types/portfolio';

export type ImportTemplateColumnHelp = {
  column: string;
  description: string;
  required: boolean;
};

const VALUATIONS_TEMPLATE = [
  'date;position_label;isin;symbol;value;currency',
  '2026-05-12;ETF World;FR0014003IY1;CW8;12345,67;EUR',
].join('\n');

/**
 * Import-kind labels, help text, and starter CSV templates shown in the wizard.
 */
export const importKindCopy = {
  [PORTFOLIO_IMPORT_KINDS.valuationsCsv]: {
    columns: [
      {
        column: 'date',
        description: 'Date de valorisation au format AAAA-MM-JJ.',
        required: true,
      },
      {
        column: 'position_label',
        description: 'Nom du support si vous ne renseignez pas ISIN ou code.',
        required: false,
      },
      {
        column: 'isin',
        description:
          'Identifiant ISIN du support, recommandé quand disponible.',
        required: false,
      },
      {
        column: 'symbol',
        description: 'Code court du support, par exemple CW8 ou BTC.',
        required: false,
      },
      {
        column: 'value',
        description:
          'Valeur totale du support, positive, avec virgule ou point.',
        required: true,
      },
      {
        column: 'currency',
        description: 'Devise du compte, actuellement EUR.',
        required: true,
      },
    ],
    description:
      'Collez un CSV Patriviz de valorisations. Les imports CSV sont inclus avec les plans Essentiel et Pro, et les lignes sont vérifiées avant toute écriture.',
    fileName: 'patriviz-valorisations-template.csv',
    template: VALUATIONS_TEMPLATE,
    title: 'Importer des valorisations',
  },
  [PORTFOLIO_IMPORT_KINDS.positionsCsv]: {
    columns: [
      {
        column: 'position_label',
        description: 'Nom du support à créer.',
        required: true,
      },
      {
        column: 'asset_type',
        description:
          'Type de support. Valeurs acceptées : STOCK (action), ETF, FUND (fonds), OPCVM, SICAV, FCP, EURO_FUND (fonds euros), SCPI, BOND (obligation), CRYPTO, CASH (liquidités), OTHER (autre).',
        required: true,
      },
      {
        column: 'symbol',
        description: 'Code court optionnel, par exemple CW8, AI ou BTC.',
        required: false,
      },
      {
        column: 'isin',
        description:
          'Identifiant ISIN optionnel quand le support en possède un.',
        required: false,
      },
      {
        column: 'fund_provider',
        description: 'Gestionnaire du fonds ou du support.',
        required: false,
      },
      {
        column: 'fund_share_class',
        description: 'Part du fonds, si votre relevé la précise.',
        required: false,
      },
      {
        column: 'notes',
        description: 'Note libre affichée uniquement dans la prévisualisation.',
        required: false,
      },
      {
        column: 'scpi_share_price',
        description: 'Prix de part SCPI.',
        required: false,
      },
      {
        column: 'scpi_withdrawal_price',
        description: 'Prix de retrait SCPI.',
        required: false,
      },
      {
        column: 'bond_issuer',
        description: 'Émetteur de l’obligation.',
        required: false,
      },
      {
        column: 'bond_nominal_value',
        description: 'Valeur nominale de l’obligation.',
        required: false,
      },
      {
        column: 'bond_coupon_rate',
        description: 'Taux du coupon obligataire.',
        required: false,
      },
      {
        column: 'bond_maturity_date',
        description: 'Date d’échéance de l’obligation au format AAAA-MM-JJ.',
        required: false,
      },
      {
        column: 'crypto_network',
        description: 'Réseau crypto, par exemple Bitcoin ou Ethereum.',
        required: false,
      },
      {
        column: 'crypto_custody',
        description: 'Lieu de conservation, par exemple wallet ou plateforme.',
        required: false,
      },
    ],
    description:
      'Collez un CSV Patriviz de supports. Les imports CSV sont inclus avec les plans Essentiel et Pro, et les doublons par libellé ou ISIN sont bloqués avant création.',
    fileName: 'patriviz-supports-template.csv',
    template: createPositionImportTemplate(PORTFOLIO_POSITION_ASSET_TYPES.etf),
    title: 'Importer des supports',
  },
  [PORTFOLIO_IMPORT_KINDS.transactionsCsv]: {
    columns: [
      {
        column: 'date',
        description: 'Date de l’opération au format AAAA-MM-JJ.',
        required: true,
      },
      {
        column: 'type',
        description:
          'Type d’opération. Valeurs acceptées : VERSEMENT, RETRAIT, ACHAT, VENTE, DIVIDENDE, FRAIS, SOLDE_INITIAL (position initiale), SPLIT et REVERSE_SPLIT.',
        required: true,
      },
      {
        column: 'position_label',
        description:
          'Nom du support concerné pour les opérations liées à un support.',
        required: false,
      },
      {
        column: 'isin',
        description: 'Identifiant ISIN pour retrouver le support.',
        required: false,
      },
      {
        column: 'symbol',
        description: 'Code court pour retrouver le support.',
        required: false,
      },
      {
        column: 'quantity',
        description:
          'Quantité achetée, vendue ou utilisée pour une position initiale.',
        required: false,
      },
      {
        column: 'unit_price',
        description:
          'Ancien format accepté pour compatibilité. Laissez vide dans les nouveaux fichiers.',
        required: false,
      },
      {
        column: 'gross_amount',
        description: 'Montant total positif de l’opération, hors frais.',
        required: false,
      },
      {
        column: 'fees',
        description: 'Frais associés à l’opération.',
        required: false,
      },
      {
        column: 'currency',
        description: 'Devise du compte, actuellement EUR.',
        required: true,
      },
      {
        column: 'description',
        description: 'Texte libre affiché sur l’opération.',
        required: false,
      },
      {
        column: 'external_id',
        description: 'Référence d’import optionnelle pour éviter les doublons.',
        required: false,
      },
      {
        column: 'ratio_numerator',
        description:
          'Obligatoire pour SPLIT et REVERSE_SPLIT. Convention : quantité après = quantité avant × numérateur / dénominateur.',
        required: false,
      },
      {
        column: 'ratio_denominator',
        description:
          'Obligatoire pour SPLIT et REVERSE_SPLIT. Exemple : un regroupement 10 pour 1 utilise 1/10.',
        required: false,
      },
      {
        column: 'resulting_quantity',
        description:
          'Quantité finale indiquée par le courtier. Si vide, Patriviz la calcule avec un arrondi ROUND_HALF_UP à 8 décimales.',
        required: false,
      },
      {
        column: 'cash_in_lieu_amount',
        description:
          'Soulte nette reçue lors d’un REVERSE_SPLIT lorsque la quantité finale est inférieure à la quantité calculée. Ne créez pas une vente séparée.',
        required: false,
      },
      {
        column: 'intraday_order',
        description:
          'Ordre optionnel parmi les événements du même jour. À défaut, l’ordre des lignes du fichier est utilisé.',
        required: false,
      },
    ],
    description:
      'Collez un CSV Patriviz d’opérations. Les transactions, fractionnements et regroupements sont vérifiés et rejoués chronologiquement avant création.',
    fileName: 'patriviz-operations-template.csv',
    template: [
      'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id;ratio_numerator;ratio_denominator;resulting_quantity;cash_in_lieu_amount;intraday_order',
      [
        '2026-05-12',
        'VERSEMENT',
        '',
        '',
        '',
        '',
        '',
        '1000,00',
        '',
        'EUR',
        'Exemple fictif à remplacer',
        '',
        '',
        '',
        '',
        '',
        '',
      ].join(';'),
    ].join('\n'),
    title: 'Importer des opérations',
  },
} as const satisfies Record<
  PortfolioImportKind,
  {
    description: string;
    fileName: string;
    template: string;
    title: string;
    columns: readonly ImportTemplateColumnHelp[];
  }
>;

/**
 * Returns import copy with a position example accepted by the account's capabilities.
 * @param kind Selected import workflow.
 * @param accountKind Account envelope used to select a permitted asset type.
 * @returns Copy shared by the visible template, clipboard and download.
 */
export function getPortfolioImportCopy(
  kind: PortfolioImportKind,
  accountKind: PortfolioAccountKind,
) {
  const copy = importKindCopy[kind];
  if (kind !== PORTFOLIO_IMPORT_KINDS.positionsCsv) return copy;
  return {
    ...copy,
    template: createPositionImportTemplate(
      getDefaultPortfolioPositionAssetTypeForAccountKind(accountKind),
    ),
  };
}

/** Builds one fictional row using the same strict headers for every envelope. */
function createPositionImportTemplate(assetType: PortfolioPositionAssetType) {
  return [
    'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
    [
      `${PORTFOLIO_POSITION_ASSET_TYPE_LABELS[assetType]} exemple à remplacer`,
      assetType,
      '',
      '',
      '',
      '',
      'Exemple fictif à remplacer',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ].join(';'),
  ].join('\n');
}
