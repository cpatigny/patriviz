/**
 * @fileoverview Account tax-history kind options and field policy helpers.
 */

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
} from '@/lib/constants/portfolio';
import type {
  PortfolioAccountSummary,
  PortfolioTaxLotKind,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';
import { LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY } from '@/lib/portfolio/tax/rules/portfolio-tax-rules';

export type TaxHistoryKindOption = {
  help: string;
  kind: PortfolioTaxLotKind;
  label: string;
};

export function getTaxHistoryKindOptions(
  accountKind: PortfolioAccountSummary['kind'],
): TaxHistoryKindOption[] {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pea
  ) {
    return [
      {
        help: 'Coût d’acquisition des titres pour cette ligne, frais inclus si connus. À renseigner seulement si l’achat n’est pas déjà présent dans l’historique Patriviz.',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityAcquisition,
        label: 'Prix de revient de titres',
      },
      {
        help: 'Part du coût d’acquisition consommée par une vente partielle ou totale, utile quand la vente vient d’un historique importé incomplet.',
        kind: PORTFOLIO_TAX_LOT_KINDS.securityDisposal,
        label: 'Cession de titres',
      },
      {
        help: 'Coût d’acquisition communiqué par l’établissement d’origine lors d’un transfert entrant.',
        kind: PORTFOLIO_TAX_LOT_KINDS.transferIn,
        label: 'Transfert entrant avec prix de revient',
      },
    ];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return [
      {
        help: 'Prix d’acquisition total de l’actif crypto.',
        kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
        label: 'Acquisition crypto',
      },
      {
        help: 'Montant encaissé lors d’une cession imposable crypto-fiat.',
        kind: PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal,
        label: 'Cession crypto',
      },
      {
        help: 'Montant de la conversion crypto-crypto à conserver dans l’historique.',
        kind: PORTFOLIO_TAX_LOT_KINDS.cryptoConversion,
        label: 'Conversion crypto',
      },
    ];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance) {
    return [
      {
        help: `Prime versée avant le ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}.`,
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium,
        label: `Prime avant ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`,
      },
      {
        help: `Prime versée à partir du ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}.`,
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium,
        label: `Prime depuis ${LIFE_INSURANCE_PREMIUM_REGIME_CUTOFF_DISPLAY}`,
      },
      {
        help: 'Produits imposables du contrat indiqués par l’assureur.',
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct,
        label: 'Produits taxables',
      },
      {
        help: 'Prélèvements sociaux déjà retenus par l’assureur.',
        kind: PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid,
        label: 'Prélèvements sociaux déjà payés',
      },
    ];
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.per) {
    return [
      {
        help: 'Versement PER déduit du revenu imposable.',
        kind: PORTFOLIO_TAX_LOT_KINDS.perDeductedPayment,
        label: 'Versement PER déduit',
      },
      {
        help: 'Versement PER non déduit du revenu imposable.',
        kind: PORTFOLIO_TAX_LOT_KINDS.perNonDeductedPayment,
        label: 'Versement PER non déduit',
      },
      {
        help: 'Versement employeur affecté au PER.',
        kind: PORTFOLIO_TAX_LOT_KINDS.perEmployerPayment,
        label: 'Versement employeur',
      },
    ];
  }

  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return [
      {
        help: 'Versement, abondement ou participation affecté au plan.',
        kind: PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment,
        label: 'Versement épargne salariale',
      },
      {
        help: 'Revenus ou plus-values indiqués par le gestionnaire.',
        kind: PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct,
        label: 'Produits du plan',
      },
    ];
  }

  return [];
}

export function getAmountFieldName(kind: string) {
  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  ) {
    return 'costBasisAmount';
  }

  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct ||
    kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct
  ) {
    return 'taxableProductAmount';
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid) {
    return 'socialContributionsPaidAmount';
  }

  return 'amount';
}

export function getAmountLabel(kind: string) {
  if (getAmountFieldName(kind) === 'costBasisAmount') {
    return 'Prix de revient';
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal) {
    return 'Prix de cession';
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion) {
    return 'Montant converti';
  }

  if (getAmountFieldName(kind) === 'taxableProductAmount') {
    return 'Produits taxables';
  }

  if (getAmountFieldName(kind) === 'socialContributionsPaidAmount') {
    return 'Prélèvements sociaux payés';
  }

  return 'Montant';
}

export function requiresPosition(kind: string) {
  return (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  );
}

export function requiresQuantity(kind: string) {
  return (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  );
}

export function requiresAvailabilityDate(kind: string) {
  return kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment;
}

export function supportsFeeAmount(kind: string) {
  return (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  );
}

