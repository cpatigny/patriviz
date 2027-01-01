/**
 * @fileoverview Static fictional portfolio data used by the public demo page.
 */

import { PORTFOLIO_ANNUAL_PERFORMANCE_METHODS } from '@/lib/portfolio/portfolio-annual-performance';
import type {
  DashboardActivityServerData,
  DashboardAllocationServerData,
  DashboardKpiServerData,
  DashboardSecondaryServerData,
} from '@/app/dashboard/_services/dashboard-server-data';

import { demoAccounts } from './demo-accounts';
import { getDemoAccountDetailData } from './demo-account-detail-data';
import { getDemoPortfolioAccount } from './demo-register-data';
import { calculatePortfolioAssetAllocation } from '@/lib/portfolio/portfolio-asset-allocation';
import { createDashboardAssetTypeAllocationDataFromAggregate } from '@/app/dashboard/_components/dashboard-allocation-model';

const DEMO_ESTIMATED_AT = new Date('2026-07-14T08:00:00.000Z');
const DEMO_LATEST_VALUED_AT = new Date('2026-07-12T00:00:00.000Z');
const totalWealth = demoAccounts.reduce((sum, a) => sum + a.value, 0);
const details = demoAccounts.map(
  (account) => getDemoAccountDetailData(account.id)!,
);
const cashBreakdown = details
  .filter((d) => Number(d.cashBalance) > 0)
  .map(({ account, cashBalance }) => ({
    accountId: account.id,
    accountKind: getDemoPortfolioAccount(account.id)!.kind,
    accountName: account.name,
    cashBalance,
  }));
const cashTotal = cashBreakdown.reduce(
  (sum, a) => sum + Number(a.cashBalance),
  0,
);
const accountRows = demoAccounts.map(({ id, name, kind, value }) => ({
  id,
  label: name,
  detail: kind,
  percentage: (value * 100) / totalWealth,
  totalValue: value,
}));
const allocation = calculatePortfolioAssetAllocation({
  positions: details.flatMap((d) => d.positions),
  valuationSnapshots: details.flatMap((d) => d.valuationSnapshots),
  cashBreakdown: [
    ...cashBreakdown,
    ...demoAccounts
      .filter((a) => a.id === 'demo-bank-savings')
      .map((a) => ({
        accountId: a.id,
        accountKind: getDemoPortfolioAccount(a.id)!.kind,
        accountName: a.name,
        cashBalance: a.value.toFixed(2),
      })),
  ],
});

type DemoWealthSeed = readonly [
  date: string,
  lifeInsurance: number,
  pea: number,
  cto: number,
  bankSavings: number,
  per: number,
  crypto: number,
];

type DemoInvestmentSeed = readonly [
  date: string,
  investedValue: number,
  totalValue: number,
];

