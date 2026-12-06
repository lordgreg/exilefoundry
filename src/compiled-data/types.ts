import type {
  Attribute,
  CharacterClass,
  SlotSpec,
} from '../core/archetypes/types.ts';

export type FamilyId = 'caster' | 'minion' | 'bow' | 'melee' | 'hybrid';

export interface Family {
  id: FamilyId;
  name: string;
  summary: string;
  attributes: Attribute[];
  weapon: SlotSpec;
  offhand: SlotSpec | null;
  armourTags: string[];
  jewelTag: string;
  /** Bases this family's builds never want. */
  excludedBases?: string[];
  /** Bases hidden at normal and magic rarity, but kept rare. */
  excludedMagicBases?: string[];
  /** Optional belt allowlist; otherwise every Belt base is highlighted. */
  belt?: SlotSpec;
}

export interface Ascendancy {
  id: string;
  name: string;
  class: CharacterClass;
  defaultFamily: FamilyId;
  attributes: Attribute[];
  /** RePoE tags used for the four armour slots. */
  defenceTags: string[];
  /** RePoE tags intersected with the Shield class. */
  shieldTags: string[];
  jewelTag: string;
  /** Bases this ascendancy's builds never want. */
  excludedBases?: string[];
  /** Bases hidden at normal and magic rarity, but kept rare. */
  excludedMagicBases?: string[];
  /** Optional belt allowlist; otherwise the default family supplies it. */
  belt?: SlotSpec;
  /** Optional loadout override; otherwise the default family supplies it. */
  weapon?: SlotSpec;
  offhand?: SlotSpec | null;
}

export type BuildMode = 'family' | 'ascendancy' | 'build' | 'scratch';

export interface BuildSelection {
  mode: BuildMode;
  familyId?: FamilyId;
  ascendancyId?: string;
  /** Build seed id, for `mode: "build"`. */
  buildId?: string;
  /** From-scratch base: hide everything or show everything. */
  scratchStart?: 'hide' | 'show';
}
