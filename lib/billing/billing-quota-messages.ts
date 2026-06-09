/**
 * @fileoverview Shared quota-limit copy used by server actions and client UI.
 */

export const BILLING_QUOTA_ERROR_MESSAGES = {
  portfolioImports:
    'L’import CSV est réservé aux abonnés Essentiel et Pro. Vous pouvez continuer en saisie manuelle ou passer à Essentiel.',
  portfolioAccounts:
    'Votre plan actuel ne permet pas d’ajouter plus de comptes suivis. Passez à un plan supérieur depuis la facturation.',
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

export type BillingQuotaErrorKey = keyof typeof BILLING_QUOTA_ERROR_MESSAGES;

export const BILLING_SAFETY_CAP_ERROR_MESSAGES = {
  portfolioAccounts:
    'Le profil a atteint le nombre maximal de comptes suivis autorisé par Patriviz.',
  positions:
    'Le profil a atteint le nombre maximal de supports autorisé par Patriviz.',
  taxHistoryEntries:
    'Le profil a atteint le nombre maximal de données fiscales autorisé par Patriviz.',
  transactions:
    'Le profil a atteint le nombre maximal d’opérations autorisé par Patriviz.',
  valuations:
    'Le profil a atteint le nombre maximal de valorisations autorisé par Patriviz.',
} as const;

/**
 * Returns the quota category associated with a user-facing action message.
 *
 * @param message User-facing action message.
 * @returns Matching quota key, or null when the message is unrelated to billing.
 */
export function getBillingQuotaErrorKey(
  message: string | null | undefined,
): BillingQuotaErrorKey | null {
  if (!message) {
    return null;
  }

  for (const [key, quotaMessage] of Object.entries(
    BILLING_QUOTA_ERROR_MESSAGES,
  )) {
    if (message === quotaMessage) {
      return key as BillingQuotaErrorKey;
    }
  }

  return null;
}

/**
 * Checks whether one action error is a billing quota limit.
 *
 * @param message User-facing action message.
 * @returns True when the message should display an upgrade CTA.
 */
export function isBillingQuotaErrorMessage(message: string | null | undefined) {
  return getBillingQuotaErrorKey(message) !== null;
}
