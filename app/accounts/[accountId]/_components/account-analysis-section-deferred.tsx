'use client';

/**
 * @fileoverview Deferred account analysis bundle boundary.
 */

import dynamic from 'next/dynamic';

import type { AccountAnalysisSectionProps } from './account-analysis-section';

const DeferredAccountAnalysisSection = dynamic(
  () =>
    import('./account-analysis-section').then(
      (module) => module.AccountAnalysisSection,
    ),
  {
    loading: () => null,
    ssr: false,
  },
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
  return <DeferredAccountAnalysisSection {...props} />;
}
