'use client';

import { type FormEvent, useId, useState, useTransition } from 'react';
import { Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { Input } from '@/components/ui/input';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { cn } from '@/lib/utils';

const ADMIN_USER_SEARCH_CONTROL_CLASS =
  'rounded-xl border border-border bg-app-surface-raised py-[0.6875rem] text-sm leading-5 text-zinc-200 hover:border-app-border-hover hover:bg-[var(--app-surface-active)] hover:text-white dark:border-border dark:bg-app-surface-raised dark:hover:border-app-border-hover dark:hover:bg-[var(--app-surface-active)]';

type AdminUsersSearchFormProps = {
  pageParam: string;
  placeholder: string;
  queryParam: string;
  searchQuery: string;
};

/**
 * Client-side search control for one admin user table.
 *
 * @param props Query/page parameter names and current search value.
 * @returns Search form that updates the URL without a classic page reload.
 */
export function AdminUsersSearchForm({
  pageParam,
  placeholder,
  queryParam,
  searchQuery,
}: AdminUsersSearchFormProps) {
  const inputId = useId();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [draftQuery, setDraftQuery] = useState(searchQuery);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextParams = new URLSearchParams(searchParams.toString());
    const normalizedQuery = draftQuery.trim();

    nextParams.delete(pageParam);

    if (normalizedQuery) {
      nextParams.set(queryParam, normalizedQuery);
    } else {
      nextParams.delete(queryParam);
    }

    const nextQueryString = nextParams.toString();
    const nextHref = nextQueryString
      ? `${pathname}?${nextQueryString}`
      : pathname;

    startTransition(() => {
      router.push(nextHref, { scroll: false });
    });
  }

  return (
    <form className="flex flex-wrap items-start gap-2" onSubmit={handleSubmit}>
      <div className="relative basis-full min-[36rem]:min-w-[16rem] min-[36rem]:max-w-[24rem] min-[36rem]:basis-[18rem]">
        <Input
          aria-label="Recherche"
          id={inputId}
          type="search"
          value={draftQuery}
          placeholder={placeholder}
          className={cn(ADMIN_USER_SEARCH_CONTROL_CLASS, 'pr-3 pl-9')}
          onChange={(event) => setDraftQuery(event.target.value)}
        />
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
      <button
        type="submit"
        className={cn(
          ADMIN_USER_SEARCH_CONTROL_CLASS,
          'inline-flex items-center justify-center gap-2 px-4 transition-colors disabled:cursor-not-allowed disabled:opacity-70',
        )}
        disabled={pending}
      >
        {pending ? <LoadingSpinner /> : null}
        {pending ? 'Recherche...' : 'Rechercher'}
      </button>
    </form>
  );
}
