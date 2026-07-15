import {
  buildCalculatorPageMetadata,
  CALCULATOR_PAGES,
  PerformanceCalculatorPage,
} from '@/app/_calculators/performance-calculator-page';

export const metadata = buildCalculatorPageMetadata(CALCULATOR_PAGES.tri);

/**
 * Public XIRR/TRI portfolio calculator.
 */
export default async function XirrPortfolioCalculatorRoute() {
  return await PerformanceCalculatorPage({ pageKey: 'tri' });
}
