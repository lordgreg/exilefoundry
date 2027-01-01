/**
 * PoE 2 filter adapter. It owns only PoE 2 state, compilation, rules, sharing
 * and folder persistence; every visible control is the shared PoE 1 filter
 * component rendered by the same page route.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { copyText } from '../download.ts';
import { loadGameGoodState, saveGameGoodState } from '../good-state.ts';
import {
  defaultPoe2State,
  describePoe2Selection,
  POE2_MODES,
  poe2CatalogueIds,
  poe2BuildIds,
  getPoe2Family as getFamily,
  updatePoe2State,
  type Poe2Catalogue,
  type Poe2BuildFilterOption,
  type Poe2StatePatch,
} from './catalogue.ts';
import FilterSelectionControls, {
  type FilterSelection,
} from '../filter/FilterSelectionControls.tsx';
import { summarizePoe2SavedBuilds } from '../filter/stored-filters.ts';
import { poe2FileSelectionId, poe2SelectionId } from '../filter/stored-filters.ts';
import { poe2VariantFileName } from '../filter/filter-variants.ts';
import FilterSummaryPanel from '../filter/FilterSummaryPanel.tsx';
import FilterSharePanel from '../filter/FilterSharePanel.tsx';
import EconomyTierNote from '../filter/EconomyTierNote.tsx';
import { DEFAULT_THEME } from '../../core/filter/themes.ts';
import { POE2_ECONOMY, type Poe2EconomySnapshot } from './economy.ts';
import AdvancedRules from '../rules/AdvancedRules.tsx';
import { getPoe2Registry } from './poe2-registry.ts';
import {
  parsePoe2PreviewItem,
  poe2CustomRulesToRules,
  poe2PresetRulesToRules,
  rulesToPoe2CustomRules,
} from './rules-adapter.ts';
import {
  validatePoe2CandidateState,
  encodePoe2CandidateShare,
  encodePoe2CandidateHash,
  type Poe2CandidateState,
} from './candidate-state.ts';
import { decodePoe2Share } from './share.ts';
import { loadPoe2Rules, savePoe2Rules } from './rules.ts';
import {
  deletePoe2Build,
  listPoe2SavedBuilds,
  savePoe2Build,
  updatePoe2Build,
  type Poe2SavedBuild,
} from './saved-builds.ts';
import { markGameBuildsCurrent } from '../presets/storage.ts';
import { usePoe2FiltersFolder } from '../save/usePoe2FiltersFolder.ts';
import type { FiltersFolder } from '../save/useFiltersFolder.ts';
import { filterNeedsContentCheck } from '../../sync/filter-content-check.ts';
import { regeneratePoe2FilterFromText } from '../save/regenerate-filter.ts';
import type { SavedBuild } from '../presets/storage.ts';
import type { Rule } from '../../core/filter/types.ts';
import type { WizardState } from '../wizard-state.ts';
import { ensurePermission, filterUpdateKind, parseFilterHeader, readFilterText, isOwnedFilterFile, sameFileName, staleFilterFiles as defaultStaleFilterFiles } from '../../sync/file-system.ts';
import { parsePoe2FilterMetadata } from './filter-metadata.ts';
import { POE2_PRESET_VERSION } from './local-candidate.ts';
import { poe2OwnedFiles, poe2PermissionHint } from '../../sync/poe2-file.ts';
import { POE2_FILTER_PREFIX } from '../../core/site.ts';
import type { FilterFileInfo } from '../../sync/file-system.ts';
import type { PreviewItem } from '../../core/preview/match.ts';
import SaveBuildPanel from '../save/SaveBuildPanel.tsx';
import { downloadValidatedPoe2Artifact } from './download.ts';
import FilterPageShell from '../filter/FilterPageShell.tsx';
import { FilterPageHeader } from '../FilterPageHeader.tsx';
import type { Poe2ExportAdapter } from './export.ts';
import {
  POE2_SIMULATOR_PREVIEW_ITEMS,
  poe2PreviewMatchResult,
} from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import FilterPreview from '../FilterPreview.tsx';
import { POE2_CURRENT_LEAGUE } from '../../compiled-data/poe2-league.ts';
import { APP_VERSION } from '../../version.ts';
import SyncToast, { type SyncNotice } from '../save/SyncToast.tsx';
import { detectPlatform } from '../../sync/platform.ts';
import { InstallInstructions } from '../InstallInstructions.tsx';

const BUILD_SORTS = [
  { id: 'tier', label: 'Tier', hint: 'Editorial medal, best first' },
  { id: 'newest', label: 'Newest', hint: 'Last verified first' },
] as const;

const PHASE_HINTS: Record<string, string> = {
  campaign: 'Acts, tightens by area level',
  maps: 'Early maps and Spirit push',
  endgame: 'Geared character, pinnacle targets',
};

export interface Poe2FilterAdapterProps {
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
  /** A share-code import must not overwrite the last committed filter. */
  preserveStoredGood?: boolean;
}

