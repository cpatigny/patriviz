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
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: 'Valeur du compte',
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
 * Educational copy that explains how operation and valuation data are used in
 * account calculations.
 */
export type AccountCalculationEducationCopy = {
  operationsTabDescription: string;
  valuationsTabDescription: string;
};

/**
 * Labels for the account-detail navigation and history sections.
 */
export type AccountDetailTabCopy = {
  operations: string;
  operation: string;
  operationsEmptyTitle: string;
  operationsFilterPlaceholder: string;
  valuations: string;
  valuation: string;
  valuationsEmptyTitle: string;
  valuationsHistoryTitle: string;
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
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return {
      archivedLabel: 'Valeur archivée',
      capitalizedPlural: 'Valeurs',
      emptyTitle: 'Aucune valeur disponible',
      fieldLabel: 'Valeur concernée',
      plural: 'valeurs',
      positionColumnLabel: 'Valeur',
      rowHeaderLabel: 'Valeur',
      singular: 'valeur',
    };
  }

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

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return {
      archivedLabel: 'Actif archivé',
      capitalizedPlural: 'Actifs',
      emptyTitle: 'Aucun actif disponible',
      fieldLabel: 'Actif concerné',
      plural: 'actifs',
      positionColumnLabel: 'Actif',
      rowHeaderLabel: 'Actif',
      singular: 'actif',
    };
  }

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

/**
 * Returns account-kind-specific guidance for the operation/valuation model.
 *
 * @param accountKind Account kind being rendered.
 * @returns Copy used by the account detail summary and history tabs.
 */
export function getAccountCalculationEducationCopy(
  accountKind: PortfolioAccountKind,
): AccountCalculationEducationCopy {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return {
      operationsTabDescription:
        'Ajoutez les intérêts reçus, versements et retraits seulement quand ils apparaissent réellement sur le compte.',
      valuationsTabDescription:
        'Ajoutez la valeur du compte visible sur votre relevé ou espace bancaire. Ce montant alimente le patrimoine total.',
    };
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return {
      operationsTabDescription:
        'Ajoutez les versements, retraits et intérêts qui expliquent l’évolution du solde relevé.',
      valuationsTabDescription:
        'Ajoutez le solde indiqué sur votre relevé bancaire. Ce montant devient la référence du compte.',
    };
  }

  if (behavior.presentationFamily === 'support') {
    return {
      operationsTabDescription:
        'Saisissez les versements, arbitrages, retraits, distributions et frais pour suivre les mouvements du compte.',
      valuationsTabDescription:
        'Saisissez la valeur des supports à une date pour mettre à jour les graphiques et la performance.',
    };
  }

  const quantityLabel =
    accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto
      ? 'les quantités crypto'
      : 'les quantités détenues';
  const valuedSubject =
    accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto
      ? 'vos crypto-actifs'
      : 'vos supports';

  return {
    operationsTabDescription: `Ajoutez ici vos mouvements : versements, achats, ventes, revenus et frais. Ils expliquent ${quantityLabel}, les liquidités et le prix de revient.`,
    valuationsTabDescription: `Saisissez la valeur de ${valuedSubject} à une date pour mettre à jour les graphiques et la performance.`,
  };
}

/**
 * Returns account-kind-specific tab labels without changing the underlying
 * route values.
 *
 * @param accountKind Account kind being rendered.
 * @returns Navigation and history labels for the account detail tabs.
 */
