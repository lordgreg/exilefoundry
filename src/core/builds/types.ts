import type { CharacterClass } from '../archetypes/types.ts';
import type { BuildGuide } from './guide.ts';
import type { BuildMedal, BuildRatings, FunRatings } from './ratings.ts';
import type { Staleness } from './staleness.ts';
import type { BuildStepRoot } from './steps.ts';
import type { StepRoute, TreeAllocationDelta } from './tree-route.ts';
import type { FamilyId } from '../../compiled-data/types.ts';

/** What a build seed compiles to on the site. */
export type BuildStatus = 'draft' | 'verified' | 'stale';

/**
 * The list entry `builds.html` and the builder read. Everything here is small:
 * the detailed build lives in its own JSON file (see `Build`).
 */
/** A short catalogue badge, e.g. SSF, Minion, HC-ready. */
export interface BuildChip {
  label: string;
  kind: 'ssf' | 'defence' | 'playstyle' | 'note' | 'season';
  title?: string;
}

/** The league a guide was created for, or last updated for. */
export interface BuildSeason {
  id: string;
  name: string;
}

/** One guide update, shown at the bottom of the build page. */
export interface BuildChangelogEntry {
  /** League id the update landed in, e.g. covens. */
  season: string;
  /** Display name resolved at compile time, e.g. Covens. */
  seasonName?: string;
  /** ISO date of the update. */
  date: string;
  /** What changed, in short lines. */
  notes: string[];
}

/** The four Viscera slots on the Covens Wickerman. */
export const WICKERMAN_SLOTS = ['head', 'torso', 'upperLimb', 'lowerLimb'] as const;
export type WickermanSlot = (typeof WICKERMAN_SLOTS)[number];

/** Guide phases the Wickerman recommendations are authored for. */
export const WICKERMAN_STEPS = ['leveling', 'maps', 'bossing'] as const;
export type WickermanStepId = (typeof WICKERMAN_STEPS)[number];

/** Viscera upgrade tiers; fixed/uber items have no low/med/high band. */
export type VisceraTier = 'low' | 'med' | 'high' | 'queen' | 'fixed' | 'uber';

/** One resolved Viscera recommendation for a slot and phase. */
export interface WickermanPick {
  name: string;
  tier: VisceraTier;
  effect: string;
  source: string;
  area: string;
  note?: string;
}

export type WickermanSlots = Record<WickermanSlot, WickermanPick>;

/** The resolved Covens Wickerman section on a build page. */
export interface BuildWickerman {
  profile: string;
  steps: Record<WickermanStepId, WickermanSlots>;
}

/** A slot and the modifiers to look for at one checkpoint. */
export interface StepPlanLookFor {
  slot: string;
  mods: string[];
  note?: string;
}

/** A crafting recipe worth using at one checkpoint. */
export interface StepPlanCrafting {
  slot: string;
  mods: string[];
  note?: string;
}

/** One checkpoint's goals, gear targets and crafting advice. */
export interface StepPlan {
  goals: string[];
  lookFor: StepPlanLookFor[];
  crafting?: StepPlanCrafting[];
}

export type BuildStepPlans = Record<string, StepPlan>;

