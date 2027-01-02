import type { Rule } from '../core/filter/types.ts';
import { shapeRules } from '../core/rules/sanitize.ts';
import {
  coerceWizardState,
  DEFAULT_STATE,
  isRetiredPresetState,
  RETIRED_PRESET_NOTICE,
  type WizardState,
} from './wizard-state.ts';
import type { GameId } from '../core/games/types.ts';
import { STORAGE_PREFIX, LEGACY_STORAGE_PREFIX } from '../core/site.ts';
import { readMigratedItem, writeItem } from './legacy-storage.ts';

/**
 * The last committed build: the state reload, Leave and Reset go back to.
 * Stored in `localStorage` so it survives a refresh, a new tab and a browser
 * restart. Unsaved edits live only in memory and never overwrite this.
 */
export interface GoodState {
  state: WizardState;
  customRules: Rule[];
}

export interface LoadedGoodState extends GoodState {
  /** Class-name migrations applied while reading the stored rules. */
  notices: string[];
  retired?: true;
}

export interface OpaqueGameGoodState {
  state: unknown;
  customRules: unknown[];
  /** The exact folder file last opened for this selection, when known. */
  fileName?: string;
  notices: [];
}

const STORAGE_KEY = `${STORAGE_PREFIX}good.v1`;
const LEGACY_KEY = `${LEGACY_STORAGE_PREFIX}good.v1`;

function storageKey(game: GameId): string {
  return game === 'poe1' ? STORAGE_KEY : `${STORAGE_KEY}.${game}`;
}
function legacyStorageKey(game: GameId): string {
  return game === 'poe1' ? LEGACY_KEY : `${LEGACY_KEY}.${game}`;
}

export function loadGoodState(): LoadedGoodState | null {
  return readPoe1GoodState();
}

function readPoe1GoodState(): LoadedGoodState | null {
  try {
    const raw = readMigratedItem(storageKey('poe1'), [legacyStorageKey('poe1')]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      state?: unknown;
      customRules?: unknown;
    } | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (isRetiredPresetState(parsed.state)) {
      return { state: DEFAULT_STATE, customRules: [], notices: [RETIRED_PRESET_NOTICE], retired: true };
    }
    const state = coerceWizardState((parsed.state ?? {}) as Partial<WizardState>);
    const shaped = shapeRules(parsed.customRules);
    return { state, customRules: shaped.rules, notices: shaped.notices };
  } catch {
    return null;
  }
}

export function loadGameGoodState(game: GameId): LoadedGoodState | OpaqueGameGoodState | null {
  if (game === 'poe1') return readPoe1GoodState();
  try {
    const raw = readMigratedItem(storageKey(game), [legacyStorageKey(game)]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      state?: unknown;
      customRules?: unknown;
      fileName?: unknown;
    } | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      state: parsed.state,
      customRules: Array.isArray(parsed.customRules) ? parsed.customRules : [],
      ...(typeof parsed.fileName === 'string' ? { fileName: parsed.fileName } : {}),
      notices: [],
    };
  } catch {
    return null;
  }
}

export function saveGoodState(good: GoodState): boolean {
  return saveGameGoodState('poe1', good);
}

export function saveGameGoodState(
  game: GameId,
  good: { state: unknown; customRules: unknown[]; fileName?: string },
): boolean {
  // Storage can be blocked or full; the caller surfaces this.
  return writeItem(
    storageKey(game),
    JSON.stringify({
      state: good.state,
      customRules: good.customRules,
      ...(good.fileName ? { fileName: good.fileName } : {}),
    }),
  );
}

export function clearGoodState(): void {
  clearGameGoodState('poe1');
}

export function clearGameGoodState(game: GameId): void {
  try {
    localStorage.removeItem(storageKey(game));
  } catch {
    // Ignore blocked storage.
  }
}
