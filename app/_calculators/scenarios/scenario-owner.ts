'use client';
/** @fileoverview Storage namespace supplied by the authenticated calculator page. */
import { createContext } from 'react';
import { CALCULATOR_SCENARIO_STORAGE_KEY } from './scenario-types';
export const ScenarioOwner = createContext('unbound');
/** Keep legacy browser-wide entries out of every signed-in profile. */
export function scenarioStorageKey(owner: string) {
  return CALCULATOR_SCENARIO_STORAGE_KEY + ':' + owner;
}
