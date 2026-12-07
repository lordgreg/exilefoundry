import type { ThemeId } from '../themes.ts';

export type Poe2Operator = '==' | '<=' | '>='
export type Poe2Rarity = 'Normal' | 'Magic' | 'Rare' | 'Unique'
export type Poe2NumericConditionName =
  | 'WaystoneTier'
  | 'AreaLevel'
  | 'ItemLevel'
  | 'StackSize'
  | 'Quality'
  | 'GemLevel'
  | 'Sockets'
  | 'LinkedSockets'
  | 'BaseArmour'
  | 'BaseEvasion'
  | 'BaseEnergyShield'
export type Poe2ConditionName =
  | 'Class'
  | 'BaseType'
  | 'Rarity'
  | Poe2NumericConditionName
export type Poe2Color =
  | 'Red' | 'Green' | 'Blue' | 'Brown' | 'White' | 'Yellow'
  | 'Cyan' | 'Grey' | 'Orange' | 'Pink' | 'Purple'
export type Poe2Shape =
  | 'Circle' | 'Diamond' | 'Hexagon' | 'Square' | 'Star'
  | 'Triangle' | 'Kite' | 'Moon' | 'Pentagon'
export type Poe2Theme = ThemeId;

export type Poe2Condition =
  | { condition: 'Class' | 'BaseType'; operator: '=='; value: string }
  | { condition: 'Rarity'; operator: '=='; value: Poe2Rarity }
  | { condition: Poe2NumericConditionName; operator: '<=' | '>='; value: number }

export type Poe2StyleAction =
  | { action: 'SetFontSize'; values: [number] }
  | { action: 'SetTextColor' | 'SetBorderColor' | 'SetBackgroundColor'; values: [number, number, number] | [number, number, number, number] }
  | { action: 'PlayAlertSound'; values: [number, number] }
  | { action: 'PlayEffect'; values: [Poe2Color] }
  | { action: 'MinimapIcon'; values: [0 | 1 | 2, Poe2Color, Poe2Shape] }

/**
 * A rule may have no conditions when it is an explicit catch-all (the probe
 * control fixtures use one). It must then carry at least one style so an
 * "empty" rule can never be compiled.
 */
export interface Poe2Rule {
  action: 'Show' | 'Hide'
  conditions: Poe2Condition[]
  styles: Poe2StyleAction[]
  continue?: boolean
}

export interface Poe2Filter {
  rules: Poe2Rule[]
  header?: string[]
}

export type Poe2Channel = 'beta' | 'production'

export interface Poe2Diagnostic {
  line: number
  message: string
}

export interface Poe2Result<T> {
  ok: boolean
  value?: T
  diagnostics: Poe2Diagnostic[]
  notices: string[]
}

export interface Poe2Match {
  action: 'Show' | 'Hide'
  ruleIndex: number
  continued: boolean
}

/**
 * A match evaluation always says whether evaluation completed. `match: null`
 * with `ok: true` means the filter was evaluated and no rule matched. Invalid
 * filters, invalid items and items missing a field referenced by a rule are
 * `ok: false` so an incomplete preview cannot look like a genuine non-match.
 */
export interface Poe2MatchEvaluation {
  ok: boolean
  match: Poe2Match | null
  diagnostics: Poe2Diagnostic[]
  notices: string[]
}

export interface Poe2Policy {
  id: 'contract' | 'offline-candidate' | 'offline-starter-candidate'
  channel: Poe2Channel
  authorizeCondition(condition: Poe2Condition): string | null
  authorizeRuleAction(rule: Poe2Rule): string | null
  authorizeStyle(style: Poe2StyleAction): string | null
  authorizeFilter?(filter: Poe2Filter): string | null
  notices(filter: Poe2Filter): string[]
}
