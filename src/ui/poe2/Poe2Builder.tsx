import { useEffect, useMemo, useState } from 'react';
import { copyText } from '../download.ts';
import {
  defaultPoe2State,
  describePoe2Selection,
  POE2_MODES,
  poe2CatalogueIds,
  poe2BuildIds,
  updatePoe2State,
  type Poe2Catalogue,
  type Poe2BuildFilterOption,
  type Poe2StatePatch,
} from './catalogue.ts';
import { Poe2Controls } from './Poe2Controls.tsx';
import { DEFAULT_THEME } from '../../core/filter/themes.ts';
import { POE2_ECONOMY, type Poe2EconomySnapshot } from './economy.ts';
import { Poe2MyRulesPanel } from './Poe2MyRulesPanel.tsx';
import {
  validatePoe2CandidateState,
  encodePoe2CandidateShare,
  encodePoe2CandidateHash,
  type Poe2CandidateState,
} from './candidateState.ts';
import { decodePoe2Share } from './share.ts';
import { clearPoe2Rules, loadPoe2Rules, savePoe2Rules } from './rules.ts';
import {
  deletePoe2Build,
  listPoe2SavedBuilds,
  savePoe2Build,
  type Poe2SavedBuild,
} from './savedBuilds.ts';
import { usePoe2FiltersFolder } from '../save/usePoe2FiltersFolder.ts';
import type { FilterFileInfo } from '../../sync/fileSystem.ts';
import type { PreviewItem } from '../../core/preview/match.ts';
import Poe2SavePanel, {
  downloadValidatedPoe2Artifact,
} from '../save/Poe2SavePanel.tsx';
import { Poe2SharePanel } from './Poe2SharePanel.tsx';
import {
  Poe2SavedBuildList,
  Poe2SavedBuildsPanel,
} from './Poe2SavedBuildsPanel.tsx';
import PresetSummaryCard from '../PresetSummaryCard.tsx';
import FilterPageShell from '../filter/FilterPageShell.tsx';
import { FilterPageHeader } from '../FilterPageHeader.tsx';
import type { Poe2ExportAdapter } from './export.ts';
import ThemePreview from '../filter-simulator/ThemePreview.tsx';
import {
  POE2_SIMULATOR_PREVIEW_ITEMS,
  poe2PreviewMatchResult,
} from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import FilterPreview from '../FilterPreview.tsx';
import { APP_VERSION } from '../../version.ts';
import { detectPlatform } from '../../sync/platform.ts';
import { InstallInstructions } from '../InstallInstructions.tsx';

