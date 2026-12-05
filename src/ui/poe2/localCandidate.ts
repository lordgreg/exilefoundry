import sparkDraft from '../../poe2/builds/seeds/spark-sorceress-chronomancer-draft.json';
import {
  POE2_CANDIDATE_FORMAT_VERSION,
  poe2CandidateHeader,
  preparePoe2StarterFilter,
} from '../../core/filter/poe2/starter.ts';
import type { Poe2Rule, Poe2StyleAction } from '../../core/filter/poe2/types.ts';
import { getPoe2CandidateAppearance } from '../../core/filter/poe2/appearance.ts';
import { poe2FilterFileName, validatePoe2ArtifactOwnership } from '../../sync/poe2File.ts';
import { APP_VERSION } from '../../version.ts';
import type { Poe2Evaluator, StyleFields } from '../demo/poe2/Poe2ClipboardView.tsx';
import { describePoe2Selection } from './catalogue.ts';
import { DEFAULT_THEME, themeColors } from '../../core/filter/themes.ts';
import {
  POE2_LOCAL_CATALOGUE,
  POE2_LOCAL_CATALOGUE_IDS,
  POE2_PRESET_VERSION,
} from './localCatalogue.ts';
import { validatePoe2CandidateState, type Poe2CandidateState } from './candidateState.ts';
import { encodePoe2CandidateHash } from './candidateState.ts';
import { encodePoe2FilterMetadata } from './filterMetadata.ts';
import { getPoe2Registry, validatePoe2MyRules } from './poe2Registry.ts';

const sparkSkill = sparkDraft.skills.find(({ name }) => name === 'Spark');
const mainHand = sparkDraft.equipment.find(
  ({ slot }) => slot === 'weaponSet1MainHand',
);
const reviewedClasses = new Set(getPoe2Registry().classes);
const sparkClasses = [
  ...(mainHand?.item.includes('Wand') && reviewedClasses.has('Wands')
    ? ['Wands']
    : []),
  ...(sparkSkill && reviewedClasses.has('Uncut Skill Gems')
    ? ['Uncut Skill Gems']
    : []),
  ...(sparkSkill?.supports?.length && reviewedClasses.has('Uncut Support Gems')
    ? ['Uncut Support Gems']
    : []),
];

export const POE2_LOCAL_BUILDS = [{
  id: sparkDraft.id,
  name: 'Spark · Chronomancer (draft fixture)',
  summary:
    'Prioritizes authored Wand equipment and Spark/support gem requirements; item matching is not verified.',
  phaseNotice: {
    maps: 'No maps-stage equipment snapshot is authored; the candidate reuses authored endgame priorities.',
  },
}] as const;
export const POE2_LOCAL_BUILD_FOCUS = {
  id: sparkDraft.id,
  classesByPhase: {
    campaign: sparkClasses,
    maps: sparkClasses,
    endgame: sparkClasses,
  },
} as const;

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
  const state = validatePoe2CandidateState(input.state, POE2_LOCAL_CATALOGUE_IDS);
  if (!state) return failure('This PoE 2 preset selection is unavailable.');
  const rules = validatePoe2MyRules(input.rules);
  if (!rules.ok) return failure(rules.errors.join(' '));
  if (
    sparkDraft.gameVersion !== '0.5.0' ||
    sparkDraft.game !== 'poe2' ||
    (state.mode === 'build' && state.buildId !== POE2_LOCAL_BUILD_FOCUS.id)
  ) {
    return failure('The local build-filter fixture is not compatible with this candidate.');
  }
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
  const header = poe2CandidateHeader(
    APP_VERSION,
    POE2_PRESET_VERSION,
    encodePoe2CandidateHash(state).slice(1),
    metadata,
  );
  const prepared = preparePoe2StarterFilter(
    state,
    custom,
    header,
    state.mode === 'build' ? POE2_LOCAL_BUILD_FOCUS : undefined,
  );
  if (!prepared.ok) return prepared;

  const title = describePoe2Selection(
    POE2_LOCAL_CATALOGUE,
    state,
    POE2_LOCAL_BUILDS,
  ).title;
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
