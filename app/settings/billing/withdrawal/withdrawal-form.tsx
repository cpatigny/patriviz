'use client';

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from 'react';
import { useRouter } from 'next/navigation';
import { ActionButton, ActionLink } from '@/components/ui/action';
import { APP_ROUTES } from '@/lib/constants/routes';
import { parseWithdrawalResponse } from '@/lib/billing/withdrawal-response';
import type {
  WithdrawalPreview,
  WithdrawalReceipt,
} from '@/lib/types/withdrawal';

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
});
const failureMessage =
  'Impossible de confirmer le résultat. Rechargez cette page pour vérifier votre demande avant de réessayer.';

/** Displays the identified contract and sends an explicit withdrawal declaration. */
export function WithdrawalForm({
  preview,
  name,
  email,
}: {
  preview: WithdrawalPreview;
  name: string;
  email: string;
}) {
  const [declarantName, setDeclarantName] = useState(name);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] =
    useState<WithdrawalReceipt | null>(null);
  // Fresh server evidence wins; an in-flight POST survives same-contract refreshes.
  const receipt = displayedReceipt(preview, submittedReceipt);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !confirmed || !declarantName.trim()) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(APP_ROUTES.billingWithdrawal, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmed: true,
          name: declarantName.trim(),
          email,
          contractReference: preview.contractReference,
        }),
      });
      const body: unknown = await response.json();
      const accepted = response.ok ? parseWithdrawalResponse(body) : null;
      if (
        accepted &&
        accepted.contractReference === preview.contractReference
      ) {
        setSubmittedReceipt(accepted);
        return;
      }
      setError(
        body &&
          typeof body === 'object' &&
          'message' in body &&
          typeof body.message === 'string'
          ? body.message
          : failureMessage,
      );
    } catch {
      setError(failureMessage);
    } finally {
      setPending(false);
    }
  }

  if (receipt)
    return <WithdrawalAcknowledgment key={receipt.id} receipt={receipt} />;
  if (preview.status !== 'eligible') {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <p className="font-medium text-foreground">
          {preview.status === 'expired'
            ? 'Le délai de rétractation de cet abonnement est expiré.'
            : 'Aucun abonnement éligible ne peut être confirmé automatiquement.'}
        </p>
        <p className="text-sm leading-6 text-muted-foreground">
          Vous pouvez gérer le renouvellement depuis la facturation. Si vous
          pensez disposer encore d’un droit de rétractation, contactez le
          support pour faire examiner votre situation.
        </p>
        <ActionLink href={APP_ROUTES.support} variant="subtle">
          Contacter le support
        </ActionLink>
      </div>
    );
  }
  return (
    <form
      onSubmit={submit}
      className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-7"
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Abonnement concerné</dt>
          <dd className="mt-1 break-all font-medium">
            {preview.contractReference}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Souscription</dt>
          <dd className="mt-1 font-medium">
            {preview.concludedAt && dateFormat.format(preview.concludedAt)}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-muted-foreground">
            Date limite de rétractation — heure de Paris
          </dt>
          <dd className="mt-1 font-medium">
            {preview.deadlineAt && dateFormat.format(preview.deadlineAt)}
          </dd>
        </div>
      </dl>
      <div className="space-y-2 border-t border-border pt-5 text-sm leading-6 text-muted-foreground">
        <p>
          Votre abonnement payant prendra fin. Vos données seront conservées et
          les limites de l’offre gratuite s’appliqueront aux nouveaux ajouts.
        </p>
        <p>
          {preview.consentProrata
            ? 'Vous avez demandé l’activation immédiate du service. Le remboursement tiendra compte de la période payante déjà fournie, au prorata du temps écoulé. Les jours d’essai gratuits ne sont pas facturés.'
            : 'Aucune demande expresse d’activation immédiate applicable n’a été retrouvée : aucun prorata d’utilisation ne sera retenu sur les sommes à rembourser.'}
        </p>
        <p>
          Le montant sera calculé à partir des paiements reçus, en tenant compte
          des remboursements déjà effectués. Les situations nécessitant une
          vérification seront traitées par le support.
        </p>
      </div>
      <div className="space-y-4">
        <label
          className="block space-y-2 text-sm font-medium"
          htmlFor="withdrawal-name"
        >
          <span>Prénom et nom</span>
          <input
            id="withdrawal-name"
            autoComplete="name"
            required
            maxLength={160}
            value={declarantName}
            onChange={(event) => setDeclarantName(event.target.value)}
            disabled={pending}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>
        <div className="space-y-1 text-sm">
          <p className="font-medium">Adresse de réception de l’accusé</p>
          <p className="break-all text-muted-foreground">{email}</p>
        </div>
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-6">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            disabled={pending}
            className="mt-1 size-4 shrink-0 accent-accent"
          />
          <span>
            Je confirme vouloir me rétracter de cet abonnement Patriviz.
          </span>
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-app-danger-text">
          {error}
        </p>
      )}
      <ActionButton
        type="submit"
        disabled={pending || !confirmed || !declarantName.trim()}
      >
        {pending ? 'Enregistrement…' : 'Confirmer la rétractation'}
      </ActionButton>
      <p className="text-xs leading-5 text-muted-foreground">
        Un accusé de réception téléchargeable sera disponible après confirmation
        et envoyé par e-mail. Vous n’avez pas à justifier votre décision.
      </p>
    </form>
  );
}