function initialLoadedFileName(): string | null {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const fromUrl = params.get('file');
  if (fromUrl && /^[^\\/]+\.filter$/i.test(fromUrl)) return fromUrl;
  if (params.has('mode')) return null;
  const stored = loadGameGoodState('poe2');
  const fromStorage = stored && 'fileName' in stored ? stored.fileName : undefined;
  return fromStorage && /^[^\\/]+\.filter$/i.test(fromStorage)
    ? fromStorage
    : null;
}

function initialSelection(
  catalogue: Poe2Catalogue,
  initialState: Poe2CandidateState | undefined,
  builds: readonly Poe2BuildFilterOption[],
): Poe2CandidateState | null {
  const ids = {
    ...poe2CatalogueIds(catalogue),
    builds: poe2BuildIds(builds),
  };
  if (initialState) {
    return validatePoe2CandidateState(initialState, ids) ? initialState : null;
  }
  // A bare URL opens the last committed filter, mirroring PoE 1.
  const stored = loadGameGoodState('poe2');
  return stored ? validatePoe2CandidateState(stored.state, ids) : null;
}

export function Poe2FilterAdapter({
  catalogue,
  economy = POE2_ECONOMY,
  initialState,
  presetVersion,
  compile,
  initialRules,
  onStateChange,
  buildProfiles = [],
  preserveStoredGood = false,
}: Poe2FilterAdapterProps) {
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
  const [initialSavedBuildId] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get('saved'),
  );
  const [hashSyncReady, setHashSyncReady] = useState(
    () => initialSavedBuildId === null,
  );
  const [loadedFileName, setLoadedFileName] = useState(initialLoadedFileName);
  const folder = usePoe2FiltersFolder();
  const storedFolderFiles = useMemo(
    () =>
      folder.files.flatMap((file) => {
        if (!file.selection || !isOwnedFilterFile(file, 'poe2')) return [];
        const identity = poe2FileSelectionId(file.selection);
        if (!identity) return [];
        return [{
          identity,
          fileName: file.name,
          current: filterUpdateKind(file, APP_VERSION, presetVersion ?? '') === null,
        }];
      }),
    [folder.files, presetVersion],
  );
  const savedFileNames = useMemo(() => {
    const names = new Map<string, string>();
    for (const build of builds) {
      if (!build.state) continue;
      const title = describePoe2Selection(catalogue, build.state, buildProfiles).title;
      names.set(build.id, poe2VariantFileName(
        title,
        build.state,
        build.rules.length,
        build.rules.length > 0 ? { id: build.id, name: build.name } : undefined,
      ));
    }
    return names;
  }, [builds, catalogue, buildProfiles]);
  const storedFilters = useMemo(
    () =>
      summarizePoe2SavedBuilds(
        builds,
        presetVersion,
        ids,
        new Set(),
        storedFolderFiles,
        savedFileNames,
      ),
    [builds, ids, presetVersion, savedFileNames, storedFolderFiles],
  );
  const markSavedBuildsCurrent = (savedState: Poe2CandidateState | null) => {
    if (!savedState) return;
    const identity = poe2SelectionId(savedState);
    const changed = markGameBuildsCurrent(
      'poe2',
      (stored) => {
        const valid = validatePoe2CandidateState(stored, ids);
        return valid !== null && poe2SelectionId(valid) === identity;
      },
      presetVersion,
    );
    if (changed > 0) setBuilds(listPoe2SavedBuilds(ids));
  };
  const [shareCode, setShareCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [advancedResetKey, setAdvancedResetKey] = useState(0);
  const [buildSort, setBuildSort] = useState<string>('tier');
  const [activeBuildId, setActiveBuildId] = useState<string | null>(() => {
    if (
      !state ||
      initialSavedBuildId ||
      (initialRules && initialRules.length > 0) ||
      preserveStoredGood
    ) {
      return null;
    }
    const stateHash = encodePoe2CandidateHash(state);
    const rulesJson = JSON.stringify(rules);
    return builds.find((build) =>
      build.state !== null &&
      !build.problem &&
      encodePoe2CandidateHash(build.state) === stateHash &&
      JSON.stringify(build.rules) === rulesJson,
    )?.id ?? null;
  });
  const [buildName, setBuildName] = useState(() =>
    activeBuildId
      ? builds.find((build) => build.id === activeBuildId)?.name ?? ''
      : '',
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<SyncNotice | null>(null);
  const autoSyncRef = useRef(new Set<string>());
  const syncingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  const skipInitialSave = useRef(preserveStoredGood);
  const dirty = state !== null &&
    JSON.stringify({ state, rules }) !== JSON.stringify(committed);
  const savedVariant = activeBuildId && rules.length > 0
    ? {
        id: activeBuildId,
        name: builds.find((build) => build.id === activeBuildId)?.name || buildName || 'saved',
      }
    : undefined;
  const exactLoadedFileName = loadedFileName && !dirty ? loadedFileName : undefined;
  const compiled = useMemo(
    () => state
      ? compile.compile({
          state,
          rules,
          ...(rules.length > 0 ? { customFile: true } : {}),
          ...(savedVariant ? { savedBuild: savedVariant } : {}),
          ...(exactLoadedFileName ? { exactFileName: exactLoadedFileName } : {}),
        })
      : null,
    [compile, rules, state, savedVariant?.id, savedVariant?.name, exactLoadedFileName],
  );
  const previewEvaluate = useMemo(() => {
    if (!compiled?.ok || !compiled.evaluate) return undefined;
    const evaluate = compiled.evaluate;
    return (item: PreviewItem) => poe2PreviewMatchResult(evaluate, item);
  }, [compiled]);
  const summary = state
    ? describePoe2Selection(catalogue, state, buildProfiles)
    : null;
  // The guides define the current league. A committed economy snapshot from
  // another league must never be presented as the current one; Standard is the
  // honest fallback for those tiers.
  const economyLeagueIsCurrent =
    POE2_CURRENT_LEAGUE !== null &&
    economy?.league.id === POE2_CURRENT_LEAGUE.id;
  const leagueName = POE2_CURRENT_LEAGUE?.name ?? 'Standard';
  const economyLeagueName = economyLeagueIsCurrent ? leagueName : 'Standard';
  const autoFileName =
    compiled?.ok && compiled.artifact ? compiled.artifact.fileName : '';
  const resolvedFileName = autoFileName;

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

  // The committed selection is the durable copy; drafts never overwrite it.
  useEffect(() => {
    if (!committed.state) return;
    if (skipInitialSave.current) {
      // A share-code link opens the import without replacing the stored filter.
      skipInitialSave.current = false;
      return;
    }
    if (
      !saveGameGoodState('poe2', {
        state: committed.state,
        customRules: [...committed.rules],
        ...(loadedFileName ? { fileName: loadedFileName } : {}),
      })
    ) {
      setStorageFailed(true);
    }
  }, [committed, loadedFileName]);

  useEffect(() => {
    if (!storageFailed) return;
    setNotice(
      'This browser blocked local storage, so the last PoE 2 filter is not remembered after you close the tab. Download the filter to keep it.',
    );
  }, [storageFailed]);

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
      }
  };

  const importShare = async () => {
    const code = shareCode.trim();
    if (!code) {
      setError('Paste a Path of Exile 2 v2 code first.');
      return;
    }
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
      const nextRules = result.payload.customRules ?? [];
      const saved = savePoe2Rules(next, nextRules);
      setShareCode('');
      applyState(
        next,
        'Imported the PoE 2 selection and My rules from the code.',
      );

      setRules(nextRules);
      setRuleNotices(saved.ok ? [] : [saved.message]);
      setCommitted({ state: next, rules: nextRules });
      setLoadedFileName(null);
      setActiveBuildId(null);
    } finally {
      }
  };

  const loadFolderFilter = (
    file: FilterFileInfo,
    nextState: Poe2CandidateState,
    nextRules: readonly Record<string, unknown>[],
    savedBuildId?: string,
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
    setLoadedFileName(file.name);
    setBuildName(savedBuildId
      ? builds.find((build) => build.id === savedBuildId)?.name ?? ''
      : '');
    setActiveBuildId(savedBuildId ?? null);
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

    setRules(build.rules);
    setRuleNotices(saved.ok ? [] : [saved.message]);
    setCommitted({ state: build.state, rules: build.rules });
    setLoadedFileName(null);
    setBuildName(build.name);
  };

  useEffect(() => {
    if (!initialSavedBuildId) return;
    const build = builds.find((entry) => entry.id === initialSavedBuildId);
    if (!build) {
      setError('That saved build no longer exists.');
      setHashSyncReady(true);
      return;
    }
    loadBuild(build);
    setActiveBuildId(build.id);
    setHashSyncReady(true);
    const params = new URLSearchParams(window.location.hash.slice(1));
    params.delete('saved');
    const hash = params.toString();
    window.history.replaceState(null, '', hash ? `#${hash}` : '#');
    // Load the linked saved build once, before the hash changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSavedBuildId]);

  // Mirror the live PoE 2 selection into the URL so a page reload restores the
  // filter that was last loaded or edited, including files restored from the
  // connected folder.
  useEffect(() => {
    if (!state || !hashSyncReady) return;
    const params = new URLSearchParams(encodePoe2CandidateHash(state).slice(1));
    if (loadedFileName) params.set('file', loadedFileName);
    const hash = `#${params.toString()}`;
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }, [state, hashSyncReady, loadedFileName]);

  const toSharedBuild = (build: Poe2SavedBuild): SavedBuild => ({
    id: build.id,
    name: build.name,
    createdAt: build.createdAt,
    ...(build.updatedAt ? { updatedAt: build.updatedAt } : {}),
    ...(build.presetVersion ? { presetVersion: build.presetVersion } : {}),
    state: build.state as unknown as WizardState,
    customRules: build.rules as unknown as Rule[],
  });

  const sharedFolder: FiltersFolder = {
    ...folder,
    files: poe2OwnedFiles(folder.files),
    write: async () => {
      if (!compiled?.ok || !compiled.artifact) {
        return { ok: false, message: 'No validated PoE 2 filter to write.' };
      }
      return folder.write(compiled.artifact, resolvedFileName);
    },
    autoWrite: async (input) => {
      if (!compiled?.ok || !compiled.artifact || !state) {
        return { ok: false, reason: 'write-failed' as const };
      }
      const result = await folder.autoWrite({
        artifact: compiled.artifact,
        selection: encodePoe2CandidateHash(state).slice(1),
        dirty: input.dirty,
      });
      return result.ok
        ? { ok: true as const }
        : { ok: false, reason: 'write-failed' as const };
    },
  };

  const sharedSaveBuild = (name: string, _state: WizardState, nextRules?: Rule[]) => {
    if (!state) throw new Error('No PoE 2 selection');
    const saved = savePoe2Build(
      {
        name,
        state,
        rules: (nextRules ?? []) as unknown as readonly Record<string, unknown>[],
        presetVersion,
      },
      ids,
    );
    if (!saved) throw new Error('Could not save the PoE 2 build');
    return toSharedBuild(saved);
  };

  const sharedUpdateBuild = (
    id: string,
    name: string,
    _state: WizardState,
    nextRules?: Rule[],
  ) => {
    if (!state) return null;
    const saved = updatePoe2Build(
      id,
      {
        name,
        state,
        rules: (nextRules ?? []) as unknown as readonly Record<string, unknown>[],
        presetVersion,
      },
      ids,
    );
    return saved ? toSharedBuild(saved) : null;
  };

  const sharedDeleteBuild = (id: string) => {
    deletePoe2Build(id);
    setBuilds(listPoe2SavedBuilds(ids));
    setActiveBuildId((current) => (current === id ? null : current));
  };

  const loadSharedBuild = (shared: SavedBuild) => {
    const build = builds.find((entry) => entry.id === shared.id);
    if (!build) {
      setError('This saved build cannot be loaded.');
      return;
    }
    loadBuild(build);
    setActiveBuildId(build.id);
  };

  const restoreFolderFile = async (file: FilterFileInfo) => {
    if (!folder.handle) return;
    const permission = await ensurePermission(folder.handle, false);
    if (permission !== 'granted') {
      setNotice('Grant read access to restore the filter.');
      return;
    }
    const text = await readFilterText(folder.handle, file.name);
    if (!text) {
      setNotice(`${file.name} is no longer in this folder.`);
      return;
    }
    const header = parseFilterHeader(text);
    if (header.game !== 'poe2' || header.ambiguous || header.selection !== file.selection) {
      setNotice(`Refused to restore ${file.name}: its PoE 2 ownership header is invalid.`);
      return;
    }
    const metadata = parsePoe2FilterMetadata(text, ids);
    if (!metadata || encodePoe2CandidateHash(metadata.state).slice(1) !== header.selection) {
      setNotice(`${file.name} has no validated restore metadata. Import its share code instead.`);
      return;
    }
    const savedBuildId = [...savedFileNames.entries()]
      .find(([, name]) => sameFileName(name, file.name))?.[0];
    loadFolderFilter(file, metadata.state, metadata.rules, savedBuildId);

  };

  const updateFolderFile = async (file: FilterFileInfo) => {
    if (!folder.handle || !file.selection || !isOwnedFilterFile(file, 'poe2')) return;
    try {
      if (await ensurePermission(folder.handle, false) !== 'granted') {
        setNotice('Grant folder access before updating the saved filter.');
        return;
      }
      const text = await readFilterText(folder.handle, file.name);
      const header = text ? parseFilterHeader(text) : null;
      if (!text || !header || !isOwnedFilterFile({ ...header, name: file.name }, 'poe2') ||
          header.selection !== file.selection) {
        setNotice(`${file.name} was moved or changed and was not updated.`);
        return;
      }
      const metadata = parsePoe2FilterMetadata(text, ids);
      if (!metadata || encodePoe2CandidateHash(metadata.state).slice(1) !== file.selection) {
        setNotice(`${file.name} has no validated restore metadata and was not updated.`);
        return;
      }
      const next = compile.compile({
        state: metadata.state,
        rules: metadata.rules,
        ...(metadata.rules.length > 0 ? { customFile: true } : {}),
      });
      if (!next.ok || !next.artifact) {
        setNotice(`Could not generate an update for ${file.name}.`);
        return;
      }
      if (!window.confirm(`Update ${file.name} with the current presets? The old file is kept as a backup.`)) return;
      if (await readFilterText(folder.handle, file.name) !== text) {
        setNotice(`${file.name} changed and was not updated.`);
        return;
      }
      const result = await folder.write(next.artifact, file.name);
      if (result.ok) markSavedBuildsCurrent(metadata.state);
      setNotice(result.ok ? `Updated ${file.name} with the current presets.` : result.message);
    } catch { setNotice(`Could not update ${file.name}. The previous filter was kept.`); }
  };

  // Refresh every existing PoE 2 filter from the restore metadata it carries.
  // This covers custom variants and code-only style changes with the same
  // version headers, and never recreates a file deleted from the folder.
  useEffect(() => {
    const handle = folder.handle;
    if (!handle || folder.permission !== 'granted' || syncingRef.current || folder.busy) return;
    const version = presetVersion ?? POE2_PRESET_VERSION;
    const targets = poe2OwnedFiles(folder.files).filter((file) => {
      if (!file.selection || !filterNeedsContentCheck(file, 'poe2', version)) return false;
      const key = `${handle.name}:${file.name}:${file.modified}:${file.appVersion}:${file.presetVersion}:${file.formatVersion}`;
      if (autoSyncRef.current.has(key)) return false;
      autoSyncRef.current.add(key);
      return true;
    });
    if (!targets.length) return;
    syncingRef.current = true;
    void (async () => {
      const updated: string[] = [];
      const failed: string[] = [];
      for (const file of targets) {
        try {
          const current = await readFilterText(handle, file.name);
          if (current === null) continue;
          const regenerated = regeneratePoe2FilterFromText(current, file.selection!);
          if (!regenerated || current === regenerated.artifact.text) continue;
          const verifyFile = (text: string): boolean => {
            const metadata = parsePoe2FilterMetadata(text, ids);
            return Boolean(metadata &&
              encodePoe2CandidateHash(metadata.state).slice(1) === file.selection &&
              JSON.stringify(metadata.rules) === JSON.stringify(regenerated.rules));
          };
          const result = await folder.autoWrite({
            artifact: { ...regenerated.artifact, fileName: file.name },
            selection: file.selection!,
            dirty: false,
            checkContent: true,
            verifyFile,
          });
          if (result.ok) updated.push(file.name);
          else if (result.reason !== 'up-to-date') failed.push(file.name);
        } catch { failed.push(file.name); }
      }
      syncingRef.current = false;
      if (
        state &&
        updated.some((name) => sameFileName(name, resolvedFileName))
      ) {
        markSavedBuildsCurrent(state);
      }
      if (failed.length) setSyncNotice({
        kind: 'error', title: 'Some filters could not be synced',
        detail: `${failed.join(', ')} left untouched. Grant access if needed. Use Update to rewrite it from the saved filter.`,
      });
      else if (updated.length) setSyncNotice({
        kind: 'success', title: 'Filters synced',
        detail: `${updated.join(', ')} updated with the latest presets/version.`,
      });
    })();
  }, [folder, state, ids, resolvedFileName, presetVersion]);

  const registry = getPoe2Registry();
  const ruleVocabulary = useMemo(
    () => ({
      baseTypes: new Set(registry.bases),
      classNames: new Set(registry.classes),
    }),
    [registry.bases, registry.classes],
  );
  const editorBaseRules = compiled?.ok
    ? poe2PresetRulesToRules(
        compiled.presetRules ?? [],
        compiled.presetRuleMeta ?? [],
      )
    : [];
  const editorCustomRules = poe2CustomRulesToRules(rules);

  const handleSharedRulesChange = (nextRules: Rule[]): string | null => {
    const converted = rulesToPoe2CustomRules(nextRules);
    if (converted.error) return converted.error;
    handleRulesChange(converted.rules);
    return null;
  };

  const downloadCompiled = () => {
    if (!compiled?.ok || !compiled.artifact) return;
    const result = downloadValidatedPoe2Artifact(compiled.artifact);
    setNotice(result.message);
    if (result.ok) {
      markSavedBuildsCurrent(state);
      commitCurrent();
    }
  };

  const summaryChips = state && summary && compiled
    ? [
        {
          label: POE2_MODES.find(({ id }) => id === state.mode)?.label ?? state.mode,
        },
        {
          label:
            catalogue.phases.find((phase) => phase.id === state.phase)?.name ??
            state.phase,
        },
        {
          label:
            catalogue.strictness.find((strictness) => strictness.id === state.strictness)
              ?.name ?? state.strictness,
        },
        {
          label: `${compiled.metrics?.ruleCount ?? compiled.rules?.length ?? 0} rules`,
        },
        { label: `${compiled.metrics?.baseTypeCount ?? 0} base types` },
        ...(rules.length > 0
          ? [{ label: `${rules.length} My rules`, tone: 'gold' as const }]
          : []),
      ]
    : [];


  const selection: FilterSelection = state
    ? {
        mode: state.mode === 'from-scratch' ? 'scratch' : state.mode,
        familyId:
          state.mode === 'family' || state.mode === 'ascendancy'
            ? state.familyId ?? catalogue.families[0]?.id ?? ''
            : catalogue.families[0]?.id ?? '',
        ascendancyId:
          state.mode === 'ascendancy'
            ? state.ascendancyId
            : catalogue.ascendancies[0]?.id ?? '',
        buildId: state.mode === 'build' ? state.buildId : buildProfiles[0]?.id ?? '',
        scratchStart: 'show',
        phase: state.phase,
        strictness: state.strictness,
        theme: state.theme ?? DEFAULT_THEME,
        league: state.league ?? 'current',
      }
    : {
        mode: 'start',
        familyId: catalogue.families[0]?.id ?? '',
        ascendancyId: catalogue.ascendancies[0]?.id ?? '',
        buildId: buildProfiles[0]?.id ?? '',
        scratchStart: 'show',
        phase: 'campaign',
        strictness: 'soft',
        theme: pendingTheme ?? DEFAULT_THEME,
        league: pendingLeague ?? 'current',
      };

  const updateSelection = (patch: Partial<FilterSelection>) => {
    const next: Poe2StatePatch = {};
    if (patch.mode && patch.mode !== 'start') {
      next.mode = patch.mode === 'scratch' ? 'from-scratch' : patch.mode;
    }
    if (patch.familyId) next.familyId = patch.familyId;
    if (patch.ascendancyId) next.ascendancyId = patch.ascendancyId;
    if (patch.buildId) next.buildId = patch.buildId;
    if (patch.phase) next.phase = patch.phase as Poe2CandidateState['phase'];
    if (patch.strictness) next.strictness = patch.strictness as Poe2CandidateState['strictness'];
    if (patch.league) next.league = patch.league;
    if (patch.theme) next.theme = patch.theme;
    if (Object.keys(next).length > 0) change(next);
  };

  const selectionModes = POE2_MODES.map((mode) => ({
    ...mode,
    id: mode.id === 'from-scratch' ? 'scratch' as const : mode.id,
  }));

  const selectionPhases = catalogue.phases.map((phase) => ({
    id: phase.id,
    label: phase.name,
    hint: PHASE_HINTS[phase.id] ?? '',
  }));

  const selectionStrictness = catalogue.strictness.map((entry) => ({
    id: entry.id,
    label: entry.name,
  }));

  const savedBuildMeta = (build: SavedBuild) => {
    const savedState = validatePoe2CandidateState(build.state, ids);
    const phase = savedState?.phase ?? 'campaign';
    const strictness = savedState?.strictness ?? 'soft';
    return {
      phaseLabel:
        catalogue.phases.find((entry) => entry.id === phase)?.name ?? phase,
      strictnessLabel:
        catalogue.strictness.find((entry) => entry.id === strictness)?.name ??
        strictness,
      current: build.id === activeBuildId,
    };
  };

  const selectionBuilds = buildProfiles.map((build) => ({
    id: build.id,
    name: build.name,
    class: build.className ?? '',
    mainSkill: build.mainSkill ?? '',
  }));

  const buildBackgroundImage =
    state?.mode === 'build' &&
    buildProfiles.some((build) => build.id === state.buildId)
      ? `${import.meta.env.BASE_URL}builds/${state.buildId}.webp`
      : undefined;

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
            <p className="mt-2 max-w-xl text-[11px] text-zinc-400">
              Editing{' '}
              <code className="break-words rounded bg-ink-900/70 px-1.5 py-0.5 text-zinc-400">
                {resolvedFileName}
              </code>
            </p>
          )}
        </div>

        <main id="main-content" tabIndex={-1} className="mt-8 flex-1 space-y-6">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
            <FilterSelectionControls
              game="poe2"
              state={selection}
              modes={selectionModes}
              families={catalogue.families}
              ascendancies={catalogue.ascendancies}
              builds={selectionBuilds}
              phases={selectionPhases}
              strictness={selectionStrictness}
              buildSorts={BUILD_SORTS}
              buildSort={buildSort}
              onBuildSort={setBuildSort}
              onUpdate={updateSelection}
              getFamily={(id) => getFamily(catalogue, id)}
              notice={notice}
              folder={sharedFolder}
              storedFilters={storedFilters}
              onLoadBuild={loadSharedBuild}
              onLoadFile={(file) => void restoreFolderFile(file)}
              listBuilds={() => listPoe2SavedBuilds(ids).map(toSharedBuild)}
              showResume
              showScratchStart={false}
              phaseAppliesToScratch
              strictnessAppliesToScratch
              showLeague
              leagueName={leagueName}
              themeId="poe2-filter-theme"
            />

            {state && summary && compiled && (
              <FilterSummaryPanel
                eyebrow={summary.eyebrow}
                title={summary.title}
                description={summary.summary}
                {...(buildBackgroundImage ? { backgroundImage: buildBackgroundImage } : {})}
                chips={summaryChips}
                economyNote={state.mode !== 'from-scratch'
                  ? <EconomyTierNote leagueName={economyLeagueName} />
                  : undefined}
                share={
                  <FilterSharePanel
                    copied={copied}
                    codeInput={shareCode}
                    onCodeInput={setShareCode}
                    onCopy={() => void copyShare()}
                    onImport={() => void importShare()}
                    gameName="Path of Exile 2"
                  />
                }
                preview={previewEvaluate
                  ? {
                      items: POE2_SIMULATOR_PREVIEW_ITEMS,
                      evaluate: previewEvaluate,
                      href: `/filter-simulator.html${encodePoe2CandidateHash(state)}`,
                      gameName: 'PoE 2',
                      countCaption: 'offline candidate preview',
                    }
                  : null}
              />
            )}
          </div>

          {state && compiled && !compiled.ok && (
            <p role="alert" className="rounded-lg border border-red-800/60 bg-red-950/30 px-3 py-2 text-xs leading-relaxed text-red-200">
              {compiled.diagnostics?.[0]?.message ?? 'The PoE 2 filter could not be compiled.'}
            </p>
          )}

          {state && compiled?.ok && compiled.artifact && (
            <SaveBuildPanel
              state={state as unknown as WizardState}
              customRules={rules as unknown as Rule[]}
              fileName={resolvedFileName}
              autoFileName={autoFileName}
              fileNamePrefix={POE2_FILTER_PREFIX}
              text={compiled.artifact.text}
              appVersion={APP_VERSION}
              dirty={dirty}
              name={buildName}
              autoName={summary?.title ?? 'PoE 2 filter'}
              fileNameForBuild={(build) => {
                const savedState = validatePoe2CandidateState(build.state, ids);
                if (!savedState) return resolvedFileName;
                const rulesCount = build.customRules?.length ?? 0;
                return poe2VariantFileName(
                  describePoe2Selection(catalogue, savedState, buildProfiles).title,
                  savedState,
                  rulesCount,
                  rulesCount > 0
                    ? { id: build.id, name: build.name }
                    : undefined,
                );
              }}
              activeBuildId={activeBuildId}
              folder={sharedFolder}
              presetVersion={presetVersion}
              listBuilds={() => listPoe2SavedBuilds(ids).map(toSharedBuild)}
              saveBuild={sharedSaveBuild}
              updateBuild={sharedUpdateBuild}
              deleteBuild={sharedDeleteBuild}
              onNameChange={setBuildName}
              onLoad={loadSharedBuild}
              onLoadFile={(file) => void restoreFolderFile(file)}
              onUpdateFile={(file) => void updateFolderFile(file)}
              onSaved={(build) => {
                setActiveBuildId(build.id);
                setLoadedFileName(null);
                setBuilds(listPoe2SavedBuilds(ids));
                commitCurrent();
              }}
              onUpdated={(build) => {
                setActiveBuildId(build.id);
                setLoadedFileName(null);
                setBuilds(listPoe2SavedBuilds(ids));
                commitCurrent();
              }}
              onWritten={() => {
                markSavedBuildsCurrent(state);
                commitCurrent();
              }}
              onDownload={downloadCompiled}
              onDownloaded={() => {
                markSavedBuildsCurrent(state);
                commitCurrent();
              }}
              permissionHint={poe2PermissionHint(folder.platform)}
              onDeleted={(id) => {
                if (activeBuildId === id) setActiveBuildId(null);
                setBuilds(listPoe2SavedBuilds(ids));
              }}
              staleFilterFiles={(files, currentName, appVersion, version) =>
                defaultStaleFilterFiles(files, currentName, appVersion, version, 'poe2')}
              isOwnedFilterFile={(file) => poe2OwnedFiles([{
                name: file.name ?? '',
                appVersion: file.appVersion ?? null,
                game: file.game ?? null,
                ambiguous: file.ambiguous ?? false,
              }]).length > 0}
              footer={{
                title: summary?.title ?? 'PoE 2 filter',
                phaseLabel:
                  catalogue.phases.find((phase) => phase.id === state.phase)
                    ?.name ?? state.phase,
                strictnessLabel:
                  catalogue.strictness.find(
                    (entry) => entry.id === state.strictness,
                  )?.name ?? state.strictness,
                customRuleCount: rules.length,
                onReset: resetChanges,
                onDownload: downloadCompiled,
              }}
              buildMeta={savedBuildMeta}
            />
          )}

          {state && compiled?.ok && compiled.artifact && (
            <>
              {ruleNotices.length > 0 && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-200">
                  {ruleNotices.join(' ')}
                </p>
              )}
              <AdvancedRules
                baseRules={editorBaseRules}
                customRules={editorCustomRules}
                resetKey={advancedResetKey}
                onChange={handleSharedRulesChange}
                classOptions={registry.classes}
                knownBases={ruleVocabulary.baseTypes}
                basesByClass={registry.basesByClass}
                ruleVocabulary={ruleVocabulary}
                preserveStyleOnCopy={false}
                chips={[]}
                templates={[]}
                parseItem={parsePoe2PreviewItem}
                game="poe2"
                themeId={state?.theme ?? DEFAULT_THEME}
              />
              <FilterPreview
                text={compiled.artifact.text}
                fileName={resolvedFileName}
                ruleCount={compiled.metrics?.ruleCount ?? 0}
                baseTypeCount={compiled.metrics?.baseTypeCount ?? 0}
                warnings={[]}
                storageKey="poe2-preview-open"
              />
            </>
          )}

          {state && compiled?.ok && compiled.artifact && null}

          <InstallInstructions
            game="poe2"
            platform={detectPlatform()}
            fileName={resolvedFileName || undefined}
          />

          <SyncToast notice={syncNotice} onDismiss={() => setSyncNotice(null)} />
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
            <p className="text-[11px] text-zinc-400">
              The code is on your clipboard. Paste it into another PoE 2
              session to restore the selection and My rules.
            </p>
          )}
        </main>

        <p className="mt-8 border-t border-ink-700 pt-4 text-xs leading-relaxed text-zinc-400">
          PoE 2 filter output is generated locally in your browser; item matching is not verified against the live client.
        </p>
          </FilterPageShell>
  );
}

export default Poe2FilterAdapter;
