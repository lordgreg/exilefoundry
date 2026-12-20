import type { Rule } from '../../core/filter/types.ts';
import { shapeRules } from '../../core/rules/sanitize.ts';
import type { GameId } from '../../core/games/types.ts';
import { STORAGE_PREFIX, LEGACY_STORAGE_PREFIX } from '../../core/site.ts';
import { readMigratedItem, writeItem } from '../legacy-storage.ts';

const STORAGE_KEY = `${STORAGE_PREFIX}custom-rules.v2`;
const LEGACY_KEY = `${LEGACY_STORAGE_PREFIX}custom-rules.v2`;
const LEGACY_CLONES = `${LEGACY_STORAGE_PREFIX}clones.v1`;

function storageKey(game: GameId): string {
  return game === 'poe1' ? STORAGE_KEY : `${STORAGE_KEY}.${game}`;
}
function legacyStorageKey(game: GameId): string {
  return game === 'poe1' ? LEGACY_KEY : `${LEGACY_KEY}.${game}`;
}

export function discardLegacyClones(): boolean {
  try {
    if (localStorage.getItem(LEGACY_CLONES) === null) return false;
    localStorage.removeItem(LEGACY_CLONES);
    return true;
  } catch {
    return false;
  }
}

function readAll(game: GameId = 'poe1'): Record<string, Rule[]> {
  if (game === 'poe1') discardLegacyClones();
  try {
    const raw = readMigratedItem(storageKey(game), [legacyStorageKey(game)]);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rules: Record<string, Rule[]> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!Array.isArray(value) || value.length === 0) continue;
      rules[key] = value.filter(
        (rule): rule is Rule =>
          !!rule &&
          typeof rule === 'object' &&
          ((rule as Rule).action === 'Show' ||
            (rule as Rule).action === 'Hide'),
      );
    }
    return rules;
  } catch {
    return {};
  }
}

function writeAll(rules: Record<string, Rule[]>, game: GameId = 'poe1'): void {
  writeItem(storageKey(game), JSON.stringify(rules));
}

function readOpaqueMap(game: GameId): Record<string, unknown> {
  try {
    const raw = readMigratedItem(storageKey(game), [legacyStorageKey(game)]);
    if (!raw) return Object.create(null) as Record<string, unknown>;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return Object.create(null) as Record<string, unknown>;
    }
    const map = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(parsed)) {
      map[key] = (parsed as Record<string, unknown>)[key];
    }
    return map;
  } catch {
    return Object.create(null) as Record<string, unknown>;
  }
}

function writeOpaqueMap(game: GameId, map: Record<string, unknown>): void {
  writeItem(storageKey(game), JSON.stringify(map));
}

export function loadCustomRulesWithNotices(key: string): {
  rules: Rule[];
  notices: string[];
} {
  // Names the game has since dropped are kept so the editor can show them;
  // the generator leaves them out. Only malformed rules are discarded here.
  const shaped = shapeRules(readAll('poe1')[key] ?? []);
  return { rules: shaped.rules, notices: shaped.notices };
}

export function listGameCustomRuleKeys(game: GameId): string[] {
  if (game === 'poe1') return Object.keys(readAll(game));
  return Object.keys(readOpaqueMap(game));
}

export function loadGameCustomRulesWithNotices(game: GameId, key: string): {
  rules: Rule[] | unknown[];
  notices: string[];
} {
  if (game !== 'poe1') {
    const map = readOpaqueMap(game);
    const rules = Object.hasOwn(map, key) && Array.isArray(map[key])
      ? map[key] as unknown[]
      : [];
    return { rules, notices: [] };
  }
  const raw = readAll(game)[key] ?? [];
  const shaped = shapeRules(raw);
  return { rules: shaped.rules, notices: shaped.notices };
}

export function loadCustomRules(key: string): Rule[] {
  return loadCustomRulesWithNotices(key).rules;
}

export function loadGameCustomRules(game: GameId, key: string): Rule[] | unknown[] {
  return loadGameCustomRulesWithNotices(game, key).rules;
}

export function saveCustomRules(key: string, rules: Rule[]): void {
  saveGameCustomRules('poe1', key, rules);
}

export function saveGameCustomRules(game: GameId, key: string, rules: unknown[]): void {
  if (game !== 'poe1') {
    const all = readOpaqueMap(game);
    if (rules.length === 0) delete all[key];
    else all[key] = rules;
    writeOpaqueMap(game, all);
    return;
  }
  const all = readAll(game);
  if (rules.length === 0) delete all[key];
  else all[key] = rules as Rule[];
  writeAll(all, game);
}

export function deleteCustomRules(key: string): void {
  deleteGameCustomRules('poe1', key);
}

export function deleteGameCustomRules(game: GameId, key: string): void {
  if (game !== 'poe1') {
    saveGameCustomRules(game, key, []);
    return;
  }
  const all = readAll(game);
  delete all[key];
  writeAll(all, game);
}