const demoWealthSeeds = [
  ['2024-01-04', 72_000, 40_200, 26_000, 28_900, 7_300, 2_700],
  ['2024-02-01', 73_400, 40_900, 26_300, 29_050, 7_700, 2_850],
  ['2024-03-01', 75_100, 42_700, 27_000, 29_150, 8_100, 3_000],
  ['2024-04-01', 77_300, 44_100, 27_800, 29_300, 8_500, 3_250],
  ['2024-05-01', 79_600, 45_800, 28_700, 29_500, 8_900, 3_400],
  ['2024-06-03', 81_100, 46_900, 29_200, 29_750, 9_200, 3_250],
  ['2024-07-01', 83_900, 48_600, 30_100, 29_950, 9_700, 3_700],
  ['2024-08-01', 85_400, 49_800, 29_400, 30_050, 10_000, 3_350],
  ['2024-09-02', 88_200, 51_600, 30_900, 30_150, 10_500, 3_900],
  ['2024-10-01', 90_000, 52_700, 31_400, 30_250, 10_900, 4_250],
  ['2024-11-01', 92_600, 54_000, 31_900, 30_350, 11_300, 3_950],
  ['2024-12-31', 94_800, 55_400, 32_600, 30_500, 11_800, 4_100],
  ['2025-01-02', 96_500, 56_700, 33_500, 30_650, 12_250, 4_350],
  ['2025-02-03', 98_400, 58_000, 34_600, 30_800, 12_800, 4_700],
  ['2025-03-03', 101_100, 60_300, 35_900, 30_950, 13_350, 5_250],
  ['2025-04-01', 102_700, 59_400, 35_200, 31_100, 13_850, 4_900],
  ['2025-05-02', 104_800, 61_800, 36_500, 31_350, 14_300, 5_600],
  ['2025-06-02', 106_300, 62_700, 37_300, 31_550, 14_850, 5_950],
  ['2025-07-01', 108_900, 64_600, 38_200, 31_800, 15_300, 6_400],
  ['2025-08-01', 110_200, 63_900, 37_600, 32_000, 15_750, 5_900],
  ['2025-09-01', 112_800, 66_300, 39_200, 32_250, 16_200, 6_650],
  ['2025-10-01', 114_400, 67_700, 40_100, 32_500, 16_850, 6_900],
  ['2025-11-03', 116_800, 69_400, 41_600, 32_800, 17_400, 7_300],
  ['2025-12-31', 112_500, 70_500, 43_100, 33_100, 18_600, 7_000],
  ['2026-01-02', 114_600, 71_900, 43_900, 33_200, 19_100, 7_250],
  ['2026-02-02', 116_300, 72_700, 44_800, 33_350, 19_650, 7_650],
  ['2026-03-02', 119_400, 74_200, 46_000, 33_500, 20_400, 8_300],
  ['2026-04-01', 121_100, 73_800, 45_400, 33_700, 21_300, 7_850],
  ['2026-05-04', 123_600, 76_400, 47_200, 33_900, 22_100, 9_200],
  ['2026-06-01', 126_200, 78_100, 48_600, 34_050, 23_000, 11_100],
  ['2026-07-12', 128_450, 79_850, 50_300, 34_200, 24_900, 13_800],
] as const satisfies readonly DemoWealthSeed[];

const demoInvestmentSeeds = [
  ['2024-01-04', 149_500, 148_200],
  ['2024-02-01', 152_000, 151_150],
  ['2024-03-01', 156_000, 155_850],
  ['2024-04-01', 160_500, 160_900],
  ['2024-05-01', 165_000, 166_400],
  ['2024-06-03', 168_000, 168_600],
  ['2024-07-01', 172_500, 176_000],
  ['2024-08-01', 175_000, 178_000],
  ['2024-09-02', 179_500, 185_100],
  ['2024-10-01', 183_000, 189_250],
  ['2024-11-01', 187_000, 193_750],
  ['2024-12-31', 190_000, 198_700],
  ['2025-01-02', 192_500, 202_300],
  ['2025-02-03', 196_000, 208_500],
  ['2025-03-03', 200_500, 215_850],
  ['2025-04-01', 204_000, 213_100],
  ['2025-05-02', 208_500, 221_000],
  ['2025-06-02', 211_500, 226_300],
  ['2025-07-01', 216_000, 233_400],
  ['2025-08-01', 219_000, 230_100],
  ['2025-09-01', 223_500, 239_150],
  ['2025-10-01', 226_500, 245_950],
  ['2025-11-03', 230_000, 253_100],
  ['2025-12-31', 231_500, 244_700],
  ['2026-01-02', 234_000, 247_550],
  ['2026-02-02', 236_500, 252_250],
  ['2026-03-02', 240_000, 260_800],
  ['2026-04-01', 242_000, 260_000],
  ['2026-05-04', 244_000, 269_500],
  ['2026-06-01', 246_000, 279_250],
  ['2026-07-12', 247_950, 290_300],
] as const satisfies readonly DemoInvestmentSeed[];

