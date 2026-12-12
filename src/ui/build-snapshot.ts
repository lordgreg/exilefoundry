import type { Rule } from '../core/filter/types.ts';
import type { WizardState } from './wizard-state.ts';

export function buildHash(
  state: WizardState,
  customRules?: Rule[],
): string {
  return JSON.stringify({ state, customRules: customRules ?? [] });
}