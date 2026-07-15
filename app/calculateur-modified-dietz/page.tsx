import {
  buildCalculatorPageMetadata,
  CALCULATOR_PAGES,
  PerformanceCalculatorPage,
} from '@/app/_calculators/performance-calculator-page';

export const metadata = buildCalculatorPageMetadata(
  CALCULATOR_PAGES.modifiedDietz,
);

/**
 * Public Modified Dietz calculator.
 */
export default async function ModifiedDietzCalculatorRoute() {
  return await PerformanceCalculatorPage({ pageKey: 'modifiedDietz' });
}
