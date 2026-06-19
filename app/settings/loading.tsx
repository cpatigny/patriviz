import { AppLoadingShell } from '@/components/app/app-loading-skeleton';
import { Card, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const SETTINGS_IDENTITY_ROW_KEYS = ['email', 'provider', 'created-at'] as const;
const SETTINGS_FORM_FIELD_KEYS = [
  'first-name',
  'last-name',
  'birth-date',
  'residence',
] as const;

/**
 * Loading state for the settings route while session-backed data is resolved.
 */
export default function SettingsLoading() {
  return (
    <AppLoadingShell pageClassName="max-w-4xl">
      <header className="border-b border-border pb-6">
        <div className="max-w-3xl space-y-4">
          <Skeleton className="h-9 w-48 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-24 rounded-full" />
            <Skeleton className="h-10 w-36 rounded-full" />
          </div>
          <div className="max-w-2xl space-y-2">
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-4/5 rounded-full" />
          </div>
        </div>
      </header>

      <section className="flex flex-col gap-4">
        <SettingsIdentityCardLoading />
        <SettingsDisplayNameCardLoading />
        <SettingsApplicationCardLoading />
        <SettingsFormCardLoading />
        <SettingsDataCardLoading />
        <SettingsSensitiveCardLoading />
      </section>
    </AppLoadingShell>
  );
}

function SettingsIdentityCardLoading() {
  return (
    <Card>
      <CardHeader layout="split" className="border-b border-border px-6 py-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-24 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64 max-w-full rounded-full" />
            <Skeleton className="h-4 w-96 max-w-full rounded-full" />
            <Skeleton className="h-4 w-72 max-w-full rounded-full" />
          </div>
        </div>
      </CardHeader>

      <div className="grid gap-0 divide-y divide-border">
        {SETTINGS_IDENTITY_ROW_KEYS.map((key) => (
          <article
            key={key}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 py-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
              <div className="min-w-0 space-y-2">
                <Skeleton className="h-4 w-24 rounded-full" />
                <Skeleton className="h-4 w-56 max-w-full rounded-full" />
              </div>
            </div>
            <Skeleton className="h-4 w-36 rounded-full" />
          </article>
        ))}
      </div>
    </Card>
  );
}

function SettingsFormCardLoading() {
  return (
    <Card>
      <CardHeader layout="split" className="border-b border-border px-6 py-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-24 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-56 max-w-full rounded-full" />
            <Skeleton className="h-4 w-96 max-w-full rounded-full" />
            <Skeleton className="h-4 w-80 max-w-full rounded-full" />
          </div>
        </div>
      </CardHeader>

      <div className="grid gap-4 px-6 py-6 sm:grid-cols-2">
        {SETTINGS_FORM_FIELD_KEYS.map((key) => (
          <div key={key} className="space-y-2">
            <Skeleton className="h-4 w-40 rounded-full" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        ))}
        <Skeleton className="h-11 w-40 rounded-xl sm:col-start-2 sm:justify-self-end" />
      </div>
    </Card>
  );
}

function SettingsDisplayNameCardLoading() {
  return (
    <Card>
      <CardHeader layout="split" className="border-b border-border px-6 py-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-20 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-52 max-w-full rounded-full" />
            <Skeleton className="h-4 w-96 max-w-full rounded-full" />
            <Skeleton className="h-4 w-72 max-w-full rounded-full" />
          </div>
        </div>
      </CardHeader>

      <div className="space-y-4 px-6 py-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-36 rounded-full" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-4 w-96 max-w-full rounded-full" />
        </div>
        <Skeleton className="h-10 w-44 rounded-xl" />
      </div>
    </Card>
  );
}

function SettingsApplicationCardLoading() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28 rounded-full" />
          <Skeleton className="h-7 w-80 max-w-full rounded-full" />
          <Skeleton className="h-4 w-96 max-w-full rounded-full" />
          <Skeleton className="h-4 w-72 max-w-full rounded-full" />
        </div>
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
          <div className="flex min-w-0 gap-3">
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
            <div className="min-w-0 space-y-2">
              <Skeleton className="h-4 w-56 max-w-full rounded-full" />
              <Skeleton className="h-4 w-96 max-w-full rounded-full" />
              <Skeleton className="h-4 w-64 max-w-full rounded-full" />
            </div>
          </div>
          <Skeleton className="h-10 w-40 rounded-xl" />
        </div>
      </div>
    </Card>
  );
}

function SettingsSensitiveCardLoading() {
  return (
    <Card className="border-red-500/50 bg-card px-6 py-6">
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40 rounded-full" />
          <Skeleton className="h-4 w-72 max-w-full rounded-full" />
        </div>
        <div className="rounded-[1.25rem] border border-red-500/35 bg-red-950/10 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-5 w-48 rounded-full" />
              <Skeleton className="h-4 w-96 max-w-full rounded-full" />
              <Skeleton className="h-4 w-64 max-w-full rounded-full" />
            </div>
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>
      </div>
    </Card>
  );
}

function SettingsDataCardLoading() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-7 w-52 rounded-full" />
          <Skeleton className="h-4 w-96 max-w-full rounded-full" />
          <Skeleton className="h-4 w-72 max-w-full rounded-full" />
        </div>
        <Skeleton className="h-10 w-48 rounded-xl" />
      </div>
    </Card>
  );
}
