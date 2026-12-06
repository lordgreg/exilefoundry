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

export interface SkillEntry {
  id: string;
  name: string;
  family: FamilyId;
  /** Classes that can realistically play this skill. */
  classes: CharacterClass[];
  /** Preferred ascendancies, in display order. Must belong to `classes`. */
  topAscendancies?: string[];
  /** Current measured distribution among builds, if captured. */
  ascendancyShares?: Record<string, number>;
  /** Historical curated ascendancy weights from seed data. */
  seedAscendancyShares?: Record<string, number>;
  /** Measured share of the league's builds. */
  playShare?: number;
  /** Historical seed ranking weight; never a measured popularity percentage. */
  seedWeight?: number;
  /** Capture time for the measured popularity, retained across unrelated edits. */
  playShareCapturedAt?: string;
  /** Capture time for measured ascendancy shares, retained across unrelated edits. */
  ascendancySharesCapturedAt?: string;
  /** Provenance of this entry's current class/family/ascendancy data. */
  dataProvenance: {
    kind: 'seed' | 'captured';
    capturedAt: string;
    source: string;
  };
  leveling: boolean;
  /** Skill-level overrides; the family supplies the defaults. */
  weapon?: SlotSpec;
  offhand?: SlotSpec | null;
  note?: string;
}

export interface LeagueSnapshot {
  schemaVersion: 1;
  /** Derived summary of whether entries are seed, captured, or mixed. */
  provenance: 'seed' | 'captured' | 'mixed';
  league: { id: string; name: string };
  capturedAt: string;
  source: string;
  skills: SkillEntry[];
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

export type BuildMode = 'family' | 'ascendancy' | 'meta' | 'build' | 'scratch';

export interface BuildSelection {
  mode: BuildMode;
  familyId?: FamilyId;
  ascendancyId?: string;
  leagueId?: string;
  skillId?: string;
  /** Build seed id, for `mode: "build"`. */
  buildId?: string;
  /** From-scratch base: hide everything or show everything. */
  scratchStart?: 'hide' | 'show';
}