const demoCapitalInvestmentSeeds = [
  ['2024-01-04', 166_000, 177_100],
  ['2024-02-01', 168_500, 180_200],
  ['2024-03-01', 172_000, 185_050],
  ['2024-04-01', 175_500, 190_250],
  ['2024-05-01', 179_000, 195_900],
  ['2024-06-03', 182_500, 199_400],
  ['2024-07-01', 186_000, 205_950],
  ['2024-08-01', 190_000, 207_950],
  ['2024-09-02', 194_000, 214_250],
  ['2024-10-01', 198_000, 219_500],
  ['2024-11-01', 202_000, 224_100],
  ['2024-12-31', 216_000, 229_200],
  ['2025-01-02', 219_000, 233_900],
  ['2025-02-03', 222_000, 239_300],
  ['2025-03-03', 225_500, 246_850],
  ['2025-04-01', 229_000, 247_150],
  ['2025-05-02', 232_500, 254_350],
  ['2025-06-02', 236_000, 258_650],
  ['2025-07-01', 239_500, 265_200],
  ['2025-08-01', 243_000, 265_350],
  ['2025-09-01', 246_500, 273_400],
  ['2025-10-01', 250_000, 278_450],
  ['2025-11-03', 253_500, 285_300],
  ['2025-12-31', 254_000, 284_800],
  ['2026-01-02', 259_000, 289_950],
  ['2026-02-02', 264_000, 294_450],
  ['2026-03-02', 269_000, 301_800],
  ['2026-04-01', 274_000, 303_150],
  ['2026-05-04', 279_000, 312_400],
  ['2026-06-01', 282_000, 321_050],
  ['2026-07-12', 284_000, 331_500],
] as const satisfies readonly DemoInvestmentSeed[];

