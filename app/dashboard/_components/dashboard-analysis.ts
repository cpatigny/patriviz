export const DASHBOARD_ANALYSES = {
  allocation: 'allocation',
  cashFlows: 'flux',
  performance: 'performance',
  tax: 'fiscalite',
  unrealizedGains: 'plus-values',
} as const;

export type DashboardAnalysis =
  (typeof DASHBOARD_ANALYSES)[keyof typeof DASHBOARD_ANALYSES];

const DASHBOARD_ANALYSIS_VALUES = new Set<string>(
  Object.values(DASHBOARD_ANALYSES),
);

/** Resolves an untrusted query value to a supported dashboard analysis. */
export function resolveDashboardAnalysis(
  value: string | string[] | undefined,
): DashboardAnalysis {
  const candidate = Array.isArray(value) ? value[0] : value;

  return candidate && DASHBOARD_ANALYSIS_VALUES.has(candidate)
    ? (candidate as DashboardAnalysis)
    : DASHBOARD_ANALYSES.performance;
}
