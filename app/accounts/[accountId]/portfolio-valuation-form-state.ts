/**
 * @fileoverview Shared form state for the portfolio valuation snapshot
 * dialog.
 */

import type { PortfolioValuationSnapshotSummary } from '@/lib/types/portfolio';

export type PortfolioValuationFormState = {
  deletedSnapshotIds?: string[] | undefined;
  focusField: 'valuedAt' | 'value' | null;
  message: string | null;
  snapshot?: PortfolioValuationSnapshotSummary | undefined;
  snapshots?: PortfolioValuationSnapshotSummary[] | undefined;
  status: 'error' | 'idle' | 'success';
  valueError: string | null;
};
