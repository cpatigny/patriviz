/** @fileoverview Self-contained fictional account data for the public portfolio demo. */

export type DemoAccount = {
  id: string;
  name: string;
  kind: string;
  value: number;
  invested: number;
  description: string;
  positions: readonly { name: string; category: string; value: number }[];
  transactions: readonly {
    date: string;
    label: string;
    amount: number;
    kind: 'buy' | 'cashDeposit' | 'dividend' | 'valuation';
    support?: string;
  }[];
};

export const demoAccounts: readonly DemoAccount[] = [
  {
    id: 'demo-life-insurance',
    name: 'Assurance-vie Linxea Spirit',
    kind: 'Assurance-vie',
    value: 128_450,
    invested: 113_250,
    description:
      'Un contrat diversifié entre fonds en euros et unités de compte.',
    positions: [
      { name: 'Fonds en euros', category: 'Fonds sécurisé', value: 45_000 },
      {
        name: 'ETF MSCI World',
        category: 'Actions internationales',
        value: 53_450,
      },
      { name: 'SCPI diversifiées', category: 'Immobilier', value: 30_000 },
    ],
    transactions: [
      {
        date: '2026-07-12',
        kind: 'valuation',
        label: 'Valorisation du contrat',
        amount: 1_280,
      },
      {
        date: '2026-06-02',
        kind: 'cashDeposit',
        label: 'Versement programmé',
        amount: 500,
      },
    ],
  },
  {
    id: 'demo-pea',
    name: 'PEA Bourse Direct',
    kind: 'PEA',
    value: 79_850,
    invested: 61_450,
    description:
      'Un portefeuille actions à long terme, principalement investi en ETF.',
    positions: [
      {
        name: 'ETF MSCI World',
        category: 'Actions internationales',
        value: 57_650,
      },
      { name: 'ETF Europe', category: 'Actions européennes', value: 18_000 },
      { name: 'Liquidités', category: 'Espèces', value: 4_200 },
    ],
    transactions: [
      {
        date: '2026-07-01',
        kind: 'buy',
        support: 'ETF MSCI World',
        label: 'Achat ETF MSCI World',
        amount: -1_500,
      },
      {
        date: '2026-06-02',
        kind: 'cashDeposit',
        label: 'Versement',
        amount: 2_000,
      },
    ],
  },
  {
    id: 'demo-cto',
    name: 'CTO Fortuneo',
    kind: 'Compte-titres',
    value: 50_300,
    invested: 43_750,
    description:
      'Un compte-titres avec actions et obligations internationales.',
    positions: [
      { name: 'ETF S&P 500', category: 'Actions américaines', value: 28_500 },
      { name: 'ETF obligations', category: 'Obligations', value: 19_000 },
      { name: 'Liquidités', category: 'Espèces', value: 2800 },
    ],
    transactions: [
      {
        date: '2026-07-12',
        kind: 'dividend',
        support: 'ETF S&P 500',
        label: 'Dividendes reçus',
        amount: 85,
      },
      {
        date: '2026-06-04',
        kind: 'buy',
        support: 'ETF obligations',
        label: 'Achat ETF obligations',
        amount: -1_000,
      },
    ],
  },
  {
    id: 'demo-bank-savings',
    name: 'Livrets réglementés',
    kind: 'Épargne bancaire',
    value: 34_200,
    invested: 34_200,
    description: 'Une réserve disponible répartie entre plusieurs livrets.',
    positions: [
      { name: 'Livret A', category: 'Épargne disponible', value: 22_000 },
      { name: 'LDDS', category: 'Épargne disponible', value: 12_200 },
    ],
    transactions: [
      {
        date: '2026-07-01',
        kind: 'cashDeposit',
        label: 'Virement entrant',
        amount: 75,
      },
      {
        date: '2026-06-08',
        kind: 'cashDeposit',
        label: 'Virement entrant',
        amount: 300,
      },
    ],
  },
  {
    id: 'demo-per',
    name: 'PER individuel',
    kind: 'Épargne retraite',
    value: 24_900,
    invested: 24_900,
    description: 'Une épargne de long terme pour préparer la retraite.',
    positions: [
      { name: 'Fonds diversifié', category: 'Gestion pilotée', value: 17_400 },
      { name: 'Fonds en euros', category: 'Fonds sécurisé', value: 7_500 },
    ],
    transactions: [
      {
        date: '2026-07-02',
        kind: 'cashDeposit',
        label: 'Versement programmé',
        amount: 200,
      },
      {
        date: '2026-06-02',
        kind: 'cashDeposit',
        label: 'Versement programmé',
        amount: 200,
      },
    ],
  },
  {
    id: 'demo-crypto',
    name: 'Portefeuille crypto',
    kind: 'Cryptoactifs',
    value: 13_800,
    invested: 11_600,
    description: 'Une petite exposition aux cryptoactifs.',
    positions: [
      { name: 'Bitcoin', category: 'Cryptoactif', value: 9_200 },
      { name: 'Ethereum', category: 'Cryptoactif', value: 4_600 },
    ],
    transactions: [
      {
        date: '2026-07-12',
        kind: 'valuation',
        label: 'Valorisation du portefeuille',
        amount: 320,
      },
      {
        date: '2026-06-15',
        kind: 'buy',
        support: 'Bitcoin',
        label: 'Achat de Bitcoin',
        amount: -250,
      },
    ],
  },
] as const;

/** Finds a demo account only within the fictional dataset. */
export function getDemoAccount(id: string): DemoAccount | undefined {
  return demoAccounts.find((account) => account.id === id);
}

/** Formats fictional euro values consistently across the demo. */
export function formatDemoEuro(value: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value);
}
