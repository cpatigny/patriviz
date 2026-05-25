/**
 * @fileoverview Shared user-facing labels for portfolio tax estimate states.
 */

import type {
  TaxDataCompleteness,
  TaxEstimateConfidence,
  TaxEstimateScenario,
  TaxEstimateStatus,
} from './portfolio-tax-estimate-contracts';

/**
 * Formats a tax estimate status for French UI surfaces.
 *
 * @param status Structured estimate status returned by the tax engine.
 * @returns User-facing status label.
 */
export function formatTaxEstimateStatus(status: TaxEstimateStatus): string {
  switch (status) {
    case 'estimated':
      return 'estimé';
    case 'partial':
      return 'partiel';
    case 'exempt':
      return 'exonéré';
    case 'not_estimable':
      return 'non estimable';
  }
}

/**
 * Formats a tax estimate confidence level for French UI surfaces.
 *
 * @param confidence Structured confidence level returned by the tax engine.
 * @returns User-facing confidence label.
 */
export function formatTaxEstimateConfidence(
  confidence: TaxEstimateConfidence,
): string {
  switch (confidence) {
    case 'high':
      return 'haute';
    case 'medium':
      return 'moyenne';
    case 'low':
      return 'basse';
  }
}

/**
 * Formats fiscal data completeness for audit drawers.
 *
 * @param completeness Structured completeness state returned by the tax engine.
 * @returns User-facing completeness label.
 */
export function formatTaxDataCompleteness(
  completeness: TaxDataCompleteness,
): string {
  switch (completeness) {
    case 'complete':
      return 'complète';
    case 'partial':
      return 'partielle';
    case 'insufficient':
      return 'insuffisante';
  }
}

/**
 * Formats the tax estimate scenario for audit drawers.
 *
 * @param scenario Structured scenario used by the tax engine.
 * @returns User-facing scenario label.
 */
export function formatTaxEstimateScenario(
  scenario: TaxEstimateScenario,
): string {
  switch (scenario) {
    case 'FULL_LIQUIDATION_TODAY':
      return 'retrait total aujourd’hui';
  }
}
