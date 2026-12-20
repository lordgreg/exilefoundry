import { buildGuidePath } from '../core/build-urls.ts';
import { buildHash } from './build-snapshot.ts';
import type { Rule } from '../core/filter/types.ts';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { poe1 } from '../core/games/poe1.ts';
import {
  STRICTNESS_LABELS_PUBLIC,
  STRICTNESS_ORDER,
  type Phase,
} from '../core/filter/presets.ts';
import {
  filterUpdateKind,
  isOwnedFilterFile,
  parseFilterHeader,
  readFilterText,
  sameFileName,
  ensurePermission,
  type FilterFileInfo,
} from '../sync/file-system.ts';
import { autoBuildName, buildFileName } from '../core/filter/name.ts';
import { loadWriteSnapshot } from '../sync/handles.ts';
import { hashText } from '../sync/snapshot.ts';
import { ECONOMY } from '../core/data/economy.ts';
import {
  FILTER_PREFIX,
} from '../core/site.ts';
import { ASCENDANCIES, getAscendancy } from '../compiled-data/ascendancies.ts';
import { BUILDS, getBuildEntry } from '../compiled-data/builds.ts';
import { sortBuilds, type CatalogueSort } from './builds-catalogue.ts';
import { FAMILIES, getFamily } from '../compiled-data/families.ts';
import { PRESET_VERSION } from '../compiled-data/index.ts';
import type { BuildMode, FamilyId } from '../compiled-data/types.ts';
import { APP_VERSION } from '../version.ts';
import { decodeShare, encodeShare, type SharePayload } from '../core/share/codec.ts';
import { shapeRules } from '../core/rules/sanitize.ts';
import FilterPreview from './FilterPreview.tsx';
import FilterPageShell from './filter/FilterPageShell.tsx';
import FilterSelectionControls from './filter/FilterSelectionControls.tsx';
import EconomyTierNote from './filter/EconomyTierNote.tsx';
import FilterSummaryPanel from './filter/FilterSummaryPanel.tsx';
import FilterSharePanel from './filter/FilterSharePanel.tsx';
export { default as EconomyTierNote } from './filter/EconomyTierNote.tsx';
import { FilterPageHeader } from './FilterPageHeader.tsx';
import { InstallInstructions } from './InstallInstructions.tsx';
import AdvancedRules, { type RulePrefill } from './rules/AdvancedRules.tsx';
import SaveBuildPanel from './save/SaveBuildPanel.tsx';
import SyncToast, { type SyncNotice } from './save/SyncToast.tsx';
import { useFiltersFolder } from './save/useFiltersFolder.ts';
import {
  discardLegacyBuilds,
  listBuilds,
  markGameBuildsCurrent,
  type SavedBuild,
} from './presets/storage.ts';
import { poe1SelectionId, summarizePoe1SavedBuilds } from './filter/stored-filters.ts';
import {
  discardLegacyClones,
  loadCustomRules,
  loadCustomRulesWithNotices,
} from './rules/storage.ts';
import { copyText, downloadFilter } from './download.ts';
import { useBuildSession } from './useBuildSession.ts';
import { chooseImportedRules } from './wizard-share-import.ts';
import {
  asSelected,
  coerceWizardState,
  isRetiredPresetHash,
  isRetiredPresetState,
  parseWizardHash,
  RETIRED_PRESET_NOTICE,
  ruleKey,
  wizardHash,
  type WizardState,
} from './wizard-state.ts';
import {
  GameUnavailable,
  gameFromHash,
  isPoe1SelectionHash,
  useHashRoute,
  type HashRoute,
} from './GameRoute.tsx';
import {
  POE2_LOCAL_BUILDS,
  POE2_LOCAL_CATALOGUE,
  POE2_LOCAL_CATALOGUE_IDS,
  POE2_PRESET_VERSION,
  compileLocalPoe2Filter,
} from './poe2/local-candidate.ts';
import type { Poe2CandidateState } from './poe2/candidate-state.ts';
import { poe2BuildIds } from './poe2/catalogue.ts';
import { reloadOnStaleChunk } from './reload-on-stale-chunk.ts';

const Poe2FilterAdapter = lazy(() =>
  import('./poe2/Poe2FilterAdapter.tsx').catch(reloadOnStaleChunk),
);

