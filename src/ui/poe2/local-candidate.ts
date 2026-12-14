import {
  POE2_CANDIDATE_FORMAT_VERSION,
  poe2CandidateHeader,
  preparePoe2StarterFilter,
} from '../../core/filter/poe2/starter.ts';
import type { Poe2Rule, Poe2StyleAction } from '../../core/filter/poe2/types.ts';
import { getPoe2CandidateAppearance } from '../../core/filter/poe2/appearance.ts';
import { poe2FilterFileName, validatePoe2ArtifactOwnership } from '../../sync/poe2-file.ts';
import { APP_VERSION } from '../../version.ts';
import type { Poe2Evaluator, StyleFields } from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import {
  describePoe2Selection,
  poe2BuildIds,
  type Poe2BuildFilterOption,
} from './catalogue.ts';
import type { Poe2BuildFilterFocus } from '../../core/filter/poe2/presets.ts';
import { DEFAULT_THEME, themeColors } from '../../core/filter/themes.ts';
import {
  POE2_FAMILY_GEAR_FOCUS,
  POE2_LOCAL_CATALOGUE,
  POE2_LOCAL_CATALOGUE_IDS,
  POE2_PRESET_VERSION,
} from './local-catalogue.ts';
import { validatePoe2CandidateState, type Poe2CandidateState } from './candidate-state.ts';
import { encodePoe2CandidateHash } from './candidate-state.ts';
import { encodePoe2FilterMetadata } from './filter-metadata.ts';
import { getPoe2Registry, validatePoe2MyRules } from './poe2-registry.ts';
import generatedBuilds from '../../generated/poe2/filter-builds.json';

const LOCAL_BUILD_ID = 'entangle-oracle';
const reviewedClasses = new Set(getPoe2Registry().classes);
type AuthoredBuildClasses =
  | readonly string[]
  | Readonly<Record<'campaign' | 'maps' | 'endgame', readonly string[]>>;

// Authored builds whose gear focus is narrower than their family's.
const AUTHORED_BUILD_CLASSES: Readonly<Record<string, AuthoredBuildClasses>> = {
  'entangle-oracle': ['Staves'],
  'charged-slash-master-of-arms': ['One Hand Swords', 'Two Hand Swords'],
  'orb-of-storms-stormweaver': ['Staves'],
  'spark-stormweaver': ['Staves'],
  'ice-shot-deadeye-poe2': ['Bows', 'Quivers'],
  'ravenous-swarm-infernalist': ['Sceptres', 'Crest Shields', 'Tower Shields'],
  'assassin-shroud': {
    campaign: ['Daggers', 'Traps'],
    maps: ['Daggers'],
    endgame: ['Daggers'],
  },
  'herald-of-chayula-acolyte-of-chayula': [
    'Quarterstaves',
    'One Hand Maces',
    'Two Hand Maces',
    'Spears',
    'Bucklers',
  ],
};

interface AuthoredBuildOverride {
  familyId?: string;
  armourTags?: readonly string[];
  shieldTags?: readonly string[];
}

const AUTHORED_BUILD_OVERRIDES: Readonly<Record<string, AuthoredBuildOverride>> = {
  'assassin-shroud': {
    familyId: 'shadow',
    armourTags: ['int_armour', 'dex_armour', 'dex_int_armour'],
  },
  'herald-of-chayula-acolyte-of-chayula': {
    armourTags: ['str_int_armour', 'dex_int_armour', 'str_dex_armour'],
  },
};

function authoredClasses(buildId: string, phase: 'campaign' | 'maps' | 'endgame'): readonly string[] {
  const configured = AUTHORED_BUILD_CLASSES[buildId];
  if (!configured) return [];
  const names = Array.isArray(configured)
    ? configured
    : (configured as Readonly<Record<'campaign' | 'maps' | 'endgame', readonly string[]>>)[phase];
  return names.filter((name) => reviewedClasses.has(name));
}

