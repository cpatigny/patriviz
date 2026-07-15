import {
  buildCalculatorPageMetadata,
  CALCULATOR_PAGES,
  PerformanceCalculatorPage,
} from '@/app/_calculators/performance-calculator-page';

export const metadata = buildCalculatorPageMetadata(CALCULATOR_PAGES.global);

/**
 * Public portfolio performance calculator.
 */
export default async function PortfolioPerformanceCalculatorRoute() {
  return await PerformanceCalculatorPage({ pageKey: 'global' });
}
