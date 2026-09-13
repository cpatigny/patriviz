'use client';

import { Search } from 'lucide-react';
import { ActionButton, ActionLink } from '@/components/ui/action';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  ADMIN_WITHDRAWAL_STATUS_LABELS,
  getAdminWithdrawalsHref,
} from '@/lib/billing/admin-withdrawal-presentation';
import type { AdminWithdrawalFilters } from '@/lib/types/admin-withdrawal';

const statusItems = [
  { value: 'all', label: 'Tous les états' },
  ...Object.entries(ADMIN_WITHDRAWAL_STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

/** Submits read-only GET filters while preserving the optional account scope. */
export function WithdrawalFiltersForm({
  filters,
}: {
  filters: AdminWithdrawalFilters;
}) {
  const scope =
    filters.userId && filters.profileId
      ? { userId: filters.userId, profileId: filters.profileId }
      : {};
  return (
    <form
      action={APP_ROUTES.adminWithdrawals}
      method="get"
      className="space-y-3"
    >
      {scope.userId ? (
        <>
          <input type="hidden" name="userId" value={scope.userId} />
          <input type="hidden" name="profileId" value={scope.profileId} />
        </>
      ) : null}
      <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_minmax(14rem,0.55fr)_auto]">
        <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-1">
          <label
            htmlFor="withdrawal-search"
            className="block text-xs font-medium text-muted-foreground"
          >
            Rechercher une demande
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="withdrawal-search"
              name="q"
              type="search"
              maxLength={160}
              defaultValue={filters.query ?? ''}
              placeholder="E-mail, nom ou référence"
              className="bg-card pl-10"
            />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <label
            id="withdrawal-status-label"
            className="block text-xs font-medium text-muted-foreground"
          >
            État du traitement
          </label>
          <Select
            name="status"
            defaultValue={filters.status ?? 'all'}
            items={statusItems}
          >
            <SelectTrigger
              aria-labelledby="withdrawal-status-label"
              className="w-full rounded-xl bg-card px-4 leading-5 data-[size=lg]:py-[0.6875rem]"
              size="lg"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <ActionButton type="submit" variant="primary">
          Appliquer
        </ActionButton>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
          <Checkbox
            name="attention"
            value="1"
            defaultChecked={filters.attention ?? false}
          />
          À vérifier uniquement
        </label>
        <ActionLink
          href={getAdminWithdrawalsHref(scope)}
          variant="ghost"
          size="compact"
        >
          Réinitialiser
        </ActionLink>
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer rounded py-2 underline decoration-border underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
            Quels cas sont à vérifier ?
          </summary>
          <p className="max-w-2xl pb-2 leading-5">
            Traitements manuels, remboursements en échec ou nécessitant une
            action, e-mails en échec ou non configurés.
          </p>
        </details>
      </div>
    </form>
  );
}