/** Prefers fresh server evidence and only retains POST results for the displayed contract. */
function displayedReceipt(
  preview: WithdrawalPreview,
  submitted: WithdrawalReceipt | null,
) {
  if (preview.receipt) return preview.receipt;
  return submitted?.contractReference === preview.contractReference
    ? submitted
    : null;
}

/** Shows immutable acceptance separately from payment and email processing. */
export function WithdrawalAcknowledgment({
  receipt,
}: {
  receipt: WithdrawalReceipt;
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const refreshAttempts = useRef(0);
  const completed = receipt.status === 'COMPLETED';
  const awaitingUpdate =
    (!completed && receipt.status !== 'MANUAL_REVIEW') ||
    receipt.emailStatus !== 'sent';
  useEffect(() => {
    if (!awaitingUpdate || refreshing) return;
    const timer = window.setInterval(() => {
      if (
        document.visibilityState !== 'visible' ||
        refreshAttempts.current >= 20
      )
        return;
      refreshAttempts.current += 1;
      startRefresh(() => router.refresh());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [awaitingUpdate, refreshing, router]);
  return (
    <section
      aria-live="polite"
      className="space-y-4 rounded-2xl border border-border bg-card p-6"
    >
      <h2 className="text-xl font-semibold">Rétractation enregistrée</h2>
      <p className="text-sm text-muted-foreground">
        Demande reçue le {dateFormat.format(receipt.submittedAt)} (heure de
        Paris).
      </p>
      <p className="text-sm leading-6">
        {receipt.status === 'MANUAL_REVIEW'
          ? 'Votre demande est enregistrée. Le traitement du paiement nécessite une vérification par notre équipe.'
          : completed
            ? receipt.refundAmountCents > 0
              ? 'Stripe a confirmé le remboursement. Le délai d’apparition sur votre compte dépend de votre banque.'
              : 'Le traitement est terminé. Aucun montant supplémentaire ne reste à rembourser.'
            : 'Le traitement de votre abonnement et de votre remboursement est en cours. Votre date de demande est conservée.'}
      </p>
      {receipt.refundAmountCents > 0 && receipt.refundCurrency && (
        <p className="text-sm font-medium">
          Montant du remboursement :{' '}
          {new Intl.NumberFormat('fr-FR', {
            style: 'currency',
            currency: receipt.refundCurrency,
          }).format(receipt.refundAmountCents / 100)}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {receipt.emailStatus === 'sent'
          ? `L’accusé de réception a été transmis au service d’envoi pour ${receipt.email}.`
          : 'L’envoi de l’e-mail reste à confirmer. Vous pouvez dès maintenant conserver votre accusé de réception ci-dessous.'}
      </p>
      <ActionLink
        href={`${APP_ROUTES.billingWithdrawalReceipt}?id=${encodeURIComponent(receipt.id)}`}
        variant="surface"
      >
        Télécharger l’accusé de réception
      </ActionLink>
      <div>
        <ActionButton
          type="button"
          variant="subtle"
          disabled={refreshing}
          onClick={() => startRefresh(() => router.refresh())}
        >
          {refreshing ? 'Actualisation…' : 'Actualiser le suivi'}
        </ActionButton>
      </div>
      {receipt.status === 'MANUAL_REVIEW' && (
        <ActionLink href={APP_ROUTES.support} variant="subtle">
          Contacter le support
        </ActionLink>
      )}
      <p>
        <ActionLink href={APP_ROUTES.settingsBilling} variant="subtle">
          Retour à la facturation
        </ActionLink>
      </p>
    </section>
  );
}
