/**
 * @fileoverview Shared policy for metadata fields required by each portfolio
 * position type.
 */

import { PORTFOLIO_POSITION_ASSET_TYPES } from '@/lib/constants/portfolio';
import type { PortfolioPositionAssetType } from '@/lib/types/portfolio';

/**
 * Metadata field stored on a portfolio position to describe type-specific
 * characteristics.
 */
export type PortfolioPositionMetadataField =
  | 'bondCouponRate'
  | 'bondIssuer'
  | 'bondMaturityDate'
  | 'bondNominalValue'
  | 'cryptoCustody'
  | 'cryptoNetwork'
  | 'fundProvider'
  | 'fundShareClass'
  | 'scpiSharePrice'
  | 'scpiWithdrawalPrice';

/**
 * Input control family used to edit one position metadata field.
 */
export type PortfolioPositionMetadataFieldInputKind =
  | 'date'
  | 'money'
  | 'percent'
  | 'text';

/**
 * UI-facing definition for one position metadata field.
 */
export type PortfolioPositionMetadataFieldDefinition = {
  field: PortfolioPositionMetadataField;
  inputKind: PortfolioPositionMetadataFieldInputKind;
  label: string;
  placeholder?: string;
};

const FUND_LIKE_PORTFOLIO_POSITION_ASSET_TYPES = [
  PORTFOLIO_POSITION_ASSET_TYPES.fund,
  PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
  PORTFOLIO_POSITION_ASSET_TYPES.sicav,
  PORTFOLIO_POSITION_ASSET_TYPES.fcp,
  PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
] as const;

const REQUIRED_PORTFOLIO_POSITION_METADATA_FIELDS: Record<
  PortfolioPositionAssetType,
  readonly PortfolioPositionMetadataField[]
> = {
  [PORTFOLIO_POSITION_ASSET_TYPES.stock]: [],
  [PORTFOLIO_POSITION_ASSET_TYPES.etf]: [],
  [PORTFOLIO_POSITION_ASSET_TYPES.fund]: ['fundProvider'],
  [PORTFOLIO_POSITION_ASSET_TYPES.opcvm]: ['fundProvider'],
  [PORTFOLIO_POSITION_ASSET_TYPES.sicav]: ['fundProvider'],
  [PORTFOLIO_POSITION_ASSET_TYPES.fcp]: ['fundProvider'],
  [PORTFOLIO_POSITION_ASSET_TYPES.euroFund]: ['fundProvider'],
  [PORTFOLIO_POSITION_ASSET_TYPES.scpi]: [
    'scpiSharePrice',
    'scpiWithdrawalPrice',
  ],
  [PORTFOLIO_POSITION_ASSET_TYPES.bond]: [
    'bondIssuer',
    'bondNominalValue',
    'bondCouponRate',
    'bondMaturityDate',
  ],
  [PORTFOLIO_POSITION_ASSET_TYPES.crypto]: [],
  [PORTFOLIO_POSITION_ASSET_TYPES.cash]: [],
  [PORTFOLIO_POSITION_ASSET_TYPES.other]: [],
};

export const PORTFOLIO_POSITION_METADATA_FIELD_DEFINITIONS: Record<
  PortfolioPositionMetadataField,
  PortfolioPositionMetadataFieldDefinition
> = {
  bondCouponRate: {
    field: 'bondCouponRate',
    inputKind: 'percent',
    label: 'Coupon annuel (%)',
    placeholder: '3,25',
  },
  bondIssuer: {
    field: 'bondIssuer',
    inputKind: 'text',
    label: 'Émetteur',
    placeholder: 'État français, entreprise...',
  },
  bondMaturityDate: {
    field: 'bondMaturityDate',
    inputKind: 'date',
    label: 'Échéance',
  },
  bondNominalValue: {
    field: 'bondNominalValue',
    inputKind: 'money',
    label: 'Nominal',
    placeholder: '1 000',
  },
  cryptoCustody: {
    field: 'cryptoCustody',
    inputKind: 'text',
    label: 'Plateforme',
    placeholder: 'Coinbase, Kraken, Ledger, wallet personnel...',
  },
  cryptoNetwork: {
    field: 'cryptoNetwork',
    inputKind: 'text',
    label: 'Réseau',
    placeholder: 'Bitcoin, Ethereum, Polygon...',
  },
  fundProvider: {
    field: 'fundProvider',
    inputKind: 'text',
    label: 'Société de gestion',
    placeholder: 'Amundi, Carmignac, Suravenir...',
  },
  fundShareClass: {
    field: 'fundShareClass',
    inputKind: 'text',
    label: 'Classe / support',
    placeholder: 'Part C, part D, fonds euros...',
  },
  scpiSharePrice: {
    field: 'scpiSharePrice',
    inputKind: 'money',
    label: 'Prix de souscription',
    placeholder: '1 135',
  },
  scpiWithdrawalPrice: {
    field: 'scpiWithdrawalPrice',
    inputKind: 'money',
    label: 'Prix de retrait',
    placeholder: '1 021,50',
  },
};

