/**
 * @fileoverview Account-detail presentation copy derived from account behavior.
 */

import { PORTFOLIO_ACCOUNT_KINDS } from '@/lib/constants/portfolio';
import { getPortfolioAccountBehavior } from '@/lib/portfolio/portfolio-account-behavior';
import type { PortfolioAccountKind } from '@/lib/types/portfolio';

const PORTFOLIO_POSITION_LABEL_PLACEHOLDERS = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: 'Amundi MSCI World',
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]: 'Eligible PEA-PME',
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: 'Fonds euros Suravenir',
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: 'Air Liquide',
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: 'Bitcoin',
  [PORTFOLIO_ACCOUNT_KINDS.per]: 'Fonds euros Suravenir',
  [PORTFOLIO_ACCOUNT_KINDS.pee]: 'FCPE monétaire',
  [PORTFOLIO_ACCOUNT_KINDS.perco]: 'FCPE monétaire',
  [PORTFOLIO_ACCOUNT_KINDS.livretA]: 'Solde du compte',
  [PORTFOLIO_ACCOUNT_KINDS.ldds]: 'Solde du compte',
  [PORTFOLIO_ACCOUNT_KINDS.lep]: 'Solde du compte',
  [PORTFOLIO_ACCOUNT_KINDS.pel]: 'Solde du compte',
  [PORTFOLIO_ACCOUNT_KINDS.cel]: 'Solde du compte',
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: 'Solde du compte',
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: 'Solde du compte',
} as const satisfies Record<PortfolioAccountKind, string>;

/**
 * Copy used when a transaction or valuation targets the tracked account unit.
 */
export type AccountDetailSubjectCopy = {
  archivedLabel: string;
  capitalizedPlural: string;
  emptyTitle: string;
  fieldLabel: string;
  plural: string;
  positionColumnLabel: string;
  rowHeaderLabel: string;
  singular: string;
};

/**
 * Returns the account-detail subject wording for one account kind.
 *
 * @param accountKind Account kind being rendered.
 * @returns Subject labels for position/support/balance wording.
 */
export function getAccountDetailSubjectCopy(
  accountKind: PortfolioAccountKind,
): AccountDetailSubjectCopy {
  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return {
      archivedLabel: 'Solde archivé',
      capitalizedPlural: 'Soldes',
      emptyTitle: 'Aucun solde disponible',
      fieldLabel: 'Solde concerné',
      plural: 'soldes',
      positionColumnLabel: 'Solde',
      rowHeaderLabel: 'Solde',
      singular: 'solde',
    };
  }

  if (behavior.presentationFamily === 'support') {
    return {
      archivedLabel: 'Support archivé',
      capitalizedPlural: 'Supports',
      emptyTitle: 'Aucun support disponible',
      fieldLabel: 'Support concerné',
      plural: 'supports',
      positionColumnLabel: 'Support',
      rowHeaderLabel: 'Support',
      singular: 'support',
    };
  }

  return {
    archivedLabel: 'Position archivée',
    capitalizedPlural: 'Positions',
    emptyTitle: 'Aucune position disponible',
    fieldLabel: 'Position concernée',
    plural: 'positions',
    positionColumnLabel: 'Position',
    rowHeaderLabel: 'Position',
    singular: 'position',
  };
}

/**
 * Returns the transaction empty-state description for one account kind.
 *
 * @param accountKind Account kind being rendered.
 * @returns User-facing empty-state copy.
 */
export function getTransactionsEmptyDescription(
  accountKind: PortfolioAccountKind,
) {
  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return 'Commencez par enregistrer le solde initial, puis les versements, retraits et intérêts déjà passés sur ce compte.';
  }

  if (behavior.presentationFamily === 'support') {
    return 'Commencez par enregistrer les versements, arbitrages, déblocages, distributions ou frais déjà passés sur ce plan.';
  }

  return 'Commencez par enregistrer les versements, retraits, revenus de positions ou frais déjà passés sur ce compte.';
}

