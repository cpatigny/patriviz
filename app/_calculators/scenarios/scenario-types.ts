/**
 * @fileoverview Versioned public calculator scenario contracts.
 */

export const CALCULATOR_SCENARIO_VERSION = 1;

export const CALCULATOR_SCENARIO_STORAGE_KEY =
  'patriviz:calculator-scenarios:v1';

export const MAX_SAVED_SCENARIOS = 20;
export const MAX_SESSION_VARIANTS = 5;
export const MAX_SCENARIO_NAME_LENGTH = 80;
export const MAX_PERIOD_FLOWS = 20;
export const MAX_XIRR_FLOWS = 30;
export const MAX_TWR_STEPS = 12;
export const MAX_SCENARIO_JSON_LENGTH = 7000;
export const MAX_SCENARIO_FRAGMENT_LENGTH = 9500;

export type CalculatorScenarioKind =
  | 'modified-dietz'
  | 'portfolio-performance'
  | 'twr'
  | 'xirr';

export type PeriodScenarioFlow = {
  amount: string;
  date: string;
  id: string;
  kind: 'deposit' | 'withdrawal';
};

export type PeriodScenarioInput = {
  endDate: string;
  endValue: string;
  flows: PeriodScenarioFlow[];
  startDate: string;
  startValue: string;
};

export type XirrScenarioFlow = {
  amount: string;
  date: string;
  id: string;
  kind: 'final_value' | 'income' | 'investment' | 'withdrawal';
};

export type XirrScenarioInput = {
  flows: XirrScenarioFlow[];
};

export type TwrScenarioStep = {
  endDate: string;
  endValue: string;
  flowAmount: string;
  flowDate: string;
  flowKind: 'contribution' | 'withdrawal';
  id: string;
  overrideAfterFlow: boolean;
  overrideStartValue: boolean;
  startValue: string;
  valueAfterFlow: string;
  valueBeforeFlow: string;
};

export type TwrScenarioInput = {
  initialDate: string;
  initialValue: string;
  steps: TwrScenarioStep[];
};

export type CalculatorScenarioInputByKind = {
  'modified-dietz': PeriodScenarioInput;
  'portfolio-performance': PeriodScenarioInput;
  twr: TwrScenarioInput;
  xirr: XirrScenarioInput;
};

export type CalculatorScenarioInput =
  CalculatorScenarioInputByKind[CalculatorScenarioKind];

export type SharedScenarioPayload = {
  calculator: CalculatorScenarioKind;
  input: CalculatorScenarioInput;
  version: typeof CALCULATOR_SCENARIO_VERSION;
};

export type CalculatorScenarioEnvelope = SharedScenarioPayload & {
  createdAt: string;
  id: string;
  name: string;
  updatedAt: string;
};

export type CalculatorScenarioSource = 'saved' | 'session' | 'shared';

export type ScenarioVariant = {
  envelope: CalculatorScenarioEnvelope | SharedScenarioPayload;
  savedInput?: CalculatorScenarioInput | undefined;
  savedUpdatedAt?: string | undefined;
  source: CalculatorScenarioSource;
};
