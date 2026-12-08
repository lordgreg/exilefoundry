import buildPlannerData from '../../generated/poe2/build-planner.json';

/**
 * Ids the in-game PoE 2 Build Planner understands. The guide stores numeric
 * passive node ids; the game wants the PassiveSkills table id, and ascendancies
 * use GGG's class id. Both maps are generated from the pinned official exports
 * by `scripts/extract-poe2-build-planner.mjs`.
 */
interface BuildPlannerData {
  schemaVersion: number;
  game: 'poe2';
  gameVersion: string;
  source: {
    tree: {
      repository: string;
      tag: string;
      commit: string | null;
      path: string;
      sha256: string;
    };
    gems: {
      repository: string;
      commit: string;
      path: string;
      sha256: string;
    };
    scope: string;
    missingPassives: string[];
    unresolvedGems: Record<string, string>;
  };
  ascendancies: Record<string, string>;
  passives: Record<string, string>;
  gems: Record<string, { skill?: string; support?: string }>;
}

export const POE2_BUILD_PLANNER_DATA = buildPlannerData as BuildPlannerData;
export const POE2_BUILD_PLANNER_VERSION = POE2_BUILD_PLANNER_DATA.gameVersion;

/** The official account page where an owner uploads one `.build` file. */
export const POE2_BUILD_PLANNER_UPLOAD_URL =
  'https://pathofexile2.com/my-account/builds/upload';

/**
 * The official build page readers open to subscribe. Returns undefined until
 * the owner has uploaded the guide and recorded its build id.
 */
export function poe2BuildPlannerSubscribeUrl(
  buildId: string | undefined,
): string | undefined {
  const id = buildId?.trim();
  return id ? `https://pathofexile2.com/build/${encodeURIComponent(id)}` : undefined;
}

/** `4739` -> `spells18`; undefined when the official table has no entry. */
export function poe2BuildPassiveId(id: number | string): string | undefined {
  return POE2_BUILD_PLANNER_DATA.passives[String(id)];
}

/** `Sorceress` + `Stormweaver` -> `Sorceress1`. */
export function poe2BuildAscendancyId(
  className: string,
  ascendancy: string,
): string | undefined {
  return POE2_BUILD_PLANNER_DATA.ascendancies[`${className}/${ascendancy}`];
}

/**
 * The gem ids for a guide name. A name can be both a skill and a support
 * (Unleash); the exporter picks the variant that matches the link position.
 */
export function poe2BuildGemIds(
  name: string,
): { skill?: string; support?: string } | undefined {
  return POE2_BUILD_PLANNER_DATA.gems[name];
}

export interface Poe2BuildInventorySlot {
  /** An `Inventories` table id, e.g. `Weapon1`. */
  id: string;
  slot_x: number;
}

/**
 * PoB's `Data/InventorySlots.lua` mapping. Only slots the guide authors are
 * used, but the full map is cheap and keeps future gear steps working.
 */
export const POE2_BUILD_INVENTORY_SLOTS: Record<string, Poe2BuildInventorySlot> = {
  'Weapon 1': { id: 'Weapon1', slot_x: 0 },
  'Weapon 2': { id: 'Offhand1', slot_x: 0 },
  Helmet: { id: 'Helm1', slot_x: 0 },
  Amulet: { id: 'Amulet1', slot_x: 0 },
  'Ring 1': { id: 'Ring1', slot_x: 0 },
  'Ring 2': { id: 'Ring2', slot_x: 0 },
  Gloves: { id: 'Gloves1', slot_x: 0 },
  Boots: { id: 'Boots1', slot_x: 0 },
  Belt: { id: 'Belt1', slot_x: 0 },
  'Flask 1': { id: 'Flask1', slot_x: 0 },
  'Flask 2': { id: 'Flask1', slot_x: 1 },
  'Charm 1': { id: 'Flask1', slot_x: 2 },
  'Charm 2': { id: 'Flask1', slot_x: 3 },
  'Charm 3': { id: 'Flask1', slot_x: 4 },
  'Weapon 1 Swap': { id: 'Weapon2', slot_x: 0 },
  'Weapon 2 Swap': { id: 'Offhand2', slot_x: 0 },
  Trinket: { id: 'Trinket1', slot_x: 0 },
  'Ring 3': { id: 'Ring3', slot_x: 0 },
  Weapon3: { id: 'Weapon3', slot_x: 0 },
  Offhand3: { id: 'Offhand3', slot_x: 0 },
  'Body Armour': { id: 'BodyArmour1', slot_x: 0 },
};

export function poe2BuildInventorySlot(
  slot: string,
): Poe2BuildInventorySlot | undefined {
  return POE2_BUILD_INVENTORY_SLOTS[slot];
}