export function getAccountDetailTabCopy(
  accountKind: PortfolioAccountKind,
): AccountDetailTabCopy {
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return {
      operation: 'mouvement',
      operations: 'Mouvements',
      operationsEmptyTitle: 'Aucun mouvement pour le moment',
      operationsFilterPlaceholder: 'Tous les mouvements',
      valuation: 'valeur du compte',
      valuations: 'Historique des valeurs',
      valuationsEmptyTitle: 'Aucune valeur du compte pour le moment',
      valuationsHistoryTitle: 'Historique des valeurs',
    };
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return {
      operation: 'mouvement',
      operations: 'Mouvements',
      operationsEmptyTitle: 'Aucun mouvement pour le moment',
      operationsFilterPlaceholder: 'Tous les mouvements',
      valuation: 'solde relevé',
      valuations: 'Soldes relevés',
      valuationsEmptyTitle: 'Aucun solde relevé pour le moment',
      valuationsHistoryTitle: 'Historique des soldes relevés',
    };
  }

  return {
    operation: 'opération',
    operations: 'Opérations',
    operationsEmptyTitle: 'Aucune opération pour le moment',
    operationsFilterPlaceholder: 'Toutes les opérations',
    valuation: 'valorisation',
    valuations: 'Valorisations',
    valuationsEmptyTitle: 'Aucune valorisation pour le moment',
    valuationsHistoryTitle: 'Historique des valorisations',
  };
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
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
    return "La valeur du compte n'est pas encore disponible. Ajoutez-la dans l'historique des valeurs avant d'enregistrer un intérêt, un versement ou un retrait.";
  }

  const behavior = getPortfolioAccountBehavior(accountKind);

  if (behavior.presentationFamily === 'balance') {
    return "Le solde unique de ce compte n'est pas encore disponible. Initialisez le solde avant d'enregistrer un versement, un retrait ou un intérêt.";
  }

  if (behavior.presentationFamily === 'support') {
    return "Ajoutez d'abord un support dans ce compte pour enregistrer un versement, un arbitrage, un retrait ou une distribution.";
  }

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return 'Ajoutez d’abord un actif dans ce compte pour enregistrer une position initiale, un achat, une vente ou un revenu.';
  }

  return 'Créez d’abord un support dans ce compte pour enregistrer une position initiale, un achat, une vente ou un revenu.';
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

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return {
      description:
        "Créez un actif pour pouvoir y rattacher ensuite vos opérations de position initiale, d'achat, de vente ou de revenu.",
      title: 'Ajouter un actif',
      triggerLabel: 'Ajouter un actif',
    };
  }

  return {
    description:
      behavior.presentationFamily === 'support'
        ? 'Créez un support pour pouvoir y rattacher ensuite vos versements, arbitrages, retraits ou distributions.'
        : "Créez un support pour pouvoir y rattacher ensuite vos opérations de position initiale, d'achat, de vente ou de revenu.",
    title: 'Ajouter un support',
    triggerLabel: 'Ajouter un support',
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

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return {
      identificationDescription:
        'Nommez l’actif tel que vous voulez le retrouver dans le compte.',
      labelField: 'Nom de l’actif',
      labelPlaceholder: getPortfolioPositionLabelPlaceholder(accountKind),
      trackingDescription:
        'Le type d’actif détermine les champs proposés pour les opérations, les valorisations et les calculs.',
      typeField: 'Type d’actif',
    };
  }

  return {
    identificationDescription:
      behavior.presentationFamily === 'support'
        ? 'Nommez le support tel qu’il apparaît sur votre relevé.'
        : 'Nommez le support tel que vous voulez le retrouver dans le compte.',
    labelField: 'Nom du support',
    labelPlaceholder: getPortfolioPositionLabelPlaceholder(accountKind),
    trackingDescription:
      'Le type de support détermine les champs proposés pour les opérations, les valorisations et les calculs.',
    typeField: 'Type de support',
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

  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return {
      includeUnheldDescription:
        'Utile pour compléter une ancienne date de valorisation.',
      rowHeaderLabel: 'Actif',
      selectionDescription:
        'Les actifs que les opérations enregistrées indiquent comme vendus ou soldés à ce jour sont masqués par défaut.',
    };
  }

  return {
    includeUnheldDescription:
      behavior.presentationFamily === 'support'
        ? 'Utile pour compléter une ancienne date de valorisation.'
        : 'Utile pour compléter une ancienne date de valorisation.',
    rowHeaderLabel: 'Support',
    selectionDescription:
      'Les supports que les opérations enregistrées indiquent comme vendus ou soldés à ce jour sont masqués par défaut.',
  };
}