function familyClasses(familyId: string): readonly string[] {
  const focus = POE2_FAMILY_GEAR_FOCUS[familyId];
  if (!focus) return [];
  return [...new Set([...focus.weaponClasses, ...focus.offhandClasses])].filter(
    (name) => reviewedClasses.has(name),
  );
}

function buildFocus(build: { id: string; familyId: string }): Poe2BuildFilterFocus {
  const override = AUTHORED_BUILD_OVERRIDES[build.id] ?? {};
  const classesFor = (phase: 'campaign' | 'maps' | 'endgame') => {
    const authored = authoredClasses(build.id, phase);
    const fallback = familyClasses(override.familyId ?? build.familyId);
    return authored.length > 0 ? authored : fallback;
  };
  return {
    id: build.id,
    familyId: override.familyId ?? build.familyId,
    ...(override.armourTags ? { armourTags: override.armourTags } : {}),
    ...(override.shieldTags ? { shieldTags: override.shieldTags } : {}),
    classesByPhase: {
      campaign: classesFor('campaign'),
      maps: classesFor('maps'),
      endgame: classesFor('endgame'),
    },
  };
}

/** The authored Oracle note; other builds carry only their guide summary. */
const ORACLE_PHASE_NOTICE = {
  campaign: 'Campaign casts Entangle from the first zone and never respecs into totems.',
};

export const POE2_LOCAL_BUILDS: readonly Poe2BuildFilterOption[] =
  generatedBuilds.builds.map((build) => ({
    id: build.id,
    name: build.name,
    summary: build.summary,
    className: build.className,
    ascendancy: build.ascendancy,
    mainSkill: build.mainSkill,
    ...(build.id === LOCAL_BUILD_ID ? { phaseNotice: ORACLE_PHASE_NOTICE } : {}),
  }));

const buildFocuses = new Map(
  generatedBuilds.builds.map((build) => [build.id, buildFocus(build)]),
);

export { POE2_LOCAL_CATALOGUE, POE2_LOCAL_CATALOGUE_IDS, POE2_PRESET_VERSION };

function failure(message: string) {
  return { ok: false as const, diagnostics: [{ line: 0, message }] };
}