export const demoDashboardKpiData = {
  cashBalanceBreakdown: cashBreakdown.map(
    ({ accountId, accountName, cashBalance }) => ({
      accountId,
      accountName,
      secondaryLabel: accountId === 'demo-pea' ? 'PEA' : 'CTO',
      value: cashBalance,
    }),
  ),
  currentWealth: {
    balanceValueTotal: '34200.00',
    cashBalance: cashTotal.toFixed(2),
    positionValueTotal: '136950.00',
    supportValueTotal: '153350.00',
    totalValue: totalWealth.toFixed(2),
    valuedAccountsCount: 6,
    valuedAt: DEMO_LATEST_VALUED_AT,
  },
  estimatedAt: DEMO_ESTIMATED_AT,
  valuationFreshness: {
    observedAt: DEMO_ESTIMATED_AT,
    staleAccounts: [],
    thresholdDays: 45,
  },
  taxEstimateSummary: {
    accountEstimates: [
      {
        accountId: 'demo-life-insurance',
        accountName: 'Assurance-vie Linxea Spirit',
        afterTaxValueCents: 124_500_00,
        calculationInputs: [
          {
            amountCents: 128_450_00,
            label: 'Valeur retenue des supports',
          },
        ],
        confidence: 'high',
        estimatedTaxCents: 3_950_00,
        grossValueCents: 128_450_00,
        missingInputs: [],
        notEstimableReason: null,
        ruleId: null,
        ruleLabel: 'Assurance-vie',
        scenario: 'FULL_LIQUIDATION_TODAY',
        status: 'estimated',
        taxExplanation: {
          description: 'Fiscalité estimée sur les plus-values latentes.',
          title: 'Assurance-vie',
        },
        taxableGainCents: 15_200_00,
        warnings: [],
      },
      {
        accountId: 'demo-pea',
        accountName: 'PEA Bourse Direct',
        afterTaxValueCents: 77_500_00,
        calculationInputs: [
          {
            amountCents: 79_850_00,
            label: 'Valeur retenue des titres',
          },
        ],
        confidence: 'high',
        estimatedTaxCents: 2_350_00,
        grossValueCents: 79_850_00,
        missingInputs: [],
        notEstimableReason: null,
        ruleId: null,
        ruleLabel: 'PEA',
        scenario: 'FULL_LIQUIDATION_TODAY',
        status: 'estimated',
        taxExplanation: {
          description: 'Fiscalité estimée selon les hypothèses du PEA.',
          title: 'PEA',
        },
        taxableGainCents: 18_400_00,
        warnings: [],
      },
      {
        accountId: 'demo-cto',
        accountName: 'CTO Fortuneo',
        afterTaxValueCents: 45_600_00,
        calculationInputs: [
          {
            amountCents: 50_300_00,
            label: 'Valeur retenue des titres',
          },
        ],
        confidence: 'high',
        estimatedTaxCents: 4_700_00,
        grossValueCents: 50_300_00,
        missingInputs: [],
        notEstimableReason: null,
        ruleId: null,
        ruleLabel: 'CTO',
        scenario: 'FULL_LIQUIDATION_TODAY',
        status: 'estimated',
        taxExplanation: {
          description:
            'Fiscalité estimée sur les plus-values de compte-titres.',
          title: 'CTO',
        },
        taxableGainCents: 6_550_00,
        warnings: [],
      },
      {
        accountId: 'demo-bank-savings',
        accountName: 'Livrets réglementés',
        afterTaxValueCents: 34_200_00,
        calculationInputs: [
          {
            amountCents: 34_200_00,
            label: 'Solde bancaire retenu',
          },
        ],
        confidence: 'high',
        estimatedTaxCents: 0,
        grossValueCents: 34_200_00,
        missingInputs: [],
        notEstimableReason: null,
        ruleId: null,
        ruleLabel: 'Livrets',
        scenario: 'FULL_LIQUIDATION_TODAY',
        status: 'estimated',
        taxExplanation: {
          description: 'Solde conservé en valeur brute dans la démo.',
          title: 'Épargne bancaire',
        },
        taxableGainCents: 0,
        warnings: [],
      },
      {
        accountId: 'demo-per',
        accountName: 'PER individuel',
        afterTaxValueCents: 23_200_00,
        calculationInputs: [
          {
            amountCents: 24_900_00,
            label: 'Valeur retenue des supports',
          },
        ],
        confidence: 'medium',
        estimatedTaxCents: 1_700_00,
        grossValueCents: 24_900_00,
        missingInputs: [],
        notEstimableReason: null,
        ruleId: null,
        ruleLabel: 'PER',
        scenario: 'FULL_LIQUIDATION_TODAY',
        status: 'estimated',
        taxExplanation: {
          description: 'Fiscalité simplifiée pour la démo.',
          title: 'PER',
        },
        taxableGainCents: 3_100_00,
        warnings: [],
      },
      {
        accountId: 'demo-crypto',
        accountName: 'Portefeuille crypto',
        afterTaxValueCents: 12_420_00,
        calculationInputs: [
          {
            amountCents: 13_800_00,
            label: 'Valeur retenue des actifs numériques',
          },
        ],
        confidence: 'medium',
        estimatedTaxCents: 1_380_00,
        grossValueCents: 13_800_00,
        missingInputs: [],
        notEstimableReason: null,
        ruleId: null,
        ruleLabel: 'Crypto',
        scenario: 'FULL_LIQUIDATION_TODAY',
        status: 'estimated',
        taxExplanation: {
          description: 'Fiscalité simplifiée sur actifs numériques.',
          title: 'Crypto',
        },
        taxableGainCents: 2_200_00,
        warnings: [],
      },
    ],
    estimatedAfterTaxValueForEstimableAccountsCents: 317_420_00,
    grossTotalValueCents: 331_500_00,
    grossValueForNotEstimableAccountsCents: 0,
    hasPartialOrNonEstimableAccounts: false,
  },
  unrealizedGainLoss: {
    amount: '42350.00',
    costBasisTotal: '247950.00',
    currentValueTotal: '290300.00',
    excludedCashAccountNames: [],
    excludedCashValueTotal: '0.00',
    excludedUnmeasurablePositions: [],
    excludedUnmeasurablePositionsCount: 0,
    excludedUnmeasurableValueTotal: '0.00',
    rate: 42350 / 247950,
  },
  unrealizedGainLossBreakdown: [
    {
      accountId: 'demo-life-insurance',
      accountName: 'Assurance-vie Linxea Spirit',
      afterTaxGainCents: 11_680_00,
      grossValue: '15200.00',
      secondaryLabel: 'Assurance-vie',
      status: 'estimated',
    },
    {
      accountId: 'demo-pea',
      accountName: 'PEA Bourse Direct',
      afterTaxGainCents: 13_450_00,
      grossValue: '18400.00',
      secondaryLabel: 'PEA',
      status: 'estimated',
    },
    {
      accountId: 'demo-cto',
      accountName: 'CTO Fortuneo',
      afterTaxGainCents: 4_550_00,
      grossValue: '6550.00',
      secondaryLabel: 'CTO',
      status: 'estimated',
    },
    {
      accountId: 'demo-crypto',
      accountName: 'Portefeuille crypto',
      afterTaxGainCents: 1_540_00,
      grossValue: '2200.00',
      secondaryLabel: 'Crypto',
      status: 'estimated',
    },
  ],
  unrealizedGainTaxEstimateSummary: {
    accountEstimates: [],
    afterTaxGainForEstimableAccountsCents: 31_220_00,
    grossGainForNotEstimableAccountsCents: 0,
    grossGainTotalCents: 42_350_00,
    hasPartialOrNonEstimableAccounts: false,
  },
} satisfies DashboardKpiServerData;

