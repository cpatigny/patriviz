type HeroContentProps = {
  isAuthenticated: boolean;
  currentUserLabel: string;
};

export function HeroContent({
  isAuthenticated,
  currentUserLabel,
}: HeroContentProps) {
  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
          Session status
        </p>
        <p className="mt-2 text-base font-medium text-zinc-950">
          {isAuthenticated ? 'Authenticated' : 'Signed out'}
        </p>
      </div>
      <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">
          Current user
        </p>
        <p className="mt-2 text-base font-medium text-zinc-950">
          {currentUserLabel}
        </p>
      </div>
    </section>
  );
}
