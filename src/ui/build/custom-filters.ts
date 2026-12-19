import type { Rule } from '../../core/filter/types.ts';
import {
  STRICTNESS_LABELS_PUBLIC,
  type Phase,
  type Strictness,
} from '../../core/filter/presets.ts';
import { encodePoe2CandidateHash, type Poe2CandidateState, type Poe2Phase } from '../poe2/candidate-state.ts';
import { poe2BuildIds } from '../poe2/catalogue.ts';
import { compileLocalPoe2Filter, POE2_LOCAL_BUILDS, POE2_LOCAL_CATALOGUE_IDS } from '../poe2/local-candidate.ts';
import { loadPoe2Rules } from '../poe2/rules.ts';
import { listPoe2SavedBuilds } from '../poe2/saved-builds.ts';
import type { ValidatedPoe2Artifact } from '../../sync/poe2-file.ts';
import { listBuilds } from '../presets/storage.ts';
import { loadCustomRulesWithNotices } from '../rules/storage.ts';
import { shapeRules } from '../../core/rules/sanitize.ts';
import { coerceWizardState, ruleKey, wizardHash, type WizardState } from '../wizard-state.ts';
import { generatePoe1BuildFilter, poe1BuildFilterState, poe2BuildFilterState } from './build-filter-files.ts';

interface GuideCustomFilterBase {
  id: string;
  source: 'live' | 'saved';
  title: string;
  rulesCount: number;
  phase: Phase | Poe2Phase;
  strictness: Strictness;
  fileName: string;
  selection: string;
  href: string;
}

export interface Poe1GuideCustomFilter extends GuideCustomFilterBase {
  game: 'poe1';
  state: WizardState;
  rules: Rule[];
  artifact: { fileName: string; text: string };
}

export interface Poe2GuideCustomFilter extends GuideCustomFilterBase {
  game: 'poe2';
  state: Poe2CandidateState;
  rules: readonly Record<string, unknown>[];
  artifact: ValidatedPoe2Artifact;
}

export type GuideCustomFilter = Poe1GuideCustomFilter | Poe2GuideCustomFilter;

const PHASE_WORDS: Record<Phase | Poe2Phase, string> = {
  leveling: 'Leveling',
  endgame: 'Endgame',
  campaign: 'Campaign',
  maps: 'Mapping',
};

export function describeGuideCustomFilter(filter: GuideCustomFilter): string {
  const noun = filter.rulesCount === 1 ? 'rule' : 'rules';
  const origin = filter.source === 'live'
    ? filter.game === 'poe1'
      ? " · shared across this build's phases"
      : ''
    : ' · named configuration';
  return `${filter.rulesCount} ${noun} · ${PHASE_WORDS[filter.phase]} · ${STRICTNESS_LABELS_PUBLIC[filter.strictness]}${origin}`;
}

export function collectPoe1CustomFilters({
  buildId,
  recommendedPhase,
  recommendedStrictness,
}: {
  buildId: string;
  recommendedPhase: Phase;
  recommendedStrictness: Strictness;
}): Poe1GuideCustomFilter[] {
  const filters: Poe1GuideCustomFilter[] = [];
  const liveState = poe1BuildFilterState(buildId, recommendedPhase, recommendedStrictness);
  if (liveState) {
    const { rules } = loadCustomRulesWithNotices(ruleKey(liveState));
    if (rules.length > 0) {
      const artifact = generatePoe1BuildFilter(liveState, rules);
      const selection = wizardHash(liveState);
      filters.push({
        game: 'poe1',
        id: 'live',
        source: 'live',
        title: 'My rules',
        rulesCount: rules.length,
        phase: liveState.phase,
        strictness: liveState.strictness,
        fileName: artifact.fileName,
        selection,
        href: `/filter.html#${selection}`,
        state: liveState,
        rules,
        artifact: { fileName: artifact.fileName, text: artifact.text },
      });
    }
  }

  for (const build of listBuilds()) {
    if (!build.state || build.state.mode !== 'build' || build.state.buildId !== buildId) continue;
    const state = coerceWizardState(build.state as Partial<WizardState>);
    if (state.mode !== 'build' || state.buildId !== buildId) continue;
    const rules = Array.isArray(build.customRules)
      ? shapeRules(build.customRules).rules
      : [];
    const artifact = generatePoe1BuildFilter(
      state,
      rules,
      rules.length > 0 ? { id: build.id, name: build.name } : undefined,
    );
    const selection = wizardHash(state);
    filters.push({
      game: 'poe1',
      id: `saved:${build.id}`,
      source: 'saved',
      title: build.name,
      rulesCount: rules.length,
      phase: state.phase,
      strictness: state.strictness,
      fileName: artifact.fileName,
      selection,
      href: `/filter.html#${selection}&saved=${encodeURIComponent(build.id)}`,
      state,
      rules,
      artifact: { fileName: artifact.fileName, text: artifact.text },
    });
  }
  return filters;
}

export function collectPoe2CustomFilters({
  buildId,
  recommendedPhase,
  recommendedStrictness,
}: {
  buildId: string;
  recommendedPhase: Poe2Phase;
  recommendedStrictness: Strictness;
}): Poe2GuideCustomFilter[] {
  const catalogue = POE2_LOCAL_CATALOGUE_IDS;
  const liveState = poe2BuildFilterState(buildId, recommendedPhase, recommendedStrictness);
  if (!catalogue || !liveState) return [];

  const filters: Poe2GuideCustomFilter[] = [];
  const liveRules = loadPoe2Rules(liveState).rules;
  if (liveRules.length > 0) {
    const compiled = compileLocalPoe2Filter({ state: liveState, rules: liveRules, customFile: true });
    if (compiled.ok) {
      const selection = encodePoe2CandidateHash(liveState).slice(1);
      filters.push({
        game: 'poe2',
        id: 'live',
        source: 'live',
        title: 'My rules',
        rulesCount: liveRules.length,
        phase: liveState.phase,
        strictness: liveState.strictness,
        fileName: compiled.artifact.fileName,
        selection,
        href: `/filter.html?game=poe2${encodePoe2CandidateHash(liveState)}`,
        state: liveState,
        rules: liveRules,
        artifact: compiled.artifact,
      });
    }
  }

  const saved = listPoe2SavedBuilds({ ...catalogue, builds: poe2BuildIds(POE2_LOCAL_BUILDS) });
  for (const build of saved) {
    if (build.problem || !build.state || build.state.mode !== 'build' || build.state.buildId !== buildId) continue;
    const compiled = compileLocalPoe2Filter({
      state: build.state,
      rules: build.rules,
      ...(build.rules.length > 0
        ? { customFile: true, savedBuild: { id: build.id, name: build.name } }
        : {}),
    });
    if (!compiled.ok) continue;
    const selection = encodePoe2CandidateHash(build.state).slice(1);
    filters.push({
      game: 'poe2',
      id: `saved:${build.id}`,
      source: 'saved',
      title: build.name,
      rulesCount: build.rules.length,
      phase: build.state.phase,
      strictness: build.state.strictness,
      fileName: compiled.artifact.fileName,
      selection,
      href: `/filter.html?game=poe2${encodePoe2CandidateHash(build.state)}&saved=${encodeURIComponent(build.id)}`,
      state: build.state,
      rules: build.rules,
      artifact: compiled.artifact,
    });
  }
  return filters;
}
