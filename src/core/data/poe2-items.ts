import itemData from '../../generated/poe2/items.json';

interface ItemArtworkFact {
  /** More specific class from pinned artwork metadata (e.g. Charm or Two Hand Sword). */
  artClass?: string;
  /** Actual defensive properties from pinned base data, when present. */
  armourProfile?: string;
}

export interface Poe2BaseItemFact extends ItemArtworkFact {
  itemClass: string | null;
  dropLevel: number | null;
}

export interface Poe2UniqueItemFact extends ItemArtworkFact {
  itemClass: string | null;
}

interface ItemData {
  schemaVersion: number;
  game: 'poe2';
  gameVersion: string;
  source: {
    repository: string;
    commit: string;
    dataExport: string;
    files: {
      bases: { path: string; sha256: string };
      uniques: { path: string; sha256: string };
    };
    scope: string;
  };
  bases: Record<string, Poe2BaseItemFact>;
  uniques: Record<string, Poe2UniqueItemFact>;
}

export const POE2_ITEM_DATA = itemData as ItemData;

/** Resolve an authored base-type name against the pinned RePoE item data. */
export function poe2BaseItem(name: string): Poe2BaseItemFact | undefined {
  return POE2_ITEM_DATA.bases[name];
}

const POE2_BASE_ITEM_NAMES = Object.keys(POE2_ITEM_DATA.bases)
  .filter(
    (name) =>
      /^[\x20-\x7E]+$/.test(name) &&
      !name.includes('"') &&
      !/^\[DNT/i.test(name) &&
      !/UNUSED/i.test(name),
  )
  .sort((a, b) => a.localeCompare(b));
const POE2_BASE_ITEM_NAME_SET = new Set(POE2_BASE_ITEM_NAMES);

/** Every safe base-item name in the pinned PoE 2 base export. */
export function poe2BaseItemNames(): readonly string[] {
  return POE2_BASE_ITEM_NAMES;
}

/** True when the exact name exists in the pinned PoE 2 base export. */
export function isPoe2ItemBaseName(name: string): boolean {
  return POE2_BASE_ITEM_NAME_SET.has(name);
}

/** Resolve an authored unique item name against the pinned RePoE item data. */
export function poe2UniqueItem(name: string): Poe2UniqueItemFact | undefined {
  return POE2_ITEM_DATA.uniques[name];
}
