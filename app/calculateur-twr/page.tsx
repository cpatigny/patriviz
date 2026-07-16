import {
  buildCalculatorPageMetadata,
  CALCULATOR_PAGES,
  PerformanceCalculatorPage,
} from '@/app/_calculators/performance-calculator-page';

export const metadata = buildCalculatorPageMetadata(CALCULATOR_PAGES.twr);

/**
 * Public TWR calculator.
 */
export default async function TwrCalculatorRoute() {
  return await PerformanceCalculatorPage({ pageKey: 'twr' });
}
