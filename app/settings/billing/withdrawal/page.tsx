import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { AppPage } from '@/components/app/app-page';
import { BackLink } from '@/components/ui/action';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  getOwnedWithdrawalReceipt,
  getWithdrawalPreview,
} from '@/lib/billing/withdrawal-workflow';
import { findOwnedWithdrawalHistory } from '@/lib/billing/withdrawal-repository';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { APP_ROUTES } from '@/lib/constants/routes';
import { WithdrawalAcknowledgment, WithdrawalForm } from './withdrawal-form';
import { WithdrawalHistory } from './withdrawal-history';

const receiptId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/u);
const historyQuery = z.object({
  id: receiptId.optional(),
  after: receiptId.optional(),
});

export const metadata: Metadata = {
  title: 'Se rétracter de mon abonnement',
  robots: { index: false, follow: false },
};

/** Renders withdrawal independently of the new-terms acceptance gate. */
export default async function WithdrawalPage({
  searchParams = Promise.resolve({}),
}: {
  searchParams?: Promise<{ id?: string | string[]; after?: string | string[] }>;
} = {}) {
  requireLegacyBillingPage();
  const profile = await getCurrentProfile();
  if (!profile)
    redirect(
      `${APP_ROUTES.login}?next=${encodeURIComponent(APP_ROUTES.settingsWithdrawal)}`,
    );
  const query = historyQuery.safeParse(await searchParams);
  if (!query.success) notFound();
  const identity = {
    profileId: profile.profile.id,
    userId: profile.userId,
  };
  const { id, after } = query.data;
  const [preview, selected, history] = await Promise.all([
    id ? null : getWithdrawalPreview(identity),
    id ? getOwnedWithdrawalReceipt(identity, id) : null,
    findOwnedWithdrawalHistory(identity, after),
  ]);
  if (id && !selected) notFound();
  return (
    <main className="min-h-screen bg-background text-foreground">
      <AppPage className="max-w-2xl">
        <WithdrawalHeader selected={!!selected} />
        {selected ? (
          <WithdrawalAcknowledgment key={selected.id} receipt={selected} />
        ) : (
          preview && (
            <WithdrawalForm
              key={preview.contractReference}
              preview={preview}
              name={profile.profile.displayName ?? ''}
              email={profile.email}
            />
          )
        )}
        <WithdrawalHistory history={history} id={id} after={after} />
      </AppPage>
    </main>
  );
}

function requireLegacyBillingPage() {
  if (!isLegacyBillingEnabled()) redirect(APP_ROUTES.settings);
}

/** Identifies whether the page displays a declaration or an existing receipt. */
function WithdrawalHeader({ selected }: { selected: boolean }) {
  return (
    <header className="space-y-4">
      <BackLink href={APP_ROUTES.settingsBilling}>
        Retour à la facturation
      </BackLink>
      <h1 className="text-balance text-3xl font-semibold tracking-tight">
        {selected
          ? 'Suivi de ma rétractation'
          : 'Se rétracter de mon abonnement'}
      </h1>
      <p className="text-sm leading-6 text-muted-foreground">
        {selected
          ? 'Retrouvez le traitement de votre demande et son accusé de réception.'
          : 'Vous avez changé d’avis après votre souscription ? Exercez votre droit de rétractation ici, pendant le délai légal.'}
      </p>
    </header>
  );
}
