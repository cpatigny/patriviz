/** @fileoverview Read-only responsive withdrawal history shared by admin surfaces. */
import Link from 'next/link';
import { ChevronDown, Mail } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getAdminAccountRoute } from '@/lib/constants/routes';
import {
  ADMIN_WITHDRAWAL_EMAIL_LABELS,
  ADMIN_WITHDRAWAL_REFUND_LABELS,
  ADMIN_WITHDRAWAL_STATUS_LABELS,
  formatAdminWithdrawalDate,
  getAdminWithdrawalIssue,
  getAdminWithdrawalRefundSummary,
} from '@/lib/billing/admin-withdrawal-presentation';
import type { AdminWithdrawalSummary } from '@/lib/types/admin-withdrawal';

/**
 * Shows immutable declarations and separate processing/payment/email states.
 * @param props Already authorized, bounded repository summaries.
 * @returns Responsive history with keyboard-accessible evidence details.
 */
export function AdminWithdrawalsList({
  items,
  showUser = true,
}: {
  items: AdminWithdrawalSummary[];
  showUser?: boolean;
}) {
  if (!items.length)
    return (
      <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Aucune rétractation à afficher.
      </p>
    );
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      <div
        aria-hidden="true"
        className="hidden gap-6 bg-muted/40 px-6 py-3 text-xs font-medium text-muted-foreground lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.85fr)_minmax(0,1fr)]"
      >
        <span>{showUser ? 'Utilisateur et demande' : 'Demande'}</span>
        <span>Remboursement</span>
        <span>Suivi</span>
      </div>
      {items.map((item) => (
        <article
          key={item.id}
          className="p-4 sm:px-6 sm:py-5"
          aria-label={`Rétractation ${item.id}`}
        >
          <div className="grid grid-cols-2 gap-x-5 gap-y-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.85fr)_minmax(0,1fr)] lg:gap-6">
            <div className="col-span-2 min-w-0 space-y-2 lg:col-span-1">
              {showUser ? <WithdrawalUser item={item} /> : null}
              <p
                className={
                  showUser
                    ? 'text-xs tabular-nums text-muted-foreground'
                    : 'text-sm font-medium tabular-nums text-foreground'
                }
              >
                {formatAdminWithdrawalDate(item.submittedAt)}
              </p>
            </div>
            <RefundSummary item={item} />
            <div className="min-w-0 space-y-2.5">
              <p className="text-xs text-muted-foreground lg:sr-only">Suivi</p>
              <Badge
                className="max-w-full"
                variant={getTreatmentBadgeVariant(item.status)}
              >
                {ADMIN_WITHDRAWAL_STATUS_LABELS[item.status]}
              </Badge>
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <Mail aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                <span className="sr-only">Accusé de réception : </span>
                <Badge
                  className="max-w-full rounded-md px-0 py-0 font-normal"
                  variant={
                    ['failed', 'not_configured'].includes(item.emailStatus)
                      ? 'reliabilityLow'
                      : 'neutral'
                  }
                >
                  {ADMIN_WITHDRAWAL_EMAIL_LABELS[item.emailStatus] ??
                    'État à vérifier'}
                </Badge>
              </div>
            </div>
          </div>
          <WithdrawalDetails item={item} />
        </article>
      ))}
    </div>
  );
}

function WithdrawalUser({ item }: { item: AdminWithdrawalSummary }) {
  return (
    <div className="space-y-1 text-sm">
      <p className="break-words font-semibold text-foreground">{item.name}</p>
      {item.accountExists ? (
        <Link
          href={getAdminAccountRoute(item.userId)}
          className="break-all text-muted-foreground underline decoration-transparent underline-offset-4 hover:text-foreground hover:decoration-border focus-visible:outline focus-visible:outline-2"
        >
          {item.email}
        </Link>
      ) : (
        <>
          <p className="break-all text-foreground">{item.email}</p>
          <p className="text-xs text-muted-foreground">Compte supprimé</p>
        </>
      )}
    </div>
  );
}

function RefundSummary({ item }: { item: AdminWithdrawalSummary }) {
  const amount = getAdminWithdrawalRefundSummary(item);
  const fullyConfirmed =
    item.refunds.length > 0 &&
    item.refunds.every((refund) => refund.status === 'succeeded');
  return (
    <div className="min-w-0 space-y-2 text-sm">
      <p className="text-xs text-muted-foreground lg:sr-only">Remboursement</p>
      {amount.confirmed ? (
        <p className="font-semibold tabular-nums text-foreground">
          Confirmé : {amount.confirmed}
        </p>
      ) : null}
      {amount.planned && !fullyConfirmed ? (
        <p className="tabular-nums text-foreground">Prévu : {amount.planned}</p>
      ) : !amount.planned ? (
        <p className="text-muted-foreground">
          {item.paymentPlanAt
            ? 'Aucun montant à rembourser'
            : 'Montant non déterminé'}
        </p>
      ) : null}
    </div>
  );
}

function WithdrawalDetails({ item }: { item: AdminWithdrawalSummary }) {
  const issue = getAdminWithdrawalIssue(item.errorCode);
  return (
    <details className="group mt-3">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded py-1 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        Détails de la demande
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="mt-3 space-y-5 border-t border-border pt-5">
        {issue ? (
          <p className="text-sm leading-6 text-foreground">{issue}</p>
        ) : null}
        <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
          <Detail label="Référence de la demande" value={item.id} />
          <Detail label="Référence du contrat" value={item.subscriptionId} />
          <Detail
            label="Souscription"
            value={formatAdminWithdrawalDate(item.concludedAt)}
          />
          <Detail
            label="Date limite de rétractation"
            value={formatAdminWithdrawalDate(item.deadlineAt)}
          />
          <Detail
            label="Annulation Stripe"
            value={
              item.canceledAt
                ? formatAdminWithdrawalDate(item.canceledAt)
                : 'Non confirmée'
            }
          />
          <Detail
            label="Dernière tentative d’e-mail"
            value={formatAdminWithdrawalDate(item.emailLastAttemptAt)}
          />
          <Detail
            label="Envoi accepté par le prestataire"
            value={formatAdminWithdrawalDate(item.emailSentAt)}
          />
        </dl>
        {item.refunds.length ? (
          <ul className="space-y-3" aria-label="Opérations de remboursement">
            {item.refunds.map((refund) => (
              <li
                key={refund.id}
                className="space-y-1 border-t border-border pt-3 text-sm text-foreground"
              >
                <p>
                  {new Intl.NumberFormat('fr-FR', {
                    style: 'currency',
                    currency: refund.currency.toUpperCase(),
                  }).format(refund.amountCents / 100)}{' '}
                  ·{' '}
                  {ADMIN_WITHDRAWAL_REFUND_LABELS[refund.status] ??
                    'État à vérifier'}
                </p>
                <p className="break-all font-mono text-xs text-muted-foreground">
                  {refund.stripeRefundId ?? 'Référence Stripe non disponible'}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-xs leading-5 text-muted-foreground">
          Dates à l’heure de Paris. Un envoi accepté par le prestataire ne
          confirme pas la livraison dans la boîte de réception.
        </p>
      </div>
    </details>
  );
}

/** Keeps settled, pending and intervention states visually distinct in both themes. */
function getTreatmentBadgeVariant(status: AdminWithdrawalSummary['status']) {
  if (status === 'COMPLETED') return 'reliabilityHigh';
  return status === 'MANUAL_REVIEW' ? 'reliabilityLow' : 'neutral';
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-foreground">{value}</dd>
    </div>
  );
}
