/** @fileoverview Validated admin navigation and honest withdrawal status/money labels. */
import { z } from 'zod';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { WithdrawalStatus } from '@/lib/types/withdrawal';
import type { AdminWithdrawalFilters } from '@/lib/types/admin-withdrawal';

export const ADMIN_WITHDRAWAL_STATUS_LABELS: Record<WithdrawalStatus, string> =
  {
    ACCEPTED: 'Demande reçue',
    PROCESSING: 'Traitement en cours',
    PENDING_REFUND: 'Remboursement en attente',
    COMPLETED: 'Traitement terminé',
    MANUAL_REVIEW: 'Vérification manuelle',
  };
export const ADMIN_WITHDRAWAL_EMAIL_LABELS: Record<string, string> = {
  pending: 'À envoyer',
  sent: 'Envoi accepté',
  failed: 'Échec d’envoi',
  not_configured: 'Envoi non configuré',
};
export const ADMIN_WITHDRAWAL_REFUND_LABELS: Record<string, string> = {
  planned: 'Prévu',
  pending: 'En attente',
  succeeded: 'Confirmé par Stripe',
  failed: 'Échec',
  canceled: 'Annulé',
  requires_action: 'Action requise',
};

const optionalIdentifier = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,128}$/)
  .optional();
const searchSchema = z
  .object({
    q: z.string().trim().max(160).optional(),
    status: z
      .enum([
        'all',
        'ACCEPTED',
        'PROCESSING',
        'PENDING_REFUND',
        'COMPLETED',
        'MANUAL_REVIEW',
      ])
      .optional(),
    attention: z.literal('1').optional(),
    after: z.string().min(1).max(2048).optional(),
    userId: optionalIdentifier,
    profileId: optionalIdentifier,
  })
  .refine((value) => Boolean(value.userId) === Boolean(value.profileId));

/**
 * Validates URL values before they can reach the admin repository.
 * @param input Next.js search parameters, including possible repeated values.
 * @returns Bounded filters or null for malformed input.
 */
export function parseAdminWithdrawalSearchParams(
  input: Record<string, string | string[] | undefined>,
): AdminWithdrawalFilters | null {
  const result = searchSchema.safeParse(input);
  if (!result.success) return null;
  const data = result.data;
  return {
    ...(data.q ? { query: data.q } : {}),
    ...(data.status && data.status !== 'all' ? { status: data.status } : {}),
    ...(data.attention ? { attention: true } : {}),
    ...(data.after ? { after: data.after } : {}),
    ...(data.userId && data.profileId
      ? { userId: data.userId, profileId: data.profileId }
      : {}),
  };
}

/**
 * Builds an encoded link while retaining the current search and user scope.
 * @param filters Validated filters and optional pagination cursor.
 * @returns Relative admin URL.
 */
export function getAdminWithdrawalsHref(
  filters: AdminWithdrawalFilters = {},
): string {
  const params = new URLSearchParams();
  if (filters.query) params.set('q', filters.query);
  if (filters.status) params.set('status', filters.status);
  if (filters.attention) params.set('attention', '1');
  if (filters.userId) params.set('userId', filters.userId);
  if (filters.profileId) params.set('profileId', filters.profileId);
  if (filters.after) params.set('after', filters.after);
  return `${APP_ROUTES.adminWithdrawals}${params.size ? `?${params}` : ''}`;
}

/**
 * Separates planned money from provider-confirmed money, without mixing currencies.
 * @param record Persisted refund intentions and payment-plan completion date.
 * @returns Formatted currency groups; null means absent/unconfirmed, never zero paid.
 */
export function getAdminWithdrawalRefundSummary(record: {
  paymentPlanAt: Date | null;
  refunds: Array<{ amountCents: number; currency: string; status: string }>;
}) {
  return {
    planned: formatRefundGroups(record.refunds),
    confirmed: formatRefundGroups(
      record.refunds.filter((refund) => refund.status === 'succeeded'),
    ),
  };
}

/** Aggregates only within each currency; no currency conversion is implied. */
function formatRefundGroups(
  refunds: Array<{ amountCents: number; currency: string }>,
): string | null {
  const totals = new Map<string, number>();
  for (const refund of refunds)
    totals.set(
      refund.currency,
      (totals.get(refund.currency) ?? 0) + refund.amountCents,
    );
  return totals.size
    ? Array.from(totals, ([currency, amount]) =>
        new Intl.NumberFormat('fr-FR', {
          style: 'currency',
          currency: currency.toUpperCase(),
        }).format(amount / 100),
      ).join(' · ')
    : null;
}

/**
 * Formats persisted dates consistently with the consumer receipt.
 * @param date Optional timestamp.
 * @returns A Paris-local timestamp or explicit missing value.
 */
export function formatAdminWithdrawalDate(date: Date | null): string {
  return date
    ? new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Europe/Paris',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
    : 'Non renseigné';
}

/** Maps fixed internal processing codes to safe support guidance. */
export function getAdminWithdrawalIssue(
  errorCode: string | null,
): string | null {
  if (!errorCode) return null;
  if (errorCode === 'REFUND_FAILED')
    return 'Le remboursement a échoué ou a été annulé. Vérifiez son état dans Stripe.';
  if (errorCode === 'ADMIN_REFUND_IN_PROGRESS')
    return 'Une opération administrative de remboursement existe déjà. Vérifiez-la avant toute intervention.';
  return 'Le traitement nécessite une vérification. Consultez les références de cette demande et son état dans Stripe.';
}
