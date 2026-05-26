'use client';

/**
 * @fileoverview Deferred account analysis bundle boundary.
 */

import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';

import type { AccountAnalysisSectionProps } from './account-analysis-section';

const DeferredAccountAnalysisSection = lazy(() =>
  import('./account-analysis-section').then((module) => ({
    default: module.AccountAnalysisSection,
  })),
);

/**
 * Loads account analysis charts outside the initial account-detail bundle.
 *
 * @param props Server-derived account analysis props.
 * @returns Dynamically loaded account analysis widgets.
 */
export function AccountAnalysisSectionDeferred(
  props: AccountAnalysisSectionProps,
) {
  const { ref, shouldLoad } = useNearViewport<HTMLElement>();

  return (
    <section ref={ref}>
      {shouldLoad ? (
        <Suspense fallback={<AccountAnalysisSectionSkeleton />}>
          <DeferredAccountAnalysisSection {...props} />
        </Suspense>
      ) : (
        <AccountAnalysisSectionSkeleton />
      )}
    </section>
  );
}

function useNearViewport<TElement extends Element>() {
  const ref = useRef<TElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (shouldLoad) {
      return;
    }

    const element = ref.current;

    if (!element || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px 0px' },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [shouldLoad]);

  return { ref, shouldLoad };
}

function AccountAnalysisSectionSkeleton() {
  return (
    <section className="space-y-4 pt-2">
      <div className="space-y-2">
        <div className="h-6 w-44 rounded-full bg-muted" />
        <div className="h-4 w-full max-w-xl rounded-full bg-muted" />
      </div>
      <Card className="px-6 py-6">
        <div className="space-y-2">
          <CardLabel>Performance</CardLabel>
          <CardTitle size="lg">Analyse en cours</CardTitle>
          <CardDescription>
            Les graphiques et indicateurs de performance se chargent.
          </CardDescription>
        </div>
      </Card>
    </section>
  );
}