export interface BuildIndexEntry {
  id: string;
  name: string;
  class: CharacterClass;
  ascendancyId: string;
  family: FamilyId;
  mainSkill: string;
  summary: string;
  status: BuildStatus;
  /** Hash of the seed it was compiled from; changes when the seed changes. */
  seedHash: string;
  /** Differentiators for the catalogue: SSF, playstyle, defence. */
  chips?: BuildChip[];
  /** Small discovery projection derived from the compiled guide, not authored separately. */
  wizard?: { firstStepId: string; tags: string[]; tradeoff?: string };
  /** Editorial 1–10 ratings and the derived medal. */
  ratings?: BuildRatings;
  /** Ten 1–10 fun-factor ratings used by the Find my build wizard. */
  funRatings?: FunRatings;
  medal?: BuildMedal;
  /** Digest of the editorial content (ratings, guide, season); moves without the mechanics hash. */
  editorialHash?: string;
  /** The league this guide was created for, or last updated for. */
  season?: BuildSeason;
  /** A META build mirrors a current poe.ninja ladder build. */
  meta?: boolean;
  /** Checkpoint-band gear budget overrides, e.g. maps-red -> trade. */
  budgetOverrides?: Record<string, string>;
  /** First and most recent authored changelog dates, respectively. */
  createdAt?: string;
  updatedAt?: string;
  /** When Path of Building last verified this build. */
  verifiedAt?: string;
  /** Staleness / waiting state, when the build is delisted (R10). */
  stale?: Staleness;
}

/**
 * A mid-bracket gem change, e.g. Sunder from 12 until Boneshatter at 28. It is
 * editorial advice, not a snapshot checkpoint, so it stays out of `seedHash`.
 */
export interface LevelingSwap {
  /** The gem to use from `fromLevel`. */
  gem: string;
  /** Character level at which the swap becomes available. */
  fromLevel: number;
  /** Exclusive end: the level where the next skill takes over. */
  untilLevel?: number;
  /** The gem this one replaces while it is used. */
  replaces?: string;
  /**
   * What kind of gem this is. A support swap is a link change, not a new main
   * skill, so it must not become the step's lead skill. Defaults to `skill`.
   */
  kind?: 'skill' | 'support';
  note?: string;
}

export interface LevelingBracket {
  /** Level bracket upper bound; the last bracket ends at 100. */
  until: number;
  skills: string[];
  /** Gems and their slots while leveling; the guide renders this per step. */
  skillGroups?: SkillGroup[];
  flasks?: FlaskChoice[];
}

/**
 * Where a gem comes from for this build's class. `reward` is a free quest
 * reward, `vendor` is the town vendor pool that the quest opens, `siosa` is the
 * Act 3 Library vendor who stocks every gem the completed quests unlock,
 * `lilly` is the Act 6 vendor who sells the gems Siosa is too early for,
 * `divine-font` is a transfigured gem and `level` means the data names no
 * quest, so the only honest advice is the level gate.
 */
export interface GemSource {
  kind: 'reward' | 'vendor' | 'siosa' | 'lilly' | 'divine-font' | 'level';
  /** Act the quest or vendor is in; null when no quest is named. */
  act: number | null;
  /** Quest that grants the gem or opens the vendor stock. */
  quest: string | null;
}

/** Where a gem comes from for this build's class. */
export interface GemAvailability {
  /** Minimum character level to use the gem, not necessarily its selected gem level. */
  requiredLevel: number;
  /** How this class obtains the gem, and the quest that gates it. */
  source: GemSource;
  /** Gem colour from RePoE: r=strength, g=dexterity, b=intelligence, w=universal. */
  color?: 'r' | 'g' | 'b' | 'w' | null;
  /** True for a support gem; the tooltip labels its effect differently. */
  support?: boolean;
  /** Prose description from RePoE, when the gem has one. */
  description?: string | null;
  /** Display lines for what the gem does at the guide's level band. */
  effect?: string[];
  /** Mechanical tags, e.g. attack, projectile, minion, aura. */
  tags?: string[];
  /** What 20% quality buys, with RePoE's placeholders stripped. */
  qualityEffect?: string;
  qualityWorth?: 'recommended' | 'optional' | 'none';
}

export interface AscendancyPoint {
  node: string;
  /** Labyrinth that grants it, 1-4. */
  lab: number;
}

export interface UniqueRef {
  /** Shown to the reader; may be a unique item name. */
  displayName: string;
  slot: string;
  /** The base the filter highlights. A unique name is never a valid BaseType. */
  baseType: string;
  ssfSource?: string;
  /** Only equip this unique at the named checkpoint band. */
  from?: 'pinnacle';
}