export const demoDashboardActivityData = {
  incomeAndFees: {
    couponsTotal: '420.00',
    distributionsTotal: '1080.00',
    dividendsTotal: '1840.00',
    feesTotal: '210.00',
    incomeTotal: '3650.00',
    otherIncomeTotal: '310.00',
  },
  incomeBreakdown: [
    {
      accountId: 'demo-life-insurance',
      accountName: 'Assurance-vie Linxea Spirit',
      secondaryLabel: 'Assurance-vie',
      value: '1320.00',
    },
    {
      accountId: 'demo-pea',
      accountName: 'PEA Bourse Direct',
      secondaryLabel: 'PEA',
      value: '1180.00',
    },
    {
      accountId: 'demo-cto',
      accountName: 'CTO Fortuneo',
      secondaryLabel: 'CTO',
      value: '1150.00',
    },
  ],
  netCashContributionBreakdown: [
    {
      accountId: 'demo-life-insurance',
      accountName: 'Assurance-vie Linxea Spirit',
      secondaryLabel: 'Assurance-vie',
      value: '102000.00',
    },
    {
      accountId: 'demo-pea',
      accountName: 'PEA Bourse Direct',
      secondaryLabel: 'PEA',
      value: '64000.00',
    },
    {
      accountId: 'demo-bank-savings',
      accountName: 'Livrets réglementés',
      secondaryLabel: 'Livret A',
      value: '34200.00',
    },
    {
      accountId: 'demo-cto',
      accountName: 'CTO Fortuneo',
      secondaryLabel: 'CTO',
      value: '49200.00',
    },
    {
      accountId: 'demo-per',
      accountName: 'PER individuel',
      secondaryLabel: 'PER',
      value: '24600.00',
    },
    {
      accountId: 'demo-crypto',
      accountName: 'Portefeuille crypto',
      secondaryLabel: 'Crypto',
      value: '10000.00',
    },
  ],
  netCashContributions: '284000.00',
  realizedGainLoss: {
    amount: '3120.00',
    directFeesTotal: '-85.00',
    excludedCount: 0,
    removedCostBasisTotal: '15200.00',
    salesProceedsTotal: '18405.00',
    status: 'complete',
    transactionCount: 7,
  },
  realizedGainLossBreakdown: [
    {
      accountId: 'demo-pea',
      accountName: 'PEA Bourse Direct',
      secondaryLabel: 'PEA',
      value: '1980.00',
    },
    {
      accountId: 'demo-cto',
      accountName: 'CTO Fortuneo',
      secondaryLabel: 'CTO',
      value: '1140.00',
    },
  ],
} satisfies DashboardActivityServerData;

export const demoDashboardSecondaryData = {
  annualPerformanceRows: [
    {
      endValue: '331500.00',
      endValuedAt: '2026-07-12T00:00:00.000Z',
      gainLossAmount: '16700.00',
      label: '2026',
      method: PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.modifiedDietz,
      netCashContributionsAmount: '30000.00',
      performanceNeutralizedFlowsAmount: '16700.00',
      performanceRate: 0.058,
      startValue: '284800.00',
      startValuedAt: '2025-12-31T00:00:00.000Z',
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2026,
    },
    {
      endValue: '284800.00',
      endValuedAt: '2025-12-31T00:00:00.000Z',
      gainLossAmount: '17600.00',
      label: '2025',
      method: PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.modifiedDietz,
      netCashContributionsAmount: '38000.00',
      performanceNeutralizedFlowsAmount: '17600.00',
      performanceRate: 0.072,
      startValue: '229200.00',
      startValuedAt: '2024-12-31T00:00:00.000Z',
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2025,
    },
    {
      endValue: '229200.00',
      endValuedAt: '2024-12-31T00:00:00.000Z',
      gainLossAmount: '8600.00',
      label: '2024',
      method: PORTFOLIO_ANNUAL_PERFORMANCE_METHODS.modifiedDietz,
      netCashContributionsAmount: '216000.00',
      performanceNeutralizedFlowsAmount: '8600.00',
      performanceRate: 0.049,
      startValue: '4600.00',
      startValuedAt: '2024-01-01T00:00:00.000Z',
      status: 'complete',
      usesCarriedEndValue: false,
      usesCarriedStartValue: false,
      year: 2024,
    },
  ],
  capitalInvestmentTimeline: createDemoInvestmentTimeline(
    demoCapitalInvestmentSeeds,
  ),
  investmentValueTimeline: createDemoInvestmentTimeline(demoInvestmentSeeds),
  wealthTimeline: createDemoWealthTimeline(demoWealthSeeds),
} satisfies DashboardSecondaryServerData;

