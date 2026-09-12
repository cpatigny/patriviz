import { ActionLink } from '@/components/ui/action';
import { APP_ROUTES } from '@/lib/constants/routes';
import type { findOwnedWithdrawalHistory } from '@/lib/billing/withdrawal-repository';

const historyDate = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
});

/** Renders owned receipt summaries and bounded history navigation. */
export function WithdrawalHistory({
  history,
  id,
  after,
}: {
  history: Awaited<ReturnType<typeof findOwnedWithdrawalHistory>>;
  id: string | undefined;
  after: string | undefined;
}) {
  if (!history.items.length && !after) return null;
  return (
    <section
      id="historique"
      aria-labelledby="withdrawal-history-title"
      className="space-y-4 border-t border-border pt-6"
    >
      <h2 id="withdrawal-history-title" className="text-xl font-semibold">
        Historique des rétractations
      </h2>
      <ul className="space-y-3">
        {history.items.map((item) => (
          <li
            key={item.id}
            className="space-y-2 rounded-xl border border-border bg-card p-4"
          >
            <p className="text-sm text-muted-foreground">
              Demande du {historyDate.format(item.submittedAt)}
            </p>
            <p className="break-all text-sm">
              Abonnement : {item.subscriptionId}
            </p>
            <ActionLink
              href={`${APP_ROUTES.settingsWithdrawal}?id=${encodeURIComponent(item.id)}`}
              variant="subtle"
              aria-label={`Consulter la rétractation de ${item.subscriptionId}`}
            >
              Consulter la demande
            </ActionLink>
          </li>
        ))}
      </ul>
      {history.nextCursor && (
        <ActionLink
          href={`${APP_ROUTES.settingsWithdrawal}?${new URLSearchParams({ ...(id ? { id } : {}), after: history.nextCursor }).toString()}#historique`}
          variant="subtle"
        >
          Demandes plus anciennes
        </ActionLink>
      )}
      {(after || id) && (
        <ActionLink
          href={`${APP_ROUTES.settingsWithdrawal}#historique`}
          variant="subtle"
        >
          Revenir aux demandes récentes
        </ActionLink>
      )}
    </section>
  );
}