export function compileLocalPoe2Filter(input: {
  state: Poe2CandidateState;
  rules: readonly Record<string, unknown>[];
  fileName?: string;
}) {
  if (!POE2_LOCAL_CATALOGUE || !POE2_LOCAL_CATALOGUE_IDS) {
    return failure('The PoE 2 starter catalogue could not be loaded.');
  }
  const catalogueIds = {
    ...POE2_LOCAL_CATALOGUE_IDS,
    builds: poe2BuildIds(POE2_LOCAL_BUILDS),
  };
  const state = validatePoe2CandidateState(input.state, catalogueIds);
  if (!state) return failure('This PoE 2 preset selection is unavailable.');
  const focus = state.mode === 'build' ? buildFocuses.get(state.buildId) : undefined;
  if (state.mode === 'build' && !focus) {
    return failure('This authored build is not available in the local candidate.');
  }
  const rules = validatePoe2MyRules(input.rules);
  if (!rules.ok) return failure(rules.errors.join(' '));
  const defaultRuleColors = themeColors(state.theme ?? DEFAULT_THEME, 'fallback');
  const defaultRuleStyles: Poe2StyleAction[] = [
    { action: 'SetTextColor', values: [...(defaultRuleColors.textColor ?? [255, 255, 255, 255])] as [number, number, number, number] },
    { action: 'SetBorderColor', values: [...(defaultRuleColors.borderColor ?? [255, 255, 255, 255])] as [number, number, number, number] },
    { action: 'SetBackgroundColor', values: [...(defaultRuleColors.backgroundColor ?? [0, 0, 0, 255])] as [number, number, number, number] },
  ];
  const custom: Poe2Rule[] = rules.validRules.map((rule) => ({
    action: rule.action as 'Show' | 'Hide',
    conditions: typeof rule.Class === 'string'
      ? [{ condition: 'Class', operator: '==', value: rule.Class }]
      : [{ condition: 'BaseType', operator: '==', value: rule.BaseType as string }],
    styles: rule.action === 'Hide'
      ? []
      : [...(getPoe2CandidateAppearance(rule.appearance) ?? defaultRuleStyles)],
  }));
  const metadata = encodePoe2FilterMetadata(state, rules.validRules);
  if (!metadata) {
    return failure('PoE 2 restore metadata is invalid or too large to include in this local candidate.');
  }
  const summary = describePoe2Selection(
    POE2_LOCAL_CATALOGUE,
    state,
    POE2_LOCAL_BUILDS,
  );
  const build = state.mode === 'build'
    ? POE2_LOCAL_BUILDS.find(({ id }) => id === state.buildId)
    : undefined;
  const header = poe2CandidateHeader(APP_VERSION, POE2_PRESET_VERSION, {
    selection: encodePoe2CandidateHash(state).slice(1),
    metadata,
    ...(build
      ? {
          build: {
            name: build.name,
            className: build.className,
            ascendancy: build.ascendancy,
          },
        }
      : { title: summary.title, subtitle: summary.eyebrow }),
    phase: state.phase,
    strictness: state.strictness,
  });
  const prepared = preparePoe2StarterFilter(
    state,
    custom,
    header,
    focus,
  );
  if (!prepared.ok) return prepared;

  const title = summary.title;
  const artifact = validatePoe2ArtifactOwnership({
    compiled: true,
    game: 'poe2',
    appVersion: APP_VERSION,
    formatVersion: POE2_CANDIDATE_FORMAT_VERSION,
    presetVersion: POE2_PRESET_VERSION,
    fileName: poe2FilterFileName(
      input.fileName?.trim() || `${title}-${state.phase}-${state.strictness}`,
    ),
    text: prepared.text,
  });
  if (!artifact.ok) return failure(`PoE 2 file validation failed: ${artifact.reason}.`);

  const evaluate: Poe2Evaluator = (item) => {
    const result = prepared.evaluate(item);
    if (!result.ok) {
      return { status: 'incomplete', missing: result.diagnostics.map(({ message }) => message) };
    }
    if (!result.match) return { status: 'no-match', reason: 'No compiled rule matched.' };
    const { action, ruleIndex } = result.match;
    const style: StyleFields = {};
    for (const directive of prepared.rules[ruleIndex]?.styles ?? []) {
      if (directive.action === 'SetFontSize') style.fontSize = directive.values[0];
      if (directive.action === 'PlayAlertSound') {
        style.alertSound = directive.values;
      }
      if (directive.action === 'PlayEffect') style.effect = directive.values[0];
      if (directive.action === 'MinimapIcon') style.minimapIcon = directive.values;
      if (directive.action === 'SetBorderColor' && directive.values.length === 4) {
        style.borderColor = directive.values;
      }
      if (directive.action === 'SetBackgroundColor' && directive.values.length === 4) {
        style.backgroundColor = directive.values;
      }
      if (directive.action === 'SetTextColor' && directive.values.length === 4) {
        style.textColor = directive.values;
      }
    }
    return { status: 'matched', action, index: ruleIndex, style };
  };

  const baseTypeCount = new Set(
    prepared.rules.flatMap((rule) =>
      rule.conditions
        .filter(({ condition }) => condition === 'BaseType')
        .map(({ value }) => value),
    ),
  ).size;
  return {
    ok: true as const,
    artifact: artifact.artifact,
    notices: prepared.notices,
    evaluate,
    metrics: { ruleCount: prepared.rules.length, baseTypeCount },
    presetRules: prepared.presetRules,
    rules: prepared.rules,
  };
}