export const PORTFOLIO_POSITION_METADATA_FIELD_ERROR_LABELS: Record<
  PortfolioPositionMetadataField,
  string
> = {
  bondCouponRate: 'coupon annuel',
  bondIssuer: 'émetteur',
  bondMaturityDate: 'échéance',
  bondNominalValue: 'nominal',
  cryptoCustody: 'plateforme',
  cryptoNetwork: 'réseau',
  fundProvider: 'société de gestion',
  fundShareClass: 'classe / support',
  scpiSharePrice: 'prix de souscription',
  scpiWithdrawalPrice: 'prix de retrait',
};

const PORTFOLIO_POSITION_METADATA_FIELDS_BY_ASSET_TYPE: Record<
  PortfolioPositionAssetType,
  readonly PortfolioPositionMetadataField[]
> = {
  [PORTFOLIO_POSITION_ASSET_TYPES.stock]: [],
  [PORTFOLIO_POSITION_ASSET_TYPES.etf]: [],
  [PORTFOLIO_POSITION_ASSET_TYPES.fund]: ['fundProvider', 'fundShareClass'],
  [PORTFOLIO_POSITION_ASSET_TYPES.opcvm]: ['fundProvider', 'fundShareClass'],
  [PORTFOLIO_POSITION_ASSET_TYPES.sicav]: ['fundProvider', 'fundShareClass'],
  [PORTFOLIO_POSITION_ASSET_TYPES.fcp]: ['fundProvider', 'fundShareClass'],
  [PORTFOLIO_POSITION_ASSET_TYPES.euroFund]: ['fundProvider', 'fundShareClass'],
  [PORTFOLIO_POSITION_ASSET_TYPES.scpi]: [
    'scpiSharePrice',
    'scpiWithdrawalPrice',
  ],
  [PORTFOLIO_POSITION_ASSET_TYPES.bond]: [
    'bondIssuer',
    'bondNominalValue',
    'bondCouponRate',
    'bondMaturityDate',
  ],
  [PORTFOLIO_POSITION_ASSET_TYPES.crypto]: ['cryptoNetwork', 'cryptoCustody'],
  [PORTFOLIO_POSITION_ASSET_TYPES.cash]: [],
  [PORTFOLIO_POSITION_ASSET_TYPES.other]: [],
};

/**
 * Returns whether one raw asset type is one of the fund-like French wrappers
 * followed by invested amount.
 *
 * @param assetType Raw position asset type.
 * @returns `true` for funds, OPCVM, SICAV, FCP, and fonds euros.
 */
export function isFundLikePortfolioPositionAssetType(assetType: string) {
  return FUND_LIKE_PORTFOLIO_POSITION_ASSET_TYPES.includes(
    assetType as (typeof FUND_LIKE_PORTFOLIO_POSITION_ASSET_TYPES)[number],
  );
}

/**
 * Lists the metadata fields required to create or update one position type.
 *
 * @param assetType Raw or validated position asset type.
 * @returns Required metadata fields, or an empty list for unknown types.
 */
export function getRequiredPortfolioPositionMetadataFields(assetType: string) {
  if (!isPortfolioPositionAssetType(assetType)) {
    return [];
  }

  return REQUIRED_PORTFOLIO_POSITION_METADATA_FIELDS[assetType];
}

/**
 * Lists metadata field definitions displayed by the position form for one type.
 *
 * @param assetType Raw or validated position asset type.
 * @returns Metadata field definitions in display order.
 */
export function getPortfolioPositionMetadataFieldDefinitions(
  assetType: string,
) {
  if (!isPortfolioPositionAssetType(assetType)) {
    return [];
  }

  return PORTFOLIO_POSITION_METADATA_FIELDS_BY_ASSET_TYPE[assetType].map(
    (field) => PORTFOLIO_POSITION_METADATA_FIELD_DEFINITIONS[field],
  );
}