export const demoDashboardCockpitData = {
  ...demoDashboardSecondaryData,
  ytdReconciliation: {
    endValue: '331500.00',
    fees: demoDashboardActivityData.incomeAndFees.feesTotal,
    income: demoDashboardActivityData.incomeAndFees.incomeTotal,
    marketEffect: '13260.00',
    netCashContributions: '30000.00',
    performanceRate: 0.058,
    startValue: '284800.00',
    status: 'complete' as const,
    variation: '46700.00',
    year: 2026,
  },
};

export const demoDashboardAllocationData = {
  accountAllocation: {
    hasValuationData: true,
    rows: [...accountRows],
    totalValue: 331_500,
  },
  accountTypeAllocation: {
    hasValuationData: true,
    rows: [
      {
        color: '#2dd4bf',
        detail: "Contrats d'assurance-vie",
        family: 'lifeInsurance',
        label: 'Assurance-vie',
        percentage: 38.7,
        totalValue: 128_450,
      },
      {
        color: '#a78bfa',
        detail: 'PEA, CTO',
        family: 'brokerage',
        label: 'Bourse',
        percentage: 39.3,
        totalValue: 130_150,
      },
      {
        color: '#f97316',
        detail: 'Livret A, LDDS, LEP, PEL, CEL, compte à terme, autre',
        family: 'bankSavings',
        label: 'Épargne bancaire',
        percentage: 10.3,
        totalValue: 34_200,
      },
      {
        color: '#facc15',
        detail: 'PER individuel',
        family: 'retirement',
        label: 'Épargne retraite',
        percentage: 7.5,
        totalValue: 24_900,
      },
      {
        color: '#60a5fa',
        detail: 'Comptes crypto',
        family: 'crypto',
        label: 'Crypto',
        percentage: 4.2,
        totalValue: 13_800,
      },
    ],
    totalValue: 331_500,
  },
  assetTypeAllocation:
    createDashboardAssetTypeAllocationDataFromAggregate(allocation),
} satisfies DashboardAllocationServerData;

function createDemoInvestmentTimeline(seeds: readonly DemoInvestmentSeed[]) {
  return [...seeds].reverse().map(([date, investedValue, totalValue]) => ({
    investedValue: formatDemoMoney(investedValue),
    totalValue: formatDemoMoney(totalValue),
    valuedAt: createDemoDate(date),
  }));
}

function createDemoWealthTimeline(seeds: readonly DemoWealthSeed[]) {
  return [...seeds]
    .reverse()
    .map(([date, lifeInsurance, pea, cto, bankSavings, per, crypto]) => {
      const accounts = [
        {
          accountId: 'demo-life-insurance',
          accountName: 'Assurance-vie',
          totalValue: formatDemoMoney(lifeInsurance),
        },
        {
          accountId: 'demo-pea',
          accountName: 'PEA',
          totalValue: formatDemoMoney(pea),
        },
        {
          accountId: 'demo-cto',
          accountName: 'CTO',
          totalValue: formatDemoMoney(cto),
        },
        {
          accountId: 'demo-bank-savings',
          accountName: 'Livrets',
          totalValue: formatDemoMoney(bankSavings),
        },
        {
          accountId: 'demo-per',
          accountName: 'PER',
          totalValue: formatDemoMoney(per),
        },
        {
          accountId: 'demo-crypto',
          accountName: 'Crypto',
          totalValue: formatDemoMoney(crypto),
        },
      ];

      return {
        accounts,
        totalValue: formatDemoMoney(
          lifeInsurance + pea + cto + bankSavings + per + crypto,
        ),
        valuedAt: createDemoDate(date),
      };
    });
}

function createDemoDate(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

function formatDemoMoney(value: number) {
  return value.toFixed(2);
}
