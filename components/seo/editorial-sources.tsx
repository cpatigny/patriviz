/** @fileoverview Section-owned external citations for public editorial claims. */

/** An external source that supports the editorial claim in its owning section. */
export type EditorialSource = {
  href: `https://${string}`;
  label: string;
};

/**
 * Renders the external sources immediately following the claim they support.
 * @param props Section title and descriptive sources.
 * @returns An accessible complementary landmark when sources are present.
 */
export function EditorialSources({
  sectionTitle,
  sources,
}: {
  sectionTitle: string;
  sources: readonly EditorialSource[];
}) {
  if (sources.length === 0) {
    return null;
  }

  return (
    <aside
      aria-label={`Sources — ${sectionTitle}`}
      className="mt-4 text-sm leading-6 text-muted-foreground"
    >
      <p className="font-medium text-foreground">Sources</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {sources.map((source) => (
          <li key={source.href}>
            <a
              className="underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href={source.href}
            >
              {source.label}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