const PHASES: { id: Phase; label: string; hint: string }[] = [
  { id: 'leveling', label: 'Leveling', hint: 'Acts, tightens by area level' },
  { id: 'endgame', label: 'Endgame', hint: 'Geared character, maps T1+' },
];

const MODES: { id: BuildMode; label: string; hint: string }[] = [
  { id: 'family', label: 'By family', hint: 'Basic gear profile' },
  { id: 'ascendancy', label: 'By ascendancy', hint: 'Class default loadout' },
  { id: 'build', label: 'Our builds', hint: 'One of our measured builds' },
  { id: 'scratch', label: 'From scratch', hint: 'Blank filter, your rules' },
];

const BUILD_SORTS: { id: CatalogueSort; label: string; hint: string }[] = [
  { id: 'tier', label: 'Tier', hint: 'Editorial medal, best first' },
  { id: 'newest', label: 'Newest', hint: 'Last verified first' },
];

const CLASS_ORDER = [
  'Witch',
  'Templar',
  'Marauder',
  'Duelist',
  'Ranger',
  'Shadow',
  'Scion',
] as const;

const FILTER_ASCENDANCIES = ASCENDANCIES.map((entry) => ({
  id: entry.id,
  name: entry.name,
  className: entry.class,
  defaultFamilyId: entry.defaultFamily,
}));

const STRICTNESS_OPTIONS = STRICTNESS_ORDER.map((id) => ({
  id,
  label: STRICTNESS_LABELS_PUBLIC[id],
}));

type Copied = 'code' | null;

function matchesSavedBuild(
  build: SavedBuild,
  state: WizardState,
  customRules: Rule[],
): boolean {
  if (isRetiredPresetState(build.state)) return false;
  const savedState = coerceWizardState(build.state);
  return buildHash(
    { ...savedState, name: '' },
    shapeRules(build.customRules ?? []).rules,
  ) === buildHash({ ...state, name: '' }, shapeRules(customRules).rules);
}

