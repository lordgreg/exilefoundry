import catalogue from '../../../generated/poe2/presets.json';
import { SITE_NAME, SITE_ORIGIN } from '../../site.ts';
import { compilePoe2StarterCandidate, matchPoe2StarterCandidate } from './candidate.ts';
import {
  buildPoe2PresetWithMeta,
  type Poe2BuildFilterFocus,
  type Poe2PresetSelection,
} from './presets.ts';
import type { Poe2Rule } from './types.ts';

export const POE2_CANDIDATE_FORMAT_VERSION = 1;

type Poe2CandidatePhase = Poe2PresetSelection['phase'];
type Poe2CandidateStrictness = Poe2PresetSelection['strictness'];

/** Authored build shown in the export header, mirroring the PoE 1 `Build:` line. */
export interface Poe2CandidateBuild {
  name: string;
  className?: string;
  ascendancy?: string;
}

/** Everything the candidate header may describe; every field is optional. */
export interface Poe2CandidateHeaderDetails {
  /** Canonical selection query string, without the leading `#`. */
  selection?: string;
  /** Same-browser restore comment, already prefixed with `# EF Candidate: `. */
  metadata?: string;
  /** Selected build, emitted as `Build: <name> - <class> / <ascendancy>`. */
  build?: Poe2CandidateBuild;
  /** Selection title for family, ascendancy and from-scratch modes. */
  title?: string;
  /** Short mode label appended to a non-build title, e.g. `Family preset`. */
  subtitle?: string;
  phase?: Poe2CandidatePhase;
  strictness?: Poe2CandidateStrictness;
}

/**
 * Campaign note mirroring the PoE 1 `Leveling stages:` line. It describes what
 * the preset matrix does, not a measured in-game outcome.
 */
const CAMPAIGN_STAGES =
  'Campaign stages: quest items and uncut gems always shown - gear gates rise with strictness';

function labelOf(
  options: readonly { id: string; name: string }[],
  id: string,
): string {
  return options.find((option) => option.id === id)?.name ?? id;
}

/** The line the file lister and the game read as the build name. */
function buildLine(details: Poe2CandidateHeaderDetails): string | undefined {
  if (details.build) {
    const { name, className, ascendancy } = details.build;
    const classLabel = className
      ? ` - ${className}${ascendancy ? ` / ${ascendancy}` : ''}`
      : '';
    return `# Build: ${name}${classLabel}`;
  }
  if (!details.title) return undefined;
  return `# Build: ${details.title}${details.subtitle ? ` - ${details.subtitle}` : ''}`;
}

/** Shared header for local candidate compilation and the pinned smoke filters. */
export function poe2CandidateHeader(
  appVersion: string,
  presetVersion: string,
  details: Poe2CandidateHeaderDetails = {},
): string[] {
  const build = buildLine(details);
  const phase = details.phase
    ? `# Phase: ${labelOf(catalogue.phases, details.phase)}${
        details.strictness
          ? ` - ${labelOf(catalogue.strictness, details.strictness)}`
          : ''
      }`
    : undefined;
  return [
    `# ${SITE_NAME} ${appVersion} - filter format ${POE2_CANDIDATE_FORMAT_VERSION}`,
    '# Game: poe2',
    '# Build-specific loot filter - local candidate',
    ...(build ? [build] : []),
    ...(phase ? [phase] : []),
    ...(details.phase === 'campaign' ? [`# ${CAMPAIGN_STAGES}`] : []),
    ...(details.selection ? [`# Selection: ${details.selection}`] : []),
    `# Presets: ${presetVersion}`,
    `# Generated at ${SITE_ORIGIN}/`,
    '# Not affiliated with or endorsed by Grinding Gear Games.',
    ...(details.metadata ? [details.metadata] : []),
  ];
}

/** Composes and checks the same reviewed rules for local export and preview. */
export function preparePoe2StarterFilter(
  selection: Poe2PresetSelection,
  rules: readonly Poe2Rule[],
  header: string[],
  buildFocus?: Poe2BuildFilterFocus,
) {
  const preset = buildPoe2PresetWithMeta(selection, buildFocus);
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
    presetRuleMeta: preset.ruleMeta,
  };
}
