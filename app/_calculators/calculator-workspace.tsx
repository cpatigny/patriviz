'use client';

import { useId, type ReactNode } from 'react';
import { ActionLink } from '@/components/ui/action';

type CalculatorWorkspaceProps = {
  form: ReactNode;
  result: ReactNode;
};

/** Arranges existing calculator nodes without owning calculation state. */
export function CalculatorWorkspace({
  form,
  result,
}: CalculatorWorkspaceProps) {
  const resultId = useId();

  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section aria-label="Vos données" className="min-w-0">
        <ActionLink
          href={`#${resultId}`}
          variant="surface"
          className="mb-4 lg:hidden"
        >
          Voir les résultats
        </ActionLink>
        {form}
      </section>
      <section
        id={resultId}
        tabIndex={-1}
        aria-label="Vos résultats"
        className="grid min-w-0 scroll-mt-24 gap-4"
      >
        <h2 className="text-xl font-semibold tracking-tight">Vos résultats</h2>
        <p className="text-sm text-muted-foreground">
          Actualisés à chaque modification de vos données.
        </p>
        {result}
      </section>
    </div>
  );
}