export type BuildBandit = 'kill-all' | 'oak' | 'kraityn' | 'alira';

/** A weighted reason to play or avoid a build. 3 is the defining reason. */
export interface BuildTradeoff {
  text: string;
  weight: 1 | 2 | 3;
}

/**
 * A hand-curated build seed, compiled to JSON. The compiler never invents a
 * guide; it resolves the authored steps, snapshots and prose.
 */
export interface GearImplicit {
  /** Which Eldritch currency applies the implicit. */
  currency: 'ember' | 'ichor';
  mod: string;
}

export interface GearItem {
  /** PoB slot name: Weapon 1/Weapon 2 for set I main/offhand; Weapon 1 Swap/Weapon 2 Swap for set II. */
  slot: string;
  base: string;
  mods: string[];
  /** Widen the build filter for this slot to every base of the item's class. */
  filterClassWide?: boolean;
  /** Eldritch implicits, when the budget is endgame gear. */
  implicits?: GearImplicit[];
  budget: string;
  ilvl: number;
  rarity?: 'NORMAL' | 'MAGIC' | 'RARE' | 'UNIQUE';
  /** Optional unique upgrade with an authored non-unique fallback; it does not gate SSF. */
  optional?: boolean;
  /** Original unique item definition (variant/implicit metadata) retained as source evidence. */
  pobItemText?: string;
  /** Authored caveat or sourcing note shown with the item hint. */
  note?: string;
}

export interface GemLink {
  name: string;
  level: number;
  quality?: number;
  /** The gem begins a new socket link, e.g. one PoB `<Skill>` group per link. */
  linkStart?: boolean;
  /** Exact PoB variant and selected skill part, when authored. */
  variant?: string;
  skillPart?: number;
  skillPartCalcs?: number;
  /** A cap the seed imposes; the UI warns when the gem should not be levelled. */
  maxLevel?: number;
  note?: string;
}

export interface GemGroup {
  /** Exact equipped slot name, including Swap suffix for weapon set II sockets. */
  slot: string;
  gems: GemLink[];
}

/**
 * The authored snapshot a checkpoint displays: its tree, gear, gems and flasks.
 * The numeric report is gone; this is guide content, not a measured score.
 */
export interface CheckpointMeasurement {
  level: number;
  budget: string;
  gems?: GemGroup[];
  flasks?: FlaskChoice[];
  /** Exact allocated ascendancy path nodes; excludes the free ascendancy start. */
  ascendancyNodeIds?: number[];
  tree?: TreeView;
}

export interface BuildPipelineInfo {
  pobRef: string;
  treeVersion: string;
  /** Content hash of the patch facts this build was verified against. */
  patchHash?: string;
  checkedAt: string;
}

export interface SkillGroup {
  slot: string;
  /** Explicit PoE2 skill activation sets; absent when not authored. */
  weaponSets?: (1 | 2)[];
  gems: (string | { name: string; maxLevel?: number; note?: string; variant?: string; skillPart?: number; skillPartCalcs?: number })[];
}

export interface FlaskChoice {
  slot: 'life' | 'mana' | 'utility';
  name: string;
  note?: string;
}

export interface TreePoint {
  id: number;
  x: number;
  y: number;
  notable: boolean;
  name: string;
}

export interface TreeJewel {
  /** The jewel socket node in the tree view. */
  node: number;
  /** Guide label, e.g. "Jewel 1". */
  label: string;
  /** Base type, e.g. "Viridian Jewel". */
  base: string;
}

export interface TreeView {
  nodes: TreePoint[];
  edges: [number, number][];
  notables: string[];
  /** The class start node, so a test can prove a valid allocation order. */
  start?: number;
  /** Jewels this step requires, pinned to the socket that holds each one. */
  jewels?: TreeJewel[];
}

