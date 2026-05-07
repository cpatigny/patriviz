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

function isPortfolioPositionAssetType(
  value: string,
): value is PortfolioPositionAssetType {
  return Object.values(PORTFOLIO_POSITION_ASSET_TYPES).includes(
    value as PortfolioPositionAssetType,
  );
}
