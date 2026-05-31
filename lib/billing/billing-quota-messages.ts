/**
 * @fileoverview Shared quota-limit copy used by server actions and client UI.
 */

export const BILLING_QUOTA_ERROR_MESSAGES = {
  portfolioImports:
    'L’import CSV est réservé aux abonnés Essentiel et Pro. Vous pouvez continuer en saisie manuelle ou passer à Essentiel.',
  portfolioAccounts:
    'Votre plan actuel ne permet pas d’ajouter plus de portefeuilles. Passez à un plan supérieur depuis la facturation.',
  positions:
    'Votre plan actuel ne permet pas d’ajouter plus de supports. Passez à un plan supérieur depuis la facturation.',
  taxHistoryEntries:
    'Votre plan actuel ne permet pas d’ajouter plus de données fiscales. Passez à un plan supérieur depuis la facturation.',
  taxImports:
    'L’import CSV fiscal est réservé aux abonnés Essentiel et Pro. Vous pouvez continuer en saisie manuelle ou passer à Essentiel.',
  transactions:
    'Votre plan actuel ne permet pas d’ajouter plus d’opérations. Passez à un plan supérieur depuis la facturation.',
  valuations:
    'Votre plan actuel ne permet pas d’ajouter autant de valorisations. Passez à un plan supérieur depuis la facturation.',
} as const;

/**
 * Checks whether one action error is a billing quota limit.
 *
 * @param message User-facing action message.
 * @returns True when the message should display an upgrade CTA.
 */
export function isBillingQuotaErrorMessage(message: string | null | undefined) {
  return Object.values(BILLING_QUOTA_ERROR_MESSAGES).includes(
    message as (typeof BILLING_QUOTA_ERROR_MESSAGES)[keyof typeof BILLING_QUOTA_ERROR_MESSAGES],
  );
}