function FilterPageBody({
  route,
}: {
  route: Extract<HashRoute, { status: 'ready' }>;
}) {
  const {
    state,
    customRules,
    dirty,
    notices,
    storageFailed,
    update,
    setRules,
    load,
    cancelImport,
    commit,
    reset,
    startNew,
    clearNotices,
  } = useBuildSession(
    route.payload !== undefined &&
      new URLSearchParams(route.hash.slice(1)).has('code'),
  );
  const [copied, setCopied] = useState<Copied>(null);
  const [codeInput, setCodeInput] = useState('');
  const [activeBuildId, setActiveBuildId] = useState<string | null>(() => {
    if (route.payload !== undefined || state.mode === 'start') return null;
    return listBuilds().find((build) =>
      matchesSavedBuild(build, state, customRules),
    )?.id ?? null;
  });
  const [advancedResetKey, setAdvancedResetKey] = useState(0);
  const [buildSort, setBuildSort] = useState<CatalogueSort>('tier');
  const [storedRevision, setStoredRevision] = useState(0);
  const isStart = state.mode === 'start';
  const autoName = isStart ? '' : autoBuildName(asSelected(state));
  const folder = useFiltersFolder();
  const outdatedNoticeRef = useRef(new Set<string>());
  const syncingRef = useRef(false);
  /** The build arrived from a share code in this session. */
  const importedRef = useRef<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<SyncNotice | null>(null);
  const [notice, setNotice] = useState<string | null>(() => {
    const clones = discardLegacyClones();
    const builds = discardLegacyBuilds();
    return clones || builds
      ? 'Old whole-set clones and saved builds were discarded. Presets now regenerate; re-save your build to keep its My rules.'
      : null;
  });

  useEffect(() => {
    if (notices.length === 0) return;
    setNotice(notices.join(' '));
    clearNotices();
  }, [notices, clearNotices]);

  useEffect(() => {
    if (!storageFailed) return;
    setNotice(
      'This browser blocked local storage, so the build is not remembered after you close the tab. Download the filter to keep it.',
    );
  }, [storageFailed]);

  const activeSavedBuild = activeBuildId
    ? listBuilds().find((build) => build.id === activeBuildId)
    : undefined;
  const savedVariant = activeBuildId && customRules.length > 0
    ? {
        id: activeBuildId,
        name: activeSavedBuild?.name || state.name || autoName || 'saved',
      }
    : undefined;

  const baseFilter = useMemo(
    () =>
      isStart
        ? null
        : poe1.generate({
            selection: asSelected(state),
            phase: state.phase,
            strictness: state.strictness,
            theme: state.theme,
            sections: state.sections,
            version: APP_VERSION,
            buildName: state.name,
          }),
    [state, isStart],
  );

  const filter = useMemo(
    () =>
      isStart
        ? null
        : poe1.generate({
            selection: asSelected(state),
            phase: state.phase,
            strictness: state.strictness,
            theme: state.theme,
            sections: state.sections,
            version: APP_VERSION,
            customRules,
            buildName: state.name,
            customFile: customRules.length > 0,
            savedBuild: savedVariant,
          }),
    [state, customRules, isStart, savedVariant?.id, savedVariant?.name],
  );

  const resolvedFileName = isStart ? '' : buildFileName({
    selection: asSelected(state),
    phase: state.phase,
    strictness: state.strictness,
    custom: customRules.length > 0,
    savedBuild: savedVariant,
  });

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const family = getFamily(state.familyId);
  const ascendancy = getAscendancy(state.ascendancyId);
  const buildEntry = getBuildEntry(state.buildId);
  const buildAscendancy = buildEntry
    ? ASCENDANCIES.find((entry) => entry.id === buildEntry.ascendancyId)
    : undefined;
  const buildOptions = useMemo(
    () => sortBuilds(BUILDS, buildSort, 'desc'),
    [buildSort],
  );
  // Saved builds and connected-folder files are reconciled by variant, so an
  // official file and its custom copies all count without double-counting.
  const storedFolderFiles = useMemo(
    () =>
      folder.files.flatMap((file) => {
        if (!file.selection || !isOwnedFilterFile(file)) return [];
        if (isRetiredPresetHash(file.selection)) return [];
        const identity = poe1SelectionId(parseWizardHash(`#${file.selection}`));
        if (!identity) return [];
        return [{
          identity,
          fileName: file.name,
          current: filterUpdateKind(file, APP_VERSION, PRESET_VERSION) === null,
        }];
      }),
    [folder.files],
  );
  const storedFilters = useMemo(
    () =>
      summarizePoe1SavedBuilds(
        listBuilds(),
        PRESET_VERSION,
        new Set(),
        storedFolderFiles,
      ),
    [storedRevision, storedFolderFiles],
  );

  const markSavedBuildsCurrent = (savedState: WizardState) => {
    const identity = poe1SelectionId(savedState);
    if (!identity) return;
    const changed = markGameBuildsCurrent(
      'poe1',
      (stored) => poe1SelectionId(stored) === identity,
      PRESET_VERSION,
    );
    if (changed > 0) setStoredRevision((revision) => revision + 1);
  };

  const makePayload = () => ({
    v: 2 as const,
    game: 'poe1' as const,
    label: filter?.archetype.name ?? '',
    presetVersion: PRESET_VERSION,
    state,
    customRules,
  });

  const copyCode = async () => {
    const { code } = await encodeShare(makePayload());
    if (code.length > 64_000) {
      setNotice('Code is too large to copy; use Download instead.');
      return;
    }
    if (await copyText(code)) {
      setCopied('code');
      setNotice('Build code copied. Paste it below to restore the build.');
      window.setTimeout(() => setCopied(null), 2000);
    }
  };

  const runImportCode = async () => {
    if (
      dirty &&
      !window.confirm('Import this code and discard the current unsaved changes?')
    ) {
      return;
    }
    const error = await importCode(codeInput);
    setCodeInput('');
    setNotice(error ?? 'Imported build code.');
  };

  const newFilter = () => {
    if (
      dirty &&
      !window.confirm('Start a new filter? Unsaved changes will be discarded.')
    ) {
      return;
    }
    startNew();
    setAdvancedResetKey((key) => key + 1);
    importedRef.current = null;
    setActiveBuildId(null);

    setNotice('Started a new filter.');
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
    reset();
    setAdvancedResetKey((key) => key + 1);
    importedRef.current = null;

    setNotice('Reverted to the last saved state.');
  };

  const download = async () => {
    const fileName = resolvedFileName;
    if (!filter) return;
    if (folder.handle) {
      const result = await folder.write(fileName, filter.text, {
        confirmOverwrite: true,
        source: { selection: asSelected(state), rules: customRules },
      });
      if (result.ok) {
        markSavedBuildsCurrent(state);
        importedRef.current = null;
        commit(state, customRules);
        setNotice(result.message);
        return;
      }
      if (result.cancelled) {
        setNotice(result.message);
        return;
      }
      setNotice(`${result.message} Downloading instead.`);
    }
    downloadFilter(fileName, filter.text);
    // Writing the .filter counts as saving, so the "unsaved changes" badge clears.
    markSavedBuildsCurrent(state);
    importedRef.current = null;
    commit(state, customRules);
  };

  // Legacy custom names remain registered only as update targets; a new
  // download or save always uses the canonical generated filename.
  useEffect(() => {
    if (!filter || !folder.handle || syncingRef.current || folder.busy) return;
    const selection = asSelected(state);
    const selectionHash = parseFilterHeader(filter.text).selection;
    const officialName = buildFileName({
      selection: asSelected(state), phase: state.phase, strictness: state.strictness,
    });
    const liveCustomName = buildFileName({
      selection: asSelected(state), phase: state.phase, strictness: state.strictness,
      custom: true,
    });
    const targets = folder.files.filter((file) => {
      if (!isOwnedFilterFile(file) || file.selection !== selectionHash ||
          !filterUpdateKind(file, APP_VERSION, PRESET_VERSION)) return false;
      if (sameFileName(file.name, resolvedFileName)) return true;
      const lower = file.name.toLowerCase();
      if (lower.includes('-custom-') || sameFileName(file.name, officialName) ||
          sameFileName(file.name, liveCustomName)) return false;
      return true;
    })
      .filter((file) => {
        const key = `${folder.handle?.name}:${file.name}:${file.modified}:${file.presetVersion}:${file.appVersion}:${folder.permission}:${folder.probe}:${dirty}:${hashText(filter.text)}`;
        if (outdatedNoticeRef.current.has(key)) return false;
        outdatedNoticeRef.current.add(key);
        return true;
      });
    if (!targets.length) return;
    syncingRef.current = true;
    void (async () => {
      const updated: string[] = [];
      const failed: string[] = [];
      for (const file of targets) {
        try {
          const result = await folder.autoWrite({
            fileName: file.name, text: filter.text, selection, rules: customRules,
            dirty, imported: importedRef.current === ruleKey(selection),
          });
          (result.ok ? updated : failed).push(file.name);
        } catch { failed.push(file.name); }
      }
      syncingRef.current = false;
      if (updated.length) markSavedBuildsCurrent(state);
      if (failed.length) setSyncNotice({
        kind: 'error', title: 'Filter sync failed',
        detail: `${failed.join(', ')} left untouched. Check the build, then use Update on the saved file.`,
      });
      else setSyncNotice({
        kind: 'success', title: 'Filter synced',
        detail: `${updated.join(', ')} updated with the latest presets/version.`,
      });
    })();
  }, [filter, folder, state, customRules, dirty, resolvedFileName]);

  const loadBuild = (build: SavedBuild) => {
    if (isRetiredPresetState(build.state)) {
      setNotice(RETIRED_PRESET_NOTICE);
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
    const loaded = { ...coerceWizardState(build.state), name: build.name };
    const { rules, notices } = shapeRules(build.customRules ?? []);
    load(loaded, rules, [
      build.presetVersion === PRESET_VERSION
        ? `Loaded ${build.name}.`
        : `Loaded ${build.name}. Presets were refreshed to the latest version.`,
      ...notices,
    ]);
    importedRef.current = null;
    setActiveBuildId(build.id);

  };

  /** Loads an ExileFoundry file from the connected folder back into the builder. */
  const loadFile = (file: FilterFileInfo) => {
    if (
      new URLSearchParams(window.location.hash.slice(1)).has('code') ||
      gameFromHash(window.location.hash) !== 'poe1'
    ) {
      setNotice('This link is for a different or unavailable game.');
      return;
    }
    if (!file.selection) {
      setNotice(`${file.name} has no saved selection, so it cannot be loaded.`);
      return;
    }
    if (!isPoe1SelectionHash(file.selection)) {
      setNotice(`${file.name} contains a selection for another or unknown game.`);
      return;
    }
    if (isRetiredPresetHash(file.selection)) {
      setNotice(RETIRED_PRESET_NOTICE);
      return;
    }
    if (
      dirty &&
      !window.confirm(
        `Load ${file.name} and discard the current unsaved changes?`,
      )
    ) {
      return;
    }
    const loaded = parseWizardHash(`#${file.selection}`);
    const { rules, notices } = loadCustomRulesWithNotices(ruleKey(loaded));
    load(loaded, rules, [`Loaded ${file.name}.`, ...notices]);
    importedRef.current = null;
    setActiveBuildId(null);

  };

  /** Update the exact saved file, not the filename of the editable builder. */
  const updateFolderFile = async (file: FilterFileInfo) => {
    if (!folder.handle || !file.selection || !isOwnedFilterFile(file) ||
        !isPoe1SelectionHash(file.selection) || isRetiredPresetHash(file.selection)) return;
    try {
      if (await ensurePermission(folder.handle, false) !== 'granted') {
        setNotice('Grant folder access before updating the saved filter.');
        return;
      }
      const current = await readFilterText(folder.handle, file.name);
      const header = current === null ? null : parseFilterHeader(current);
      if (!header || !isOwnedFilterFile({ ...header, name: file.name }) ||
          header.selection !== file.selection) {
        setNotice(`${file.name} was moved or changed and was not updated.`);
        return;
      }
      const parsed = parseWizardHash(`#${file.selection}`);
      const snapshot = await loadWriteSnapshot(file.name);
      const savedState = snapshot ? { ...parsed, ...snapshot.selection } as WizardState : parsed;
      const matchesSnapshot = Boolean(snapshot && wizardHash(savedState) === file.selection);
      const loaded = matchesSnapshot ? savedState : parsed;
      const savedRules = matchesSnapshot && snapshot ? snapshot.rules : loadCustomRulesWithNotices(ruleKey(loaded)).rules;
      if (!window.confirm(`Update ${file.name} with the current presets? The old file is kept as a backup.`)) return;
      const generated = poe1.generate({
        selection: asSelected(loaded), phase: loaded.phase, strictness: loaded.strictness,
        theme: loaded.theme, sections: loaded.sections, version: APP_VERSION,
        customRules: savedRules, buildName: loaded.name,
      });
      if (await readFilterText(folder.handle, file.name) !== current) {
        setNotice(`${file.name} changed and was not updated.`);
        return;
      }
      const result = await folder.write(file.name, generated.text, {
        confirmOverwrite: true, source: { selection: asSelected(loaded), rules: savedRules },
      });
      setNotice(result.message);
      if (result.ok) markSavedBuildsCurrent(loaded);
    } catch { setNotice(`Could not update ${file.name}. The previous filter was kept.`); }
  };

  const importSequence = useRef(0);
  useEffect(() => () => {
    importSequence.current += 1;
  }, []);
  const importCode = async (
    code: string,
    decoded?: SharePayload,
    expectedHash = window.location.hash,
  ): Promise<string | null> => {
    const sequence = ++importSequence.current;
    const preflightedUrlCode =
      decoded !== undefined &&
      expectedHash === route.hash &&
      new URLSearchParams(route.hash.slice(1)).has('code');
    const isCurrent = () =>
      importSequence.current === sequence &&
      window.location.hash === expectedHash &&
      gameFromHash(window.location.hash) === 'poe1' &&
      (!new URLSearchParams(window.location.hash.slice(1)).has('code') ||
        preflightedUrlCode);
    try {
      const payload = decoded ?? (await decodeShare(code));
      if (!isCurrent()) return 'The page changed before the code could be imported.';
      if ((payload.v === 1 ? 'poe1' : payload.game) !== 'poe1') {
        return 'This share code is for a different or unavailable game.';
      }
      if (isRetiredPresetState(payload.state)) return RETIRED_PRESET_NOTICE;
      const importedState = payload.state
        ? coerceWizardState(payload.state as Partial<WizardState>)
        : state;
      const { rules: importedRules, dropped, notices } = shapeRules(
        payload.customRules ?? payload.rules ?? [],
      );

      const key = importedState.mode === 'start' ? null : ruleKey(importedState);
      const existing = key ? loadCustomRules(key) : [];
      const rules = chooseImportedRules(importedRules, existing, () =>
        window.confirm(
          `Replace the ${existing.length} My rule${existing.length === 1 ? '' : 's'} saved for this build with the ${importedRules.length} from the code?`,
        ),
      );
      if (!isCurrent()) return 'The page changed before the code could be imported.';

      const kept = rules === existing;
      const messages = [
        payload.presetVersion === PRESET_VERSION
          ? 'Imported build. Save it if you want to keep it locally.'
          : 'Imported build with the latest presets. Save it if you want to keep it locally.',
        ...(kept ? ['Kept the My rules already saved for this build.'] : []),
        ...(dropped > 0
          ? [
              `${dropped} malformed rule${dropped === 1 ? ' was' : 's were'} skipped.`,
            ]
          : []),
        ...notices,
      ];
      load(importedState, rules, messages);
      importedRef.current = key;
      setActiveBuildId(null);

      return null;
    } catch (error) {
      return error instanceof Error ? error.message : 'Could not read that code';
    }
  };

  // Capture the code before the hash-sync effect rewrites the URL.
  const [initialCode] = useState(
    () =>
      new URLSearchParams(window.location.hash.slice(1)).get('code') ?? null,
  );
  const [initialSavedBuildId] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get('saved'),
  );

  useEffect(() => {
    if (!initialSavedBuildId) return;
    const build = listBuilds().find((entry) => entry.id === initialSavedBuildId);
    if (!build) {
      setNotice('That saved build no longer exists.');
      return;
    }
    loadBuild(build);
    // Load the linked saved build once, before the hash is rewritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSavedBuildId]);

  // Deep links from the loot simulator: focus the deciding rule, or prefill a
  // new rule from the pasted item. Read once, before the hash rewrites.
  const [focusIndex] = useState(() => {
    const raw = new URLSearchParams(window.location.hash.slice(1)).get('rule');
    return raw !== null && /^\d+$/.test(raw) ? Number(raw) : undefined;
  });

  const [prefill] = useState<RulePrefill | undefined>(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const bases = params.get('newBase')?.trim();
    const classes = params.get('newClass')?.trim();
    const rarity = params.get('newRarity');
    const ilvl = params.get('newIlvl');
    if (!bases && !classes) return undefined;
    return {
      classes: classes ? [classes] : undefined,
      bases: bases || undefined,
      rarity:
        rarity === 'Normal' ||
        rarity === 'Magic' ||
        rarity === 'Rare' ||
        rarity === 'Unique'
          ? rarity
          : undefined,
      ilvlMin: ilvl && /^\d+$/.test(ilvl) ? ilvl : undefined,
    };
  });

  useEffect(() => {
    if (!initialCode) return;
    void importCode(initialCode, route.payload, route.hash).then((error) => {
      if (window.location.hash !== route.hash) return;
      if (error) {
        setNotice(error);
        cancelImport();
        return;
      }
      const params = new URLSearchParams(window.location.hash.slice(1));
      params.delete('code');
      const hash = params.toString();
      window.history.replaceState(null, '', hash ? `#${hash}` : '#');
    });
    // Deliberately runs once on mount; the payload carries its own selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title = isStart
    ? 'New filter'
    : state.mode === 'build' && buildEntry
      ? buildEntry.name
      : (filter?.archetype.name ?? '');
  const savedBuildMeta = (build: SavedBuild) => {
    const savedState = coerceWizardState(build.state);
    return {
      phaseLabel: savedState.phase === 'leveling' ? 'Leveling' : 'Endgame',
      strictnessLabel:
        STRICTNESS_LABELS_PUBLIC[savedState.strictness] ?? savedState.strictness,
      current: build.id === activeBuildId,
    };
  };
  const eyebrow = isStart
    ? 'New filter'
    : state.mode === 'scratch'
      ? 'Custom filter'
      : state.mode === 'family'
        ? 'Family preset'
        : state.mode === 'ascendancy'
          ? `${ascendancy.class} / Ascendancy`
          : state.mode === 'build'
            ? buildEntry && buildAscendancy
              ? `${buildEntry.class} / ${buildAscendancy.name}`
              : `${ascendancy.class} / Our build`
            : `${ascendancy.class} / ${family.name}`;

  return (
    <FilterPageShell game="poe1">
      <div>
          <FilterPageHeader
            game="poe1"
            version={APP_VERSION}
            dirty={dirty}
            onReset={resetChanges}
            title={
              <button
                type="button"
                onClick={newFilter}
                title="Start a new filter"
                className="cursor-pointer transition-opacity hover:opacity-80"
              >
                Filter
              </button>
            }
            description={
              isStart
                ? 'Pick how you want to build a filter, then tune the phase, strictness and theme.'
                : state.mode === 'scratch'
                  ? 'Choose where to start, add rules, then inspect exactly what the filter will show.'
                  : 'Pick a build one way, tune the phase and strictness, then inspect exactly what the filter will show.'
            }
          />
          {filter && (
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
            game="poe1"
            state={state}
            modes={MODES}
            families={FAMILIES}
            ascendancies={FILTER_ASCENDANCIES}
            builds={buildOptions}
            phases={PHASES}
            strictness={STRICTNESS_OPTIONS}
            buildSorts={BUILD_SORTS}
            buildSort={buildSort}
            onBuildSort={(sort) => setBuildSort(sort as CatalogueSort)}
            onUpdate={(patch) => update(patch as Partial<WizardState>)}
            getFamily={(id) => getFamily(id as FamilyId)}
            folder={folder}
            storedFilters={storedFilters}
            onLoadBuild={loadBuild}
            onLoadFile={loadFile}
            notice={notice}
            showResume
            showScratchStart
            themeId="poe1-filter-theme"
            classOrder={CLASS_ORDER}
            scratchNote="Add rules under Advanced rules. Start from a template such as uniques, 6-links or T15 maps."
            guideHref={(id) => buildGuidePath('poe1', id)}
          />

          {filter && (
            <FilterSummaryPanel
              eyebrow={eyebrow}
              title={title}
              description={filter.archetype.summary}
              backgroundImage={state.mode === 'build' && buildEntry?.status === 'verified'
                ? `${import.meta.env.BASE_URL}builds/${buildEntry.id}.webp`
                : undefined}
              chips={[
                { label: MODES.find((mode) => mode.id === state.mode)?.label ?? state.mode },
                state.mode === 'scratch'
                  ? {
                      label: state.scratchStart === 'hide'
                        ? 'Hide everything'
                        : 'Show everything',
                    }
                  : { label: state.phase === 'leveling' ? 'Leveling' : 'Endgame' },
                ...(state.mode === 'scratch'
                  ? []
                  : [{ label: STRICTNESS_LABELS_PUBLIC[state.strictness] }]),
                { label: `${filter.ruleCount} ${filter.ruleCount === 1 ? 'rule' : 'rules'}` },
                { label: `${filter.baseTypeCount} base types` },
                ...(customRules.length > 0
                  ? [{ label: `${customRules.length} My rules`, tone: 'gold' as const }]
                  : []),
              ]}
              economyNote={state.mode !== 'scratch'
                ? <EconomyTierNote leagueName={ECONOMY.league.name} />
                : undefined}
              share={
                <FilterSharePanel
                  copied={copied === 'code'}
                  codeInput={codeInput}
                  onCodeInput={setCodeInput}
                  onCopy={() => void copyCode()}
                  onImport={() => void runImportCode()}
                  gameName="Path of Exile 1"
                />
              }
              preview={{ rules: filter.rules, hash: wizardHash(state) }}
            />
          )}
        </div>

        {filter && baseFilter && (
          <>
            <SaveBuildPanel
              state={state}
              customRules={customRules}
              fileName={resolvedFileName}
              autoFileName={resolvedFileName}
              fileNamePrefix={FILTER_PREFIX}
              text={filter.text}
              appVersion={APP_VERSION}
              dirty={dirty}
              name={state.name}
              autoName={autoName}
              activeBuildId={activeBuildId}
              folder={folder}
              fileNameForBuild={(build) => {
                const savedState = coerceWizardState(build.state);
                const rules = build.customRules ?? [];
                return buildFileName({
                  selection: asSelected(savedState),
                  phase: savedState.phase,
                  strictness: savedState.strictness,
                  custom: rules.length > 0,
                  savedBuild: rules.length > 0
                    ? { id: build.id, name: build.name }
                    : undefined,
                });
              }}
              onNameChange={(name) => update({ name })}
              onLoad={loadBuild}
              onLoadFile={loadFile}
              onUpdateFile={(file) => void updateFolderFile(file)}
              onSaved={(build) => {
                setActiveBuildId(build.id);
                setStoredRevision((revision) => revision + 1);
                commit(state, customRules);
              }}
              onUpdated={(build) => {
                setActiveBuildId(build.id);
                setStoredRevision((revision) => revision + 1);
                commit(state, customRules);
              }}
              onWritten={() => {
                markSavedBuildsCurrent(state);
                importedRef.current = null;
                commit(state, customRules);
              }}
              onDownloaded={() => {
                markSavedBuildsCurrent(state);
                importedRef.current = null;
                commit(state, customRules);
              }}
              onDeleted={(id) => {
                if (activeBuildId === id) setActiveBuildId(null);
                setStoredRevision((revision) => revision + 1);
              }}
              footer={{
                title,
                phaseLabel:
                  state.mode === 'scratch'
                    ? state.scratchStart === 'hide'
                      ? 'Hide everything'
                      : 'Show everything'
                    : state.phase === 'leveling'
                      ? 'Leveling'
                      : 'Endgame',
                strictnessLabel: STRICTNESS_LABELS_PUBLIC[state.strictness],
                customRuleCount: customRules.length,
                onReset: resetChanges,
                onDownload: () => void download(),
              }}
              buildMeta={savedBuildMeta}
            />

            <AdvancedRules
              baseRules={baseFilter.rules}
              customRules={customRules}
              resetKey={advancedResetKey}
              focusIndex={focusIndex}
              prefill={prefill}
              onChange={setRules}
              themeId={state.theme}
            />

            <FilterPreview
              text={filter.text}
              fileName={resolvedFileName}
              ruleCount={filter.ruleCount}
              baseTypeCount={filter.baseTypeCount}
              warnings={filter.warnings}
            />
          </>
        )}

        <InstallInstructions
          game="poe1"
          platform={folder.platform}
          fileName={resolvedFileName || undefined}
        />
      </main>

      <SyncToast notice={syncNotice} onDismiss={() => setSyncNotice(null)} />
    </FilterPageShell>
  );
}

export default function FilterBuilder({ game = 'poe1' }: { game?: 'poe1' | 'poe2' }) {
  /**
   * Direct links include build selections (`mode=build&build=…`), so the router
   * catalogue must carry the build ids or a valid guide link would be rejected
   * as unavailable before the adapter can validate it. Memoised because the
   * router reclassifies whenever its catalogue identity changes.
   */
  const routeCatalogue = useMemo(
    () =>
      POE2_LOCAL_CATALOGUE_IDS
        ? { ...POE2_LOCAL_CATALOGUE_IDS, builds: poe2BuildIds(POE2_LOCAL_BUILDS) }
        : undefined,
    [],
  );
  const route = useHashRoute(
    routeCatalogue ? { catalogue: routeCatalogue, fallbackGame: game } : undefined,
  );
  if (route.status === 'pending') {
    return <main className="min-h-dvh bg-ink-950" aria-busy="true" />;
  }
  if (route.status === 'candidate') {
    if (!POE2_LOCAL_CATALOGUE) {
      return (
        <main className="mx-auto max-w-3xl px-6 py-12 text-sm text-red-300">
          The local PoE 2 starter catalogue is unavailable.
        </main>
      );
    }
    const imported = route.payload?.customRules ?? route.payload?.rules;
    return (
      <Suspense fallback={<main className="min-h-dvh bg-ink-950" aria-busy="true" />}>
        <Poe2FilterAdapter
          catalogue={POE2_LOCAL_CATALOGUE}
          buildProfiles={POE2_LOCAL_BUILDS}
          presetVersion={POE2_PRESET_VERSION}
          compile={{ compile: compileLocalPoe2Filter }}
          initialState={route.state as Poe2CandidateState | undefined}
          initialRules={imported}
          preserveStoredGood={route.payload !== undefined}
        />
      </Suspense>
    );
  }
  if (route.status === 'unavailable') {
    return <GameUnavailable game={route.game} />;
  }
  return <FilterPageBody key={route.hash} route={route} />;
}
