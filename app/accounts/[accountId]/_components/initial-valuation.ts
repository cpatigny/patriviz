/** @fileoverview Initial valuation eligibility and confirmation copy for onboarding. */
import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { getPortfolioAccountBehavior } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';
import { formatDateInputValue } from './portfolio-date-field';
/** Offer reuse only when every position has a known initial monetary value. */
export function getConfirmableInitialValuationValues({
  accountKind,
  initialValuationValuesByPositionId,
  positions,
}: {
  accountKind: PortfolioAccountKind;
  initialValuationValuesByPositionId: Record<string, string> | undefined;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return null;
  }

  if (positions.length === 0) {
    return null;
  }

  if (presentationFamily === 'balance' || presentationFamily === 'support') {
    const values = getInitialValuesByPositionIdFromHolding(positions);

    return Object.keys(values).length === positions.length ? values : null;
  }

  const values = getInitialValuesByPositionIdFromOpeningTransactions({
    initialValuationValuesByPositionId,
    positions,
  });

  return Object.keys(values).length === positions.length ? values : null;
}

/** Explain which original value the user can reuse for this envelope. */
export function getConfirmableInitialValuationCopy(
  accountKind: PortfolioAccountKind,
) {
  const presentationFamily =
    getPortfolioAccountBehavior(accountKind).presentationFamily;

  if (presentationFamily === 'support') {
    return {
      alternativeTitle: 'Ajouter une valeur du support',
      alternativeTriggerLabel: 'Saisir une autre valeur du support',
      description:
        'Le montant initial peut aussi servir de première valeur du support. Patriviz l’utilisera pour afficher ce support dans le patrimoine.',
      note: 'Choisissez une autre valeur seulement si votre relevé affiche déjà un montant différent.',
      reuseTitle: 'Réutiliser le montant initial',
      reuseTriggerLabel: 'Réutiliser ce montant',
    };
  }

  if (presentationFamily === 'position') {
    if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
      return {
        alternativeTitle: 'Ajouter une valorisation',
        alternativeTriggerLabel: 'Saisir une autre valorisation',
        description:
          'La valeur saisie avec la position initiale peut servir de première valorisation. Patriviz l’utilisera pour afficher cet actif dans le patrimoine.',
        note: 'Choisissez une autre valorisation seulement si votre relevé affiche déjà une valeur différente.',
        reuseTitle: 'Réutiliser la valeur initiale',
        reuseTriggerLabel: 'Réutiliser la valeur',
      };
    }

    return {
      alternativeTitle: 'Ajouter une valorisation',
      alternativeTriggerLabel: 'Saisir une autre valorisation',
      description:
        'La valeur saisie avec la position initiale peut servir de première valorisation. Patriviz l’utilisera pour afficher cette ligne dans le patrimoine.',
      note: 'Choisissez une autre valorisation seulement si votre relevé affiche déjà une valeur différente.',
      reuseTitle: 'Réutiliser la valeur initiale',
      reuseTriggerLabel: 'Réutiliser la valeur',
    };
  }

  return {
    alternativeTitle: 'Ajouter un solde relevé',
    alternativeTriggerLabel: 'Saisir un autre solde relevé',
    description:
      'Votre solde de départ peut aussi servir de premier solde relevé. Patriviz l’utilisera pour afficher la valeur du compte dans le patrimoine.',
    note: 'Choisissez un autre solde seulement si votre banque affiche déjà un montant différent.',
    reuseTitle: 'Réutiliser le solde de départ',
    reuseTriggerLabel: 'Réutiliser ce montant',
  };
}

/** Reuse the latest holding date, falling back to the opening date. */
export function getReusableInitialValuationDate({
  accountOpenedAt,
  positions,
}: {
  accountOpenedAt?: string | undefined;
  positions: PortfolioPositionHoldingSummary[];
}) {
  const latestHoldingTransactionAt = positions.reduce<Date | null>(
    (latestDate, position) => {
      if (!position.latestHoldingTransactionAt) {
        return latestDate;
      }

      if (!latestDate || position.latestHoldingTransactionAt > latestDate) {
        return position.latestHoldingTransactionAt;
      }

      return latestDate;
    },
    null,
  );

  return latestHoldingTransactionAt
    ? formatDateInputValue(latestHoldingTransactionAt)
    : accountOpenedAt;
}

function getInitialValuesByPositionIdFromHolding(
  positions: PortfolioPositionHoldingSummary[],
) {
  return Object.fromEntries(
    positions
      .filter(
        (position) =>
          position.holdingMetric === 'AMOUNT' &&
          position.hasHoldingHistory === true &&
          Number(position.holdingValue) > 0,
      )
      .map((position) => [position.id, position.holdingValue]),
  );
}

function getInitialValuesByPositionIdFromOpeningTransactions({
  initialValuationValuesByPositionId,
  positions,
}: {
  initialValuationValuesByPositionId: Record<string, string> | undefined;
  positions: PortfolioPositionHoldingSummary[];
}) {
  if (!initialValuationValuesByPositionId) {
    return {};
  }

  return Object.fromEntries(
    positions
      .map((position) => [
        position.id,
        initialValuationValuesByPositionId[position.id],
      ])
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}