/**
 * One endgame plan, with every checkpoint as a pruned subset. A checkpoint tree
 * is therefore always a legal prefix of the tree the build ends on.
 */
export interface BuildTree {
  endgame: number[];
  checkpoints: Record<string, number[]>;
  /**
   * Which direction each step spends its points in, keyed by stable step id
   * (`docs/STEPS.md`). Derived at compile time from the ordered trees, so the page
   * can say "go this way first" without the tree's stats or full geometry.
   */
  route?: Record<string, StepRoute>;
  /** Exact node additions/refunds between snapshot steps, keyed by stable step id. */
  allocations?: Record<string, TreeAllocationDelta>;
  /** Exact allocated ascendancy path nodes by snapshot step, not the full planned route. */
  ascendancyAllocations?: Record<string, number[]>;
}

/** An external gameplay video linked from a guide's Introduction. */
export interface GameplayVideo {
  /** Public YouTube watch URL. The card links out; it is never embedded. */
  url: string;
  title: string;
  channel: string;
  /** Patch and league the creator recorded, e.g. "1.0 · Conquerors of Wraeclast". */
  patch: string;
  /** Display duration, e.g. "37:33". */
  duration?: string;
  /** Honest caveat when the video shows a similar or different variant. */
  note?: string;
  /** Date the link and metadata were manually checked (YYYY-MM-DD). */
  checkedAt: string;
}

export interface Build extends BuildIndexEntry {
  schemaVersion: 1;
  /** Optional external gameplay videos rendered as an Introduction card; multiple rotate. */
  gameplayVideos?: GameplayVideo[];
  skillGroups: SkillGroup[];
  minionCount?: number;
  /** Per-gem quest/level provenance, compiled from RePoE's gem data. */
  gemInfo?: Record<string, GemAvailability>;
  /** Per-step authored inventory snapshots, shared with the build filter profile. */
  gear?: Record<string, GearItem[]>;
  measurements?: Record<string, CheckpointMeasurement>;
  tree?: BuildTree;
  pipeline?: BuildPipelineInfo;
  pros: BuildTradeoff[];
  cons: BuildTradeoff[];
  leveling: { swaps?: LevelingSwap[]; brackets: LevelingBracket[] };
  /**
   * Guide steps as three roots of authored sub-steps.
   * Absent until a seed migrates off `leveling.brackets`.
   */
  steps?: BuildStepRoot[];
  ascendancyOrder: AscendancyPoint[];
  bandit: BuildBandit;
  pantheon: { major: string; minor: string; note?: string };
  uniques: { core: UniqueRef[]; optional: UniqueRef[] };
  flasks?: { leveling?: FlaskChoice[]; maps?: FlaskChoice[]; endgame?: FlaskChoice[] };
  /** The game patch the build was verified against. */
  patch?: string;
  /**
   * A build whose guide is about a Vaal gem from the start may show and measure
   * 20% quality before maps-red. Defaults to endgame-only quality.
   */
  gemQualityFrom?: 'leveling';
  /** Every guide update, newest first when rendered. */
  changelog?: BuildChangelogEntry[];
  /** Staleness / waiting state, when the build is delisted (R10). */
  stale?: Staleness;
  /** Legacy low-APM marker; no longer shown as a catalogue chip. */
  dad?: boolean;
  /** PoB spectre metadata ids, for a Raise Spectre build. */
  spectres?: string[];
  /** Extra PoB config inputs, e.g. frenzy charges. */
  config?: { name: string; value: string }[];
  /** Resolved, checked prose. The seed JSON is the authoring home. */
  guide?: BuildGuide;
  /** Temporary in-page notice while the guide is re-authored for a new patch. */
  notice?: string;
  /** Covens league Wickerman recommendations, resolved from the seed profile. */
  wickerman?: BuildWickerman;
  /** Per-checkpoint goals, gear targets and crafting, resolved from the seed profile. */
  stepPlans?: BuildStepPlans;
}
