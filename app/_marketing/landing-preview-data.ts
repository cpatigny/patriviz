/**
 * @fileoverview Fictitious, self-contained acquisition example. These values are
 * presentation data, never a portfolio feed or a financial calculation service.
 */
export const LANDING_PREVIEW = {
  opening: 116000,
  externalAdditions: 10000,
  gain: 2400,
  ending: 128400,
  period: '15 mai 2024 — 15 mai 2025',
  points: [
    { date: '15 mai 2024', label: 'Mai 2024', value: 116000 },
    { date: '15 août 2024', label: 'Août', value: 119200 },
    { date: '15 novembre 2024', label: 'Nov.', value: 118600 },
    { date: '15 février 2025', label: 'Fév.', value: 124100 },
    { date: '15 mai 2025', label: 'Mai 2025', value: 128400 },
  ],
  allocation: [
    { label: 'PEA', value: 79600, color: 'var(--accent)' },
    {
      label: 'Assurance-vie',
      value: 35800,
      color: 'var(--app-reliability-medium-text)',
    },
    { label: 'Livret', value: 13000, color: 'var(--app-warning-text)' },
  ],
} as const;