export function getDefaultProductType(kind: string) {
  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion
  ) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.cryptoAsset;
  }

  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityAcquisition ||
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.transferIn
  ) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.security;
  }

  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment ||
    kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct
  ) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.employeeSavingsUnit;
  }

  if (supportsProductType(kind)) {
    return PORTFOLIO_TAX_LOT_PRODUCT_TYPES.unitLinked;
  }

  return '';
}

export function supportsProductType(kind: string) {
  return (
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceProduct ||
    kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsuranceSocialContributionsPaid
  );
}

export function getProductTypeLabel(value: string) {
  return (
    LIFE_INSURANCE_PRODUCT_TYPE_OPTIONS.find((option) => option.value === value)
      ?.label ?? 'Unités de compte'
  );
}

export function getTaxRegime(kind: string) {
  if (
    kind === PORTFOLIO_TAX_LOT_KINDS.securityDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoDisposal ||
    kind === PORTFOLIO_TAX_LOT_KINDS.cryptoConversion
  ) {
    return PORTFOLIO_TAX_LOT_REGIMES.capitalGains;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePre2017Premium) {
    return PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePre2017;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.lifeInsurancePost2017Premium) {
    return PORTFOLIO_TAX_LOT_REGIMES.lifeInsurancePost2017;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.perDeductedPayment) {
    return PORTFOLIO_TAX_LOT_REGIMES.deductedContribution;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.perNonDeductedPayment) {
    return PORTFOLIO_TAX_LOT_REGIMES.nonDeductedContribution;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsPayment) {
    return PORTFOLIO_TAX_LOT_REGIMES.employeeSavingsLocked;
  }

  if (kind === PORTFOLIO_TAX_LOT_KINDS.employeeSavingsProduct) {
    return PORTFOLIO_TAX_LOT_REGIMES.socialContributionsOnly;
  }

  return '';
}

export function getTaxLotKindLabel(kind: PortfolioTaxLotKind) {
  const option = ALL_KIND_OPTIONS.find((candidate) => candidate.kind === kind);

  return option?.label ?? kind;
}

export function getTaxLotKindHelp(kind: PortfolioTaxLotKind) {
  const option = ALL_KIND_OPTIONS.find((candidate) => candidate.kind === kind);

  return option?.help ?? '';
}

export function getTaxLotAmountValue(taxLot: PortfolioTaxLotSummary) {
  const amountFieldName = getAmountFieldName(taxLot.kind);

  if (amountFieldName === 'costBasisAmount') {
    return taxLot.costBasisAmount ?? '';
  }

  if (amountFieldName === 'taxableProductAmount') {
    return taxLot.taxableProductAmount ?? '';
  }

  if (amountFieldName === 'socialContributionsPaidAmount') {
    return taxLot.socialContributionsPaidAmount ?? '';
  }

  return taxLot.amount ?? '';
}

export function getCryptoDisposalMetadataValue(
  taxLot: PortfolioTaxLotSummary,
  key:
    | 'globalAcquisitionCostAmount'
    | 'globalPortfolioValueBeforeDisposalAmount',
) {
  const value = taxLot.metadata?.cryptoDisposal?.[key];

  return typeof value === 'string' ? value : '';
}

export function getDateInputValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function getTaxLotAmountSummaryItems(taxLot: PortfolioTaxLotSummary) {
  return [
    taxLot.amount
      ? { label: 'Montant', value: `${taxLot.amount} ${taxLot.currency}` }
      : null,
    taxLot.costBasisAmount
      ? {
          label: 'Prix de revient',
          value: `${taxLot.costBasisAmount} ${taxLot.currency}`,
        }
      : null,
    taxLot.feeAmount
      ? { label: 'Frais', value: `${taxLot.feeAmount} ${taxLot.currency}` }
      : null,
    taxLot.taxableProductAmount
      ? {
          label: 'Produits taxables',
          value: `${taxLot.taxableProductAmount} ${taxLot.currency}`,
        }
      : null,
    taxLot.socialContributionsPaidAmount
      ? {
          label: 'Prélèvements déjà payés',
          value: `${taxLot.socialContributionsPaidAmount} ${taxLot.currency}`,
        }
      : null,
    taxLot.quantity
      ? {
          label: 'Quantité',
          value: taxLot.quantity,
        }
      : null,
  ].filter((item): item is { label: string; value: string } => item !== null);
}

const ALL_KIND_OPTIONS = [
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.brokerage),
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.crypto),
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.lifeInsurance),
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.per),
  ...getTaxHistoryKindOptions(PORTFOLIO_ACCOUNT_KINDS.pee),
] as const;

export const LIFE_INSURANCE_PRODUCT_TYPE_OPTIONS = [
  {
    label: 'Fonds euros',
    value: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.euroFund,
  },
  {
    label: 'Unités de compte',
    value: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.unitLinked,
  },
  {
    label: 'Autre / non précisé',
    value: PORTFOLIO_TAX_LOT_PRODUCT_TYPES.other,
  },
] as const;