/**
 * Returns the no-target notice description for transaction creation.
 *
 * @param accountKind Account kind being rendered.
 * @returns User-facing warning copy.
 */
export function getMissingTransactionSubjectDescription(
  accountKind: PortfolioAccountKind,
) {
  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return "Le solde unique de ce compte n'est pas encore disponible. Initialisez le solde avant d'enregistrer un versement, un retrait ou un intérêt.";
  }

  if (behavior.presentationFamily === 'support') {
    return "Ajoutez d'abord un support dans ce plan pour enregistrer un versement, un arbitrage, un déblocage ou une distribution.";
  }

  return 'Créez d’abord une position dans ce compte pour enregistrer un solde initial, un achat, une vente ou un revenu.';
}

/**
 * Returns copy for the add-position dialog trigger and header.
 *
 * @param accountKind Account kind being rendered.
 * @returns Dialog title, description, and trigger label.
 */
export function getAddPortfolioPositionDialogCopy(
  accountKind: PortfolioAccountKind,
) {
  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'support') {
    return {
      description:
        'Créez un support du plan pour pouvoir y rattacher ensuite vos versements, arbitrages, déblocages ou distributions.',
      title: 'Ajouter un support',
      triggerLabel: 'Ajouter un support',
    };
  }

  return {
    description:
      "Créez une ligne d'actif pour pouvoir y rattacher ensuite vos opérations de solde initial, d'achat, de vente ou de revenu.",
    title: 'Ajouter une position',
    triggerLabel: 'Ajouter une position',
  };
}

/**
 * Returns account-specific copy for the position/support form fields.
 *
 * @param accountKind Account kind being rendered.
 * @returns Form section descriptions and field labels.
 */
export function getPortfolioPositionFormCopy(
  accountKind: PortfolioAccountKind,
) {
  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'support') {
    return {
      identificationDescription:
        'Nommez le support tel qu’il apparaît sur votre relevé du plan.',
      labelField: 'Nom du support',
      labelPlaceholder: getPortfolioPositionLabelPlaceholder(accountKind),
      trackingDescription:
        'Le type de support détermine les champs proposés pour les opérations, les valorisations et les calculs.',
      typeField: 'Type de support',
    };
  }

  return {
    identificationDescription:
      'Nommez la ligne telle que vous voulez la retrouver dans le compte.',
    labelField: 'Nom de la position',
    labelPlaceholder: getPortfolioPositionLabelPlaceholder(accountKind),
    trackingDescription:
      'Le type détermine les champs proposés pour les opérations, les valorisations et les calculs.',
    typeField: 'Type de position',
  };
}

function getPortfolioPositionLabelPlaceholder(
  accountKind: PortfolioAccountKind,
) {
  return PORTFOLIO_POSITION_LABEL_PLACEHOLDERS[accountKind];
}

/**
 * Returns valuation-form copy that changes by account subject family.
 *
 * @param accountKind Account kind being rendered.
 * @returns User-facing valuation form labels and helper copy.
 */
export function getPortfolioValuationFormCopy(
  accountKind: PortfolioAccountKind,
) {
  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return {
      includeUnheldDescription:
        'Utile pour compléter une ancienne date de solde.',
      rowHeaderLabel: 'Solde',
      selectionDescription: 'Renseignez le solde du compte à la date choisie.',
    };
  }

  if (behavior.presentationFamily === 'support') {
    return {
      includeUnheldDescription:
        'Utile pour compléter une ancienne date de valorisation du plan.',
      rowHeaderLabel: 'Support',
      selectionDescription:
        'Les supports que les opérations enregistrées indiquent comme sortis ou soldés à ce jour sont masqués par défaut.',
    };
  }

  return {
    includeUnheldDescription:
      'Utile pour compléter une ancienne date de valorisation.',
    rowHeaderLabel: 'Position',
    selectionDescription:
      'Les positions que les opérations enregistrées indiquent comme vendues ou soldées à ce jour sont masquées par défaut.',
  };
}
