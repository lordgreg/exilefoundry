import { SITE_NAME } from '../../site.ts';
import { compilePoe2StarterCandidate, matchPoe2StarterCandidate } from './candidate.ts';
import {
  buildPoe2Preset,
  type Poe2BuildFilterFocus,
  type Poe2PresetSelection,
} from './presets.ts';
import type { Poe2Rule } from './types.ts';

export const POE2_CANDIDATE_FORMAT_VERSION = 1;

/** Shared header for local candidate compilation and the pinned smoke filters. */
export function poe2CandidateHeader(
  appVersion: string,
  presetVersion: string,
  selection?: string,
  metadata?: string,
): string[] {
  return [
    `# ${SITE_NAME} ${appVersion} - filter format ${POE2_CANDIDATE_FORMAT_VERSION}`,
    '# Game: poe2',
    `# Presets: ${presetVersion}`,
    '# Candidate: local-only',
    ...(selection ? [`# Selection: ${selection}`] : []),
    ...(metadata ? [metadata] : []),
  ];
}

/** Composes and checks the same reviewed rules for local export and preview. */
export function preparePoe2StarterFilter(
  selection: Poe2PresetSelection,
  rules: readonly Poe2Rule[],
  header: string[],
  buildFocus?: Poe2BuildFilterFocus,
) {
  const preset = buildPoe2Preset(selection, buildFocus);
  const filter = { header, rules: [...rules, ...preset.rules] };
  const compiled = compilePoe2StarterCandidate(filter);
  if (!compiled.ok || compiled.value === undefined) {
    return { ok: false as const, diagnostics: compiled.diagnostics };
  }
  return {
    ok: true as const,
    text: compiled.value,
    notices: compiled.notices,
    evaluate: (item: unknown) => matchPoe2StarterCandidate(filter, item),
    rules: filter.rules,
    presetRules: preset.rules,
  };
}
