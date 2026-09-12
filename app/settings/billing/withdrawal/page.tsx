import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AppPage } from '@/components/app/app-page';
import { BackLink } from '@/components/ui/action';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { getWithdrawalPreview } from '@/lib/billing/withdrawal-workflow';
import { APP_ROUTES } from '@/lib/constants/routes';
import { WithdrawalForm } from './withdrawal-form';

export const metadata: Metadata = {
  title: 'Se rétracter de mon abonnement',
  robots: { index: false, follow: false },
};

/** Renders withdrawal independently of the new-terms acceptance gate. */
export default async function WithdrawalPage() {
  const profile = await getCurrentProfile();
  if (!profile)
    redirect(
      `${APP_ROUTES.login}?next=${encodeURIComponent(APP_ROUTES.settingsWithdrawal)}`,
    );
  const preview = await getWithdrawalPreview({
    profileId: profile.profile.id,
    userId: profile.userId,
  });
  return (
    <main className="min-h-screen bg-background text-foreground">
      <AppPage className="max-w-2xl">
        <header className="space-y-4">
          <BackLink href={APP_ROUTES.settingsBilling}>
            Retour à la facturation
          </BackLink>
          <h1 className="text-balance text-3xl font-semibold tracking-tight">
            Se rétracter de mon abonnement
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            Vous avez changé d’avis après votre souscription ? Exercez votre
            droit de rétractation ici, pendant le délai légal.
          </p>
        </header>
        <WithdrawalForm
          preview={preview}
          name={profile.profile.displayName ?? ''}
          email={profile.email}
        />
      </AppPage>
    </main>
  );
}