/**
 * Returns whether one metadata field is required for a given position type.
 *
 * @param assetType Raw or validated position asset type.
 * @param field Metadata field to test.
 * @returns `true` when the field is required for this type.
 */
export function isPortfolioPositionMetadataFieldRequired(
  assetType: string,
  field: PortfolioPositionMetadataField,
) {
  return getRequiredPortfolioPositionMetadataFields(assetType).includes(field);
}

/**
 * Returns the help text shown next to the position type selector.
 *
 * @param assetType Raw position asset type.
 * @returns Type-aware help text.
 */
export function getPortfolioPositionAssetTypeHelp(assetType: string) {
  if (isFundLikePortfolioPositionAssetType(assetType)) {
    return 'Les fonds, OPCVM, SICAV, FCP et fonds euros sont suivis en montant. La société de gestion est requise pour identifier le support.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Une SCPI est suivie en nombre de parts. Les prix de souscription et de retrait sont requis pour contextualiser les valorisations.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return "Une obligation est suivie en nombre d'obligations. L'émetteur, le nominal, le coupon et l'échéance sont requis pour identifier le titre.";
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'Une crypto est suivie en quantité décimale avec une valeur totale en euros lors des valorisations.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash) {
    return 'Utilisez ce type seulement pour une poche de liquidités suivie comme position distincte du solde espèces calculé depuis les opérations.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.other) {
    return 'Utilisez ce type pour une ligne atypique suivie en montant lorsque les autres familles ne conviennent pas.';
  }

  return 'Les actions et ETF sont suivis en quantité entière avec un prix unitaire pour les opérations.';
}

/**
 * Returns the section description for type-specific position fields.
 *
 * @param assetType Raw position asset type.
 * @returns Type-aware section description.
 */
export function getPortfolioPositionSpecificSectionDescription(
  assetType: string,
) {
  if (isFundLikePortfolioPositionAssetType(assetType)) {
    return 'Renseignez la société de gestion. La classe ou le support reste optionnel quand il n’apparaît pas dans vos relevés.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'Renseignez les deux prix de part pour rendre les valorisations comparables à vos documents de souscription.';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.bond) {
    return "Renseignez les caractéristiques qui identifient l'obligation suivie.";
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'Renseignez le réseau et la plateforme ou le wallet si cela aide à distinguer vos lignes.';
  }

  return 'Aucune information supplémentaire n’est requise pour ce type.';
}

/**
 * Returns the symbol placeholder for one position type.
 *
 * @param assetType Raw position asset type.
 * @returns Type-aware symbol placeholder.
 */
export function getPortfolioPositionSymbolPlaceholder(assetType: string) {
  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto) {
    return 'BTC, ETH, SOL';
  }

  if (assetType === PORTFOLIO_POSITION_ASSET_TYPES.scpi) {
    return 'CORUM, IROKO...';
  }

  if (isFundLikePortfolioPositionAssetType(assetType)) {
    return 'Code support ou mnémonique';
  }

  return 'CW8, AI, VUSA';
}

/**
 * Returns the ISIN placeholder for one position type.
 *
 * @param assetType Raw position asset type.
 * @returns Type-aware ISIN placeholder.
 */
export function getPortfolioPositionIsinPlaceholder(assetType: string) {
  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.crypto ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.other
  ) {
    return 'Souvent non applicable';
  }

  return 'LU1681043599';
}

/**
 * Returns the empty metadata message for position types without extra fields.
 *
 * @param assetType Raw position asset type.
 * @returns Type-aware empty metadata message.
 */
export function getPortfolioPositionEmptyMetadataMessage(assetType: string) {
  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.stock ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.etf
  ) {
    return "Aucun champ complémentaire n'est nécessaire. Le symbole et l'ISIN suffisent généralement pour identifier la ligne.";
  }

  if (
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash ||
    assetType === PORTFOLIO_POSITION_ASSET_TYPES.other
  ) {
    return "Aucun champ complémentaire n'est nécessaire. Utilisez le nom pour préciser ce que cette ligne représente dans votre suivi.";
  }

  return null;
}

function isPortfolioPositionAssetType(
  value: string,
): value is PortfolioPositionAssetType {
  return Object.values(PORTFOLIO_POSITION_ASSET_TYPES).includes(
    value as PortfolioPositionAssetType,
  );
}
