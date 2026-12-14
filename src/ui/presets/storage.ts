import type { Rule } from '../../core/filter/types.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';
import type { WizardState } from '../wizard-state.ts';
import type { GameId } from '../../core/games/types.ts';
import { STORAGE_PREFIX, LEGACY_STORAGE_PREFIX } from '../../core/site.ts';
import { readMigratedItem, writeItem } from '../legacy-storage.ts';

export interface SavedBuild {
  id: string;
  name: string;
  createdAt: string;
  updatedAt?: string;
  /** Preset hash at save time; used to tell the user presets have changed. */
  presetVersion?: string;
  state: WizardState;
  /** User rules only; the preset is always regenerated from the latest data. */
  customRules?: Rule[];
}

export interface GameSavedBuild {
  id: string;
  name: string;
  createdAt: string;
  updatedAt?: string;
  presetVersion?: string;
  state: unknown;
  customRules?: unknown[];
}

const STORAGE_KEY = `${STORAGE_PREFIX}builds.v2`;
const LEGACY_KEY = `${LEGACY_STORAGE_PREFIX}builds.v2`;
const LEGACY_KEY_V1 = `${LEGACY_STORAGE_PREFIX}builds.v1`;

function storageKey(game: GameId): string {
  return game === 'poe1' ? STORAGE_KEY : `${STORAGE_KEY}.${game}`;
}
function legacyStorageKey(game: GameId): string {
  return game === 'poe1' ? LEGACY_KEY : `${LEGACY_KEY}.${game}`;
}
export function discardLegacyBuilds(): boolean {
  try {
    if (localStorage.getItem(LEGACY_KEY_V1) === null) return false;
    localStorage.removeItem(LEGACY_KEY_V1);
    return true;
  } catch {
    return false;
  }
}

function readAll(game: GameId = 'poe1'): GameSavedBuild[] {
  if (game === 'poe1') discardLegacyBuilds();
  try {
    const raw = readMigratedItem(storageKey(game), [legacyStorageKey(game)]);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is GameSavedBuild => {
      if (!entry || typeof entry !== 'object') return false;
      const build = entry as GameSavedBuild;
      if (
        typeof build.id !== 'string' ||
        typeof build.name !== 'string' ||
        typeof build.createdAt !== 'string' ||
        !Number.isFinite(Date.parse(build.createdAt)) ||
        (build.updatedAt !== undefined &&
          (typeof build.updatedAt !== 'string' || !Number.isFinite(Date.parse(build.updatedAt))))
      ) {
        return false;
      }
      if (game === 'poe1') return typeof build.state === 'object';
      return Object.hasOwn(build, 'state');
    });
  } catch {
    return [];
  }
}

function writeAll(builds: GameSavedBuild[], game: GameId = 'poe1'): void {
  writeItem(storageKey(game), JSON.stringify(builds));
}

function versionFor(game: GameId, supplied?: string): string | undefined {
  return game === 'poe1' ? supplied ?? PRESET_VERSION : supplied;
}

export function listBuilds(): SavedBuild[] {
  return listGameBuilds('poe1') as SavedBuild[];
}

export function listGameBuilds(game: GameId): GameSavedBuild[] {
  return readAll(game).sort((a, b) =>
    (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt),
  );
}

export function saveBuild(
  name: string,
  state: WizardState,
  customRules?: Rule[],
): SavedBuild {
  return saveGameBuild('poe1', name, state, customRules, PRESET_VERSION) as SavedBuild;
}

export function saveGameBuild(
  game: GameId,
  name: string,
  state: unknown,
  customRules?: unknown[],
  presetVersion?: string,
): GameSavedBuild {
  const rules = customRules && customRules.length > 0
    ? JSON.parse(JSON.stringify(customRules)) as unknown[]
    : undefined;
  const builds = readAll(game);
  const baseId = `build-${Date.now()}`;
  let id = baseId;
  // Keep the legacy ID format. Disambiguate same-millisecond saves only in
  // the PoE 2 namespace; another game's ID is never a collision.
  if (game === 'poe2') {
    for (let suffix = 1; builds.some((saved) => saved.id === id); suffix += 1) {
      id = `${baseId}-${suffix}`;
    }
  }
  const build: GameSavedBuild = {
    id,
    name: name.trim() || 'Untitled build',
    createdAt: new Date().toISOString(),
    ...(versionFor(game, presetVersion)
      ? { presetVersion: versionFor(game, presetVersion) }
      : {}),
    state: JSON.parse(JSON.stringify(state)) as unknown,
    ...(rules ? { customRules: rules } : {}),
  };
  writeAll([...builds, build], game);
  return build;
}

/** Overwrites a saved build in place, keeping its id and creation time. */
export function updateBuild(
  id: string,
  name: string,
  state: WizardState,
  customRules?: Rule[],
): SavedBuild | null {
  return updateGameBuild('poe1', id, name, state, customRules, PRESET_VERSION) as SavedBuild | null;
}

export function updateGameBuild(
  game: GameId,
  id: string,
  name: string,
  state: unknown,
  customRules?: unknown[],
  presetVersion?: string,
): GameSavedBuild | null {
  const builds = readAll(game);
  const index = builds.findIndex((build) => build.id === id);
  if (index < 0) return null;
  const previous = builds[index]!;
  const rules = customRules && customRules.length > 0
    ? JSON.parse(JSON.stringify(customRules)) as unknown[]
    : undefined;
  const build: GameSavedBuild = {
    ...previous,
    name: name.trim() || 'Untitled build',
    updatedAt: new Date().toISOString(),
    ...(versionFor(game, presetVersion)
      ? { presetVersion: versionFor(game, presetVersion) }
      : {}),
    state: JSON.parse(JSON.stringify(state)) as unknown,
    ...(rules ? { customRules: rules } : {}),
  };
  if (!versionFor(game, presetVersion)) delete build.presetVersion;
  if (!rules) delete build.customRules;
  builds[index] = build;
  writeAll(builds, game);
  return build;
}

export function deleteBuild(id: string): void {
  deleteGameBuild('poe1', id);
}

export function deleteGameBuild(game: GameId, id: string): void {
  writeAll(readAll(game).filter((build) => build.id !== id), game);
}

/**
 * Marks saved builds that match a written filter as current without touching
 * their dates or My rules. Returns how many records changed.
 */
export function markGameBuildsCurrent(
  game: GameId,
  isMatch: (state: unknown) => boolean,
  presetVersion: string | undefined,
): number {
  const builds = readAll(game);
  let changed = 0;
  for (const build of builds) {
    if (build.presetVersion === presetVersion) continue;
    if (!isMatch(build.state)) continue;
    if (presetVersion === undefined) delete build.presetVersion;
    else build.presetVersion = presetVersion;
    changed += 1;
  }
  if (changed > 0) writeAll(builds, game);
  return changed;
}
