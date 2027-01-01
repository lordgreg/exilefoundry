import {
  POE2_CANDIDATE_FORMAT_VERSION,
  poe2CandidateHeader,
  preparePoe2StarterFilter,
} from '../../core/filter/poe2/starter.ts';
import type { Poe2Rule, Poe2StyleAction } from '../../core/filter/poe2/types.ts';
import {
  isPoe2DefenceTag,
  poe2DefenceConditions,
} from '../../core/filter/poe2/defence.ts';
import { getPoe2CandidateAppearance } from '../../core/filter/poe2/appearance.ts';
import type { Style } from '../../core/filter/types.ts';
import { styleToPoe2 } from './rules-adapter.ts';
import { poe2FilterFileName, validatePoe2ArtifactOwnership } from '../../sync/poe2-file.ts';
import { customFilterFileName, type SavedFilterVariant } from '../../core/filter/name.ts';
import { APP_VERSION } from '../../version.ts';
import type { Poe2Evaluator, StyleFields } from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import {
  describePoe2Selection,
  poe2BuildIds,
  type Poe2BuildFilterOption,
} from './catalogue.ts';
import type { Poe2BuildFilterFocus } from '../../core/filter/poe2/presets.ts';
import type { BuildFilterFocusProfile } from '../../core/builds/build-filter-profile.ts';
import { DEFAULT_THEME, themeColors } from '../../core/filter/themes.ts';
import {
  POE2_LOCAL_CATALOGUE,
  POE2_LOCAL_CATALOGUE_IDS,
  POE2_PRESET_VERSION,
} from './local-catalogue.ts';
import { validatePoe2CandidateState, type Poe2CandidateState } from './candidate-state.ts';
import { encodePoe2CandidateHash } from './candidate-state.ts';
import { encodePoe2FilterMetadata } from './filter-metadata.ts';
import { validatePoe2MyRules } from './poe2-registry.ts';
import generatedBuilds from '../../generated/poe2/filter-builds.json';

const LOCAL_BUILD_ID = 'entangle-oracle';

function buildFocus(build: {
  id: string;
  familyId: string;
  focus?: BuildFilterFocusProfile;
}): Poe2BuildFilterFocus {
  return {
    id: build.id,
    familyId: build.familyId,
    focus: build.focus ?? { phases: {} },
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
  exactFileName?: string;
  customFile?: boolean;
  savedBuild?: SavedFilterVariant;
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
  const defaultRuleColors = themeColors(state.theme ?? DEFAULT_THEME, 'gold');
  const defaultRuleStyles: Poe2StyleAction[] = [
    { action: 'SetTextColor', values: [...(defaultRuleColors.textColor ?? [255, 255, 255, 255])] as [number, number, number, number] },
    { action: 'SetBorderColor', values: [...(defaultRuleColors.borderColor ?? [255, 255, 255, 255])] as [number, number, number, number] },
    { action: 'SetBackgroundColor', values: [...(defaultRuleColors.backgroundColor ?? [0, 0, 0, 255])] as [number, number, number, number] },
  ];
  const custom: Poe2Rule[] = rules.validRules
    .filter((rule) => rule.disabled !== true)
    .map((rule) => {
    const conditions: Poe2Rule['conditions'] = [];
    if (typeof rule.Class === 'string') {
      conditions.push({ condition: 'Class', operator: '==', value: rule.Class });
    }
    if (typeof rule.BaseType === 'string') {
      conditions.push({ condition: 'BaseType', operator: '==', value: rule.BaseType });
    }
    if (isPoe2DefenceTag(rule.defence)) {
      conditions.push(...poe2DefenceConditions(rule.defence));
    }
    if (typeof rule.rarity === 'string') {
      conditions.push({
        condition: 'Rarity',
        operator: '==',
        value: rule.rarity as 'Normal' | 'Magic' | 'Rare' | 'Unique',
      });
    }
    for (const [field, condition] of [
      ['itemLevel', 'ItemLevel'],
      ['areaLevel', 'AreaLevel'],
      ['stackSize', 'StackSize'],
      ['quality', 'Quality'],
      ['sockets', 'Sockets'],
      ['linkedSockets', 'LinkedSockets'],
      ['mapTier', 'WaystoneTier'],
    ] as const) {
      const range = rule[field] as { min?: number; max?: number } | undefined;
      if (!range) continue;
      if (range.min !== undefined) {
        conditions.push({ condition, operator: '>=', value: range.min });
      }
      if (range.max !== undefined) {
        conditions.push({ condition, operator: '<=', value: range.max });
      }
    }
    const explicitStyle =
      rule.action === 'Show' && rule.style && typeof rule.style === 'object'
        ? styleToPoe2(rule.style as Style)
        : [];
    return {
      action: rule.action as 'Show' | 'Hide',
      conditions,
      styles: rule.action === 'Hide'
        ? []
        : explicitStyle.length > 0
          ? explicitStyle
          : [...(getPoe2CandidateAppearance(rule.appearance) ?? defaultRuleStyles)],
      ...(rule.continue === true ? { continue: true } : {}),
    };
  });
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
  const officialFileName = poe2FilterFileName(
    input.fileName?.trim() || `${title}-${state.phase}-${state.strictness}`,
  );
  const fileName = input.exactFileName ??
    (input.customFile || input.savedBuild
      ? customFilterFileName(officialFileName, input.savedBuild)
      : officialFileName);
  const artifact = validatePoe2ArtifactOwnership({
    compiled: true,
    game: 'poe2',
    appVersion: APP_VERSION,
    formatVersion: POE2_CANDIDATE_FORMAT_VERSION,
    presetVersion: POE2_PRESET_VERSION,
    fileName,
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
    presetRuleMeta: prepared.presetRuleMeta,
    rules: prepared.rules,
  };
}