export interface Poe2BuilderProps {
  catalogue: Poe2Catalogue;
  economy?: Poe2EconomySnapshot | null;
  initialState?: Poe2CandidateState;
  presetVersion?: string;
  /** The PoE 2 compiler. The builder never writes an unchecked file. */
  compile: Poe2ExportAdapter;
  /** Rules imported from a share code; used in memory without overwriting storage. */
  initialRules?: readonly Record<string, unknown>[];
  /** Deterministic clock for the economy freshness notice in tests. */
  now?: number;
  onStateChange?: (state: Poe2CandidateState) => void;
  /** Build filter profiles supplied with the PoE 2 catalogue. */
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
  const [pendingLeague, setPendingLeague] = useState<Poe2CandidateState['league']>('current');
  const [pendingTheme, setPendingTheme] = useState<Poe2CandidateState['theme']>(DEFAULT_THEME);
  const [initialLoaded] = useState(() =>
    state ? loadPoe2Rules(state) : { rules: [], notices: [] },
  );
  const [rules, setRules] = useState<readonly Record<string, unknown>[]>(
    initialRules && initialRules.length > 0 ? initialRules : initialLoaded.rules,
  );
  const [committed, setCommitted] = useState(() => ({
    state,
    rules: initialRules && initialRules.length > 0 ? initialRules : initialLoaded.rules,
  }));
  const [ruleNotices, setRuleNotices] = useState<readonly string[]>(
    initialRules && initialRules.length > 0
      ? ['Imported rules from the share code. Save them if you want to keep them.']
      : initialLoaded.notices,
  );
  const [builds, setBuilds] = useState<Poe2SavedBuild[]>(() =>
    listPoe2SavedBuilds(ids),
  );
  const folder = usePoe2FiltersFolder();
  const [buildName, setBuildName] = useState('');
  const [savingBuild, setSavingBuild] = useState(false);
  const [shareCode, setShareCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [advancedResetKey, setAdvancedResetKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const compiled = useMemo(
    () => state
      ? compile.compile({
          state,
          rules,
        })
      : null,
    [compile, rules, state],
  );
  const previewEvaluate = useMemo(() => {
    if (!compiled?.ok || !compiled.evaluate) return undefined;
    const evaluate = compiled.evaluate;
    return (item: PreviewItem) => poe2PreviewMatchResult(evaluate, item);
  }, [compiled]);
  const summary = state
    ? describePoe2Selection(catalogue, state, buildProfiles)
    : null;
  const dirty = state !== null &&
    JSON.stringify({ state, rules }) !== JSON.stringify(committed);

  const commitCurrent = () => {
    setCommitted({ state, rules });
  };

  useEffect(() => {
    if (!dirty) return;
    const protectDraft = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', protectDraft);
    return () => window.removeEventListener('beforeunload', protectDraft);
  }, [dirty]);

  const applyState = (next: Poe2CandidateState, message?: string) => {
    setState(next);
    setPendingLeague(next.league ?? 'current');
    setPendingTheme(next.theme ?? DEFAULT_THEME);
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
      if (patch.league) setPendingLeague(patch.league);
      if (patch.theme) setPendingTheme(patch.theme);
      if (patch.mode) {
        const next = updatePoe2State(
          defaultPoe2State(catalogue),
          { league: pendingLeague, theme: pendingTheme, ...patch },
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
        { mode: pendingMode, league: pendingLeague, theme: pendingTheme, ...patch },
        catalogue,
        buildProfiles,
      );
      if (!next) return;
      applyState(next);
      return;
    }
    const next = updatePoe2State(state, patch, catalogue, buildProfiles);
    if (!next) {
      setError('That selection combination is not supported by the PoE 2 builder.');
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
    if (
      rules.length > 0 &&
      !window.confirm('Clear all My rules for this selection?')
    ) {
      return;
    }
    clearPoe2Rules(state);
    setRules([]);
    setRuleNotices([]);
    setNotice('Cleared My rules for this selection.');
  };

  const resetChanges = () => {
    if (!dirty) return;
    if (
      !window.confirm(
        'Discard unsaved changes and restore the last saved filter?',
      )
    ) {
      return;
    }
    setState(committed.state);
    setPendingLeague(committed.state?.league ?? 'current');
    setPendingTheme(committed.state?.theme ?? DEFAULT_THEME);
    setRules(committed.rules);
    setNotice('Reverted to the last saved filter.');
    setAdvancedResetKey((key) => key + 1);
    setError(null);
  };

  const copyShare = async () => {
    if (!state || !summary) return;
    setBusy(true);
    setError(null);
    try {
      const { code, tooLarge } = await encodePoe2CandidateShare(
      {
          label: summary?.title ?? 'PoE 2 filter',
          presetVersion: presetVersion ?? 'poe2',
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
      if (
        dirty &&
        !window.confirm(
          'Import this code and discard the current unsaved changes?',
        )
      ) {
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

  const saveBuild = async () => {
    if (!state || !summary) return;
    setSavingBuild(true);
    try {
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
      commitCurrent();
      setError(null);
      if (folder.handle && compiled?.ok && compiled.artifact) {
        const written = await folder.write(compiled.artifact);
        setNotice(`Saved ${saved.name} in the PoE 2 build scope. ${written.message}`);
      } else {
        setNotice(
          folder.supported
            ? `Saved ${saved.name} locally. Choose a filters folder to write the .filter file.`
            : `Saved ${saved.name} locally. Download the filter to keep a copy.`,
        );
      }
    } finally {
      setSavingBuild(false);
    }
  };

  const loadFolderFilter = (
    file: FilterFileInfo,
    nextState: Poe2CandidateState,
    nextRules: readonly Record<string, unknown>[],
  ): boolean => {
    if (
      dirty &&
      !window.confirm(
        `Restore ${file.name} and discard the current unsaved changes?`,
      )
    ) return false;
    const savedRules = savePoe2Rules(nextState, nextRules);
    applyState(nextState, `Restored ${file.name}.`);
    setRules(nextRules);
    setRuleNotices(savedRules.ok ? [] : [savedRules.message]);
    setCommitted({ state: nextState, rules: nextRules });
    setBuildName('');
    return true;
  };

  const loadBuild = (build: Poe2SavedBuild) => {
    if (!build.state) {
      setError(build.problem ?? 'This saved build cannot be loaded.');
      return;
    }
    if (
      dirty &&
      !window.confirm(
        `Load ${build.name} and discard the current unsaved changes?`,
      )
    ) {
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
    <FilterPageShell game="poe2">
        <div>
          <FilterPageHeader
            game="poe2"
            version={APP_VERSION}
            dirty={dirty}
            onReset={resetChanges}
            description={
              state
                ? 'Pick a build one way, tune the phase and strictness, then inspect exactly what the filter will show.'
                : 'Pick how you want to build a filter, then tune the phase, strictness and theme.'
            }
          />
          {state && compiled?.ok && compiled.artifact && (
            <p className="mt-2 max-w-xl text-[11px] text-zinc-600">
              Editing{' '}
              <code className="break-words rounded bg-ink-900/70 px-1.5 py-0.5 text-zinc-400">
                {compiled.artifact.fileName}
              </code>
            </p>
          )}
        </div>

        <main className="mt-6 flex-1 space-y-5">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
            <div className="min-w-0 space-y-5">
              <Poe2Controls
                catalogue={catalogue}
                state={state}
                onChange={change}
                builds={buildProfiles}
                pendingMode={pendingMode}
                league={state?.league ?? pendingLeague}
                theme={state?.theme ?? pendingTheme}
                leagueName={economy?.league.name ?? 'Current league'}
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
                  {compiled?.ok && compiled.artifact && (
                    <>
                      <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
                        <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                          {POE2_MODES.find(({ id }) => id === state.mode)?.label ?? state.mode}
                        </span>
                        <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                          {catalogue.phases.find((phase) => phase.id === state.phase)?.name ?? state.phase}
                        </span>
                        <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                          {catalogue.strictness.find((strictness) => strictness.id === state.strictness)?.name ?? state.strictness}
                        </span>
                        <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                          {compiled.metrics?.ruleCount ?? compiled.rules?.length ?? 0}{' '}
                          rules
                        </span>
                        <span className="rounded-full border border-ink-600 px-2 py-0.5 text-zinc-300">
                          {compiled.metrics?.baseTypeCount ?? 0} base types
                        </span>
                        {rules.length > 0 && (
                          <span className="rounded-full border border-gold-400/50 px-2 py-0.5 text-gold-300">
                            {rules.length} My rules
                          </span>
                        )}
                      </div>
                      <p className="mt-3 break-all text-[11px] text-zinc-500">
                        In-game filter name:{' '}
                        <span className="text-zinc-300">
                          {compiled.artifact.fileName}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const result = downloadValidatedPoe2Artifact(compiled.artifact!);
                          setNotice(result.message);
                          if (result.ok) commitCurrent();
                        }}
                        className="mt-3 rounded-lg bg-gold-400 px-3 py-2 text-xs font-semibold text-ink-950 transition-colors hover:bg-gold-300"
                      >
                        Download .filter
                      </button>
                      <Poe2SharePanel
                        embedded
                        code={shareCode}
                        onCodeChange={setShareCode}
                        onCopy={() => void copyShare()}
                        onImport={() => void importShare()}
                        busy={busy}
                      />
                    </>
                  )}
                </PresetSummaryCard>
              )}
              {state && previewEvaluate && (
                <ThemePreview
                  items={POE2_SIMULATOR_PREVIEW_ITEMS}
                  evaluate={previewEvaluate}
                  href={`./filter-simulator.html${encodePoe2CandidateHash(state)}`}
                  gameName="PoE 2"
                  countCaption="offline candidate preview"
                />
              )}
            </div>
          </div>

          {state && compiled?.ok && compiled.artifact && (
            <>
              <Poe2SavePanel
                dirty={dirty}
                artifact={compiled.artifact}
                onWritten={commitCurrent}
                folder={folder}
                catalogueIds={ids}
                onLoadFile={loadFolderFilter}
              >
                <Poe2SavedBuildsPanel
                  name={buildName}
                  onNameChange={setBuildName}
                  onSave={() => void saveBuild()}
                  fileName={compiled.artifact.fileName}
                  busy={savingBuild || folder.busy}
                />
                <Poe2SavedBuildList
                  builds={builds}
                  onLoad={loadBuild}
                  onDelete={removeBuild}
                />
              </Poe2SavePanel>
              <Poe2MyRulesPanel
                resetKey={advancedResetKey}
                rules={rules}
                notices={ruleNotices}
                onChange={handleRulesChange}
                onClear={clearRules}
                presetRules={compiled.presetRules}
                evaluate={compiled.evaluate}
              />
              <FilterPreview
                text={compiled.artifact.text}
                fileName={compiled.artifact.fileName}
                ruleCount={compiled.metrics?.ruleCount ?? 0}
                baseTypeCount={compiled.metrics?.baseTypeCount ?? 0}
                warnings={[]}
                storageKey="poe2-preview-open"
              />
            </>
          )}

          <InstallInstructions
            game="poe2"
            platform={detectPlatform()}
            fileName={compiled?.ok ? compiled.artifact?.fileName : undefined}
          />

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
              The code is on your clipboard. Paste it into another PoE 2
              session to restore the selection and My rules.
            </p>
          )}
        </main>

        <p className="mt-8 border-t border-ink-700 pt-4 text-xs leading-relaxed text-zinc-500">
          PoE 2 filter output is generated locally in your browser; item matching is not verified against the live client.
        </p>
          </FilterPageShell>
  );
}
