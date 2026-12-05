import { useMemo, useState } from 'react';
import { copyText } from '../download.ts';
import {
  defaultPoe2State,
  describePoe2Selection,
  poe2CatalogueIds,
  poe2BuildIds,
  updatePoe2State,
  type Poe2Catalogue,
  type Poe2BuildFilterOption,
  type Poe2StatePatch,
} from './catalogue.ts';
import { Poe2Controls } from './Poe2Controls.tsx';
import type { Poe2EconomySnapshot } from './economy.ts';
import { Poe2MyRulesPanel } from './Poe2MyRulesPanel.tsx';
import { getPoe2BetaNotice } from './beta.ts';
import {
  validatePoe2CandidateState,
  encodePoe2CandidateShare,
  encodePoe2CandidateHash,
  type Poe2CandidateState,
} from './candidateState.ts';
import { POE2_ECONOMY } from './economy.ts';
import { decodePoe2Share } from './share.ts';
import { clearPoe2Rules, loadPoe2Rules, savePoe2Rules } from './rules.ts';
import {
  deletePoe2Build,
  listPoe2SavedBuilds,
  savePoe2Build,
  type Poe2SavedBuild,
} from './savedBuilds.ts';
import Poe2SavePanel from '../save/Poe2SavePanel.tsx';
import { Poe2SharePanel } from './Poe2SharePanel.tsx';
import { Poe2SavedBuildsPanel } from './Poe2SavedBuildsPanel.tsx';
import { Poe2EconomyPanel } from './Poe2EconomyPanel.tsx';
import PresetSummaryCard from '../PresetSummaryCard.tsx';
import SiteHeader from '../SiteHeader.tsx';
import { PageHeading } from '../PageHeading.tsx';
import type { Poe2ExportAdapter } from './export.ts';
import CollapseChevron from '../CollapseChevron.tsx';
import Poe2CandidatePreview from '../demo/poe2/Poe2CandidatePreview.tsx';

const BETA_NOTICE = getPoe2BetaNotice();

export interface Poe2BuilderProps {
  catalogue: Poe2Catalogue;
  economy?: Poe2EconomySnapshot | null;
  initialState?: Poe2CandidateState;
  presetVersion?: string;
  /** The local candidate compiler. The builder never writes an unchecked file. */
  compile: Poe2ExportAdapter;
  /** Rules imported from a share code; used in memory without overwriting storage. */
  initialRules?: readonly Record<string, unknown>[];
  /** Deterministic clock for the economy freshness notice in tests. */
  now?: number;
  onStateChange?: (state: Poe2CandidateState) => void;
  /** Development-only guide/build fixtures; never loaded from production catalogues. */
  buildProfiles?: readonly Poe2BuildFilterOption[];
}

function initialSelection(
  catalogue: Poe2Catalogue,
  initialState: Poe2CandidateState | undefined,
  builds: readonly Poe2BuildFilterOption[],
): Poe2CandidateState | null {
  if (
    initialState &&
    validatePoe2CandidateState(initialState, {
      ...poe2CatalogueIds(catalogue),
      builds: poe2BuildIds(builds),
    })
  ) {
    return initialState;
  }
  return null;
}

