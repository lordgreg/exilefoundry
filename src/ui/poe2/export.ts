import type { ValidatedPoe2Artifact } from '../../sync/poe2-file.ts';
import type { Poe2CandidateState } from './candidate-state.ts';
import type { Poe2Evaluator } from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';
import type { Poe2PresetRuleMeta } from '../../core/filter/poe2/presets.ts';
import type { SavedFilterVariant } from '../../core/filter/name.ts';

export interface Poe2Diagnostic {
  line: number;
  message: string;
}

export interface Poe2CompileInput {
  state: Poe2CandidateState;
  rules: readonly Record<string, unknown>[];
  /** Optional user-edited filename stem; the adapter still validates ownership. */
  fileName?: string;
  /** Keep the exact filename of a folder file the user explicitly opened. */
  exactFileName?: string;
  /** Append the `-custom` filename suffix for My-rules variants. */
  customFile?: boolean;
  /** Stable saved-build identity for a named custom variant. */
  savedBuild?: SavedFilterVariant;
}

export interface Poe2CompileResult {
  ok: boolean;
  /** Present only after the compiler validated the rules and file ownership. */
  artifact?: ValidatedPoe2Artifact;
  diagnostics?: readonly Poe2Diagnostic[];
  notices?: readonly string[];
  /** Offline match simulator; never evidence of the game's in-client behavior. */
  evaluate?: Poe2Evaluator;
  /** Counts derived from the validated candidate rules, when the adapter knows them. */
  metrics?: { ruleCount: number; baseTypeCount: number };
  /** Read-only preset rules in output order, excluding user rules. */
  presetRules?: readonly Poe2Rule[];
  /** UI labels and sections aligned with `presetRules`; never emitted. */
  presetRuleMeta?: readonly Poe2PresetRuleMeta[];
  /** Ordered emitted rules, including user rules first. */
  rules?: readonly Poe2Rule[];
}

/**
 * The compiler adapter is supplied by the local candidate wiring. The UI never
 * compiles or expands a PoE 2 filter itself, so an absent adapter leaves export
 * disabled instead of silently writing an unchecked file.
 */
export interface Poe2ExportAdapter {
  compile(input: Poe2CompileInput): Poe2CompileResult;
}