export function Poe2Builder({
  catalogue,
  economy = POE2_ECONOMY,
  initialState,
  presetVersion,
  compile,
  initialRules,
  now,
  onStateChange,
  buildProfiles = [],
}: Poe2BuilderProps) {
  const ids = useMemo(
    () => ({ ...poe2CatalogueIds(catalogue), builds: poe2BuildIds(buildProfiles) }),
    [catalogue, buildProfiles],
  );
  const [state, setState] = useState<Poe2CandidateState | null>(() =>
    initialSelection(catalogue, initialState, buildProfiles),
  );
  const [pendingMode, setPendingMode] = useState<Poe2CandidateState['mode'] | null>(null);
  const [initialLoaded] = useState(() =>
    state ? loadPoe2Rules(state) : { rules: [], notices: [] },
  );
  const [rules, setRules] = useState<readonly Record<string, unknown>[]>(
    initialRules && initialRules.length > 0 ? initialRules : initialLoaded.rules,
  );
  const [ruleNotices, setRuleNotices] = useState<readonly string[]>(
    initialRules && initialRules.length > 0
      ? ['Imported rules from the share code. Save them if you want to keep them.']
      : initialLoaded.notices,
  );
  const [builds, setBuilds] = useState<Poe2SavedBuild[]>(() =>
    listPoe2SavedBuilds(ids),
  );
  const [buildName, setBuildName] = useState('');
  const [shareCode, setShareCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const compiled = useMemo(
    () => state ? compile.compile({ state, rules }) : null,
    [compile, rules, state],
  );
  const summary = state
    ? describePoe2Selection(catalogue, state, buildProfiles)
    : null;

  const applyState = (next: Poe2CandidateState, message?: string) => {
    setState(next);
    setPendingMode(null);
    const loaded = loadPoe2Rules(next);
    setRules(loaded.rules);
    setRuleNotices(loaded.notices);
    setError(null);
    setNotice(message ?? null);
    onStateChange?.(next);
  };

  const change = (patch: Poe2StatePatch) => {
    if (!state) {
      if (patch.mode) {
        const next = updatePoe2State(
          defaultPoe2State(catalogue),
          patch,
          catalogue,
          buildProfiles,
        );
        if (next) applyState(next);
        else setPendingMode(patch.mode);
        return;
      }
      if (!pendingMode) return;
      const next = updatePoe2State(
        defaultPoe2State(catalogue),
        { mode: pendingMode, ...patch },
        catalogue,
        buildProfiles,
      );
      if (!next) return;
      applyState(next);
      return;
    }
    const next = updatePoe2State(state, patch, catalogue, buildProfiles);
    if (!next) {
      setError('That selection combination is not supported by the PoE 2 beta.');
      return;
    }
    applyState(next);
  };

  const handleRulesChange = (nextRules: readonly Record<string, unknown>[]) => {
    if (!state) return;
    const saved = savePoe2Rules(state, nextRules);
    setRules(nextRules);
    setRuleNotices(saved.ok ? [] : [saved.message]);
  };

  const clearRules = () => {
    if (!state) return;
    clearPoe2Rules(state);
    setRules([]);
    setRuleNotices([]);
    setNotice('Cleared My rules for this selection.');
  };

  const copyShare = async () => {
    if (!state || !summary) return;
    setBusy(true);
    setError(null);
    try {
      const { code, tooLarge } = await encodePoe2CandidateShare(
      {
          label: summary?.title ?? 'PoE 2 filter',
          presetVersion: presetVersion ?? 'poe2-beta',
          state,
          customRules: rules,
        },
        ids,
      );
      if (tooLarge) {
        setError('This code is too large to copy. Remove some My rules first.');
        return;
      }
      if (!(await copyText(code))) {
        setError('Could not copy the PoE 2 code.');
        return;
      }
      setCopied(true);
      setNotice('PoE 2 share code copied. It carries the selection and My rules.');
    } catch {
      setError('Could not create a PoE 2 share code.');
    } finally {
      setBusy(false);
    }
  };

  const importShare = async () => {
    const code = shareCode.trim();
    if (!code) {
      setError('Paste a Path of Exile 2 v2 code first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await decodePoe2Share(code, ids);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const next = result.payload.state;
      const saved = savePoe2Rules(next, result.payload.customRules ?? []);
      setShareCode('');
      applyState(
        next,
        'Imported the PoE 2 selection and My rules from the code.',
      );
      if (!saved.ok) setRuleNotices([saved.message]);
    } finally {
      setBusy(false);
    }
  };

  const saveBuild = () => {
    if (!state || !summary) return;
    const saved = savePoe2Build(
      {
        name: buildName.trim() || summary.title,
        state,
        rules,
        presetVersion,
      },
      ids,
    );
    if (!saved) {
      setError('Could not save this PoE 2 build.');
      return;
    }
    setBuilds(listPoe2SavedBuilds(ids));
    setBuildName('');
    setError(null);
    setNotice(`Saved ${saved.name} in the PoE 2 build scope.`);
  };

  const loadBuild = (build: Poe2SavedBuild) => {
    if (!build.state) {
      setError(build.problem ?? 'This saved build cannot be loaded.');
      return;
    }
    const saved = savePoe2Rules(build.state, build.rules);
    applyState(build.state, `Loaded ${build.name}.`);
    if (!saved.ok) setRuleNotices([saved.message]);
    setBuildName(build.name);
  };

  const removeBuild = (build: Poe2SavedBuild) => {
    deletePoe2Build(build.id);
    setBuilds(listPoe2SavedBuilds(ids));
    if (buildName === build.name) setBuildName('');
    setNotice(`Deleted ${build.name} from the PoE 2 build scope.`);
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader active="filter" game="poe2" />
      <div className="mx-auto flex max-w-6xl flex-col px-5 py-8 pb-28 sm:px-8 sm:py-12 lg:pb-12">
        <header>
          <PageHeading
            eyebrow={
              <>
                Path of Exile 2{' '}
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-amber-300">
                  beta
                </span>
              </>
            }
            title="Filter builder"
            description="Choose a filter focus, then tune its phase, strictness and rules."
          />
        </header>

        <main className="mt-6 flex-1 space-y-5">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
            <div className="min-w-0 space-y-5">
              <Poe2Controls
                catalogue={catalogue}
                state={state}
                onChange={change}
                builds={buildProfiles}
                pendingMode={pendingMode}
              />
              {!state && (
                <p className="rounded-lg border border-ink-700 bg-ink-900/40 px-3 py-2 text-xs leading-relaxed text-zinc-500">
                  Nothing is selected yet. Choose a way to build to generate a
                  filter. No family, phase or strictness is preselected.
                </p>
              )}
            </div>

            <div className="min-w-0 space-y-5">
              {state && summary && compiled && (
                <PresetSummaryCard
                  eyebrow={summary.eyebrow}
                  title={summary.title}
                  description={summary.summary}
                >
                  <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">{state.mode}</span>
                    <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                      {catalogue.phases.find((phase) => phase.id === state.phase)?.name ?? state.phase}
                    </span>
                    <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                      {catalogue.strictness.find((strictness) => strictness.id === state.strictness)?.name ?? state.strictness}
                    </span>
                    <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">{rules.length} My rules</span>
                    {compiled.ok && compiled.metrics && (
                      <>
                        <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                          {compiled.metrics.ruleCount} rules
                        </span>
                        <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                          {compiled.metrics.baseTypeCount} base types
                        </span>
                      </>
                    )}
                  </div>
                  <details className="mt-3 text-xs text-amber-200/80">
                    <summary className="cursor-pointer">Candidate verification details</summary>
                    <div className="mt-2 space-y-1 leading-relaxed">
                      <p>{BETA_NOTICE.summary}</p>
                      <p>{BETA_NOTICE.guide.message}</p>
                      <p>Patch equivalence: {BETA_NOTICE.target?.releaseEquivalenceProven ? 'proven' : 'not proven'}; client matching is not verified.</p>
                    </div>
                  </details>
                  {!compiled.ok && (
                    <div role="alert" className="mt-3 space-y-1 text-xs text-red-300">
                      {(compiled.diagnostics ?? []).map((diagnostic) => (
                        <p key={`${diagnostic.line}:${diagnostic.message}`}>{diagnostic.message}</p>
                      ))}
                    </div>
                  )}
                  {compiled.ok && compiled.artifact && (
                    <Poe2SavePanel artifact={compiled.artifact} unavailableNote="The local candidate compiler has not validated this filter.">
                      <div className="mt-4 space-y-3">
                        <Poe2SharePanel
                          embedded
                          code={shareCode}
                          onCodeChange={setShareCode}
                          onCopy={() => void copyShare()}
                          onImport={() => void importShare()}
                          busy={busy}
                        />
                        <Poe2SavedBuildsPanel
                          builds={builds}
                          name={buildName}
                          onNameChange={setBuildName}
                          onSave={saveBuild}
                          onLoad={loadBuild}
                          onDelete={removeBuild}
                        />
                      </div>
                    </Poe2SavePanel>
                  )}
                </PresetSummaryCard>
              )}
              {state && compiled?.ok && compiled.evaluate && (
                <Poe2CandidatePreview
                  evaluator={compiled.evaluate}
                  href={`./demo.html${encodePoe2CandidateHash(state)}`}
                />
              )}
              {state && (
                <>
                  <Poe2EconomyPanel economy={economy} now={now} />
                  <Poe2MyRulesPanel
                    rules={rules}
                    notices={ruleNotices}
                    onChange={handleRulesChange}
                    onClear={clearRules}
                    presetRules={compiled?.ok ? compiled.presetRules : undefined}
                    evaluate={compiled?.ok ? compiled.evaluate : undefined}
                  />
                </>
              )}
            </div>
          </div>

          <details className="rounded-xl border border-ink-700 bg-ink-800/40 p-4 text-sm">
            <summary className="flex cursor-pointer items-center gap-2 text-zinc-200">
              <CollapseChevron open={false} />
              How to install
            </summary>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-zinc-400">
              <li>Download the candidate file.</li>
              <li>Place it in the Path of Exile 2 filter folder.</li>
              <li>Choose it in the game&apos;s Options → UI → Item Filter menu.</li>
            </ol>
          </details>

          {notice && (
            <p role="status" className="text-[11px] text-amber-300">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="text-[11px] text-red-300">
              {error}
            </p>
          )}
          {copied && (
            <p className="text-[11px] text-zinc-500">
              The code is on your clipboard. Paste it into another PoE 2 beta
              session to restore the selection and My rules.
            </p>
          )}
        </main>

        <p className="mt-8 border-t border-ink-700 pt-4 text-xs leading-relaxed text-zinc-500">
          Base item data from RePoE. PoE 2 economy tiers from poe.ninja. No PoE 2
          guides are published.
        </p>
      </div>
    </div>
  );
}
