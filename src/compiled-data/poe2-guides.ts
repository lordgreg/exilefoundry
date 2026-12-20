import entangleOracle from '../builds-poe2/entangle-oracle.json';
import essenceDrainLich from '../builds-poe2/essence-drain-lich.json';
import whirlingAssaultMartialArtist from '../builds-poe2/whirling-assault-martial-artist.json';
import minionArmySpiritWalker from '../builds-poe2/minion-army-spirit-walker.json';
import iceShotDeadeye from '../builds-poe2/ice-shot-deadeye-poe2.json';
import djinnDisciple from '../builds-poe2/djinn-minion-disciple-of-varashta.json';
import minionArmyInfernalist from '../builds-poe2/minion-army-infernalist.json';
import sunderTitan from '../builds-poe2/sunder-titan.json';
import arcStormweaver from '../builds-poe2/arc-stormweaver.json';
import poisonburstPathfinder from '../builds-poe2/poisonburst-arrow-pathfinder.json';
import lightningSpearAmazon from '../builds-poe2/lightning-spear-amazon.json';
import permafrostBoltWitchhunter from '../builds-poe2/permafrost-bolt-witchhunter.json';
import stormblastBoltsTactician from '../builds-poe2/stormblast-bolts-tactician.json';
import cycloneMasterAtArms from '../builds-poe2/cyclone-master-at-arms.json';
import shieldWallWarbringer from '../builds-poe2/shield-wall-warbringer.json';
import chargedSlashMasterOfArms from '../builds-poe2/charged-slash-master-of-arms.json';
import infiltratorTraps from '../builds-poe2/infiltrator-traps.json';
import orbOfStormsStormweaver from '../builds-poe2/orb-of-storms-stormweaver.json';
import ravenousSwarmInfernalist from '../builds-poe2/ravenous-swarm-infernalist.json';
import sparkStormweaver from '../builds-poe2/spark-stormweaver.json';
import assassinShroud from '../builds-poe2/assassin-shroud.json';
import heraldOfChayulaAcolyteOfChayula from '../builds-poe2/herald-of-chayula-acolyte-of-chayula.json';
import eviscerateMasterAtArms from '../builds-poe2/eviscerate-master-at-arms.json';
import gasArrowInfiltrator from '../builds-poe2/gas-arrow-infiltrator.json';
import oilGrenadeGemlingLegionnaire from '../builds-poe2/oil-grenade-gemling-legionnaire.json';
import type { StepRootId } from '../core/builds/steps.ts';
import type { BuildRatings, FunRatings } from '../core/builds/ratings.ts';
import type {
  BuildChangelogEntry,
  BuildTradeoff,
  FlaskChoice,
  GameplayVideo,
  GearItem,
  SkillGroup,
} from '../core/builds/types.ts';

/**
 * A PoE 2 ascendancy point pair, granted by a trial rather than a labyrinth.
 * `award` is the 1-4 two-point award index, not a lab number.
 */
export interface Poe2AscendancyAward {
  node: string;
  award: 1 | 2 | 3 | 4;
}

export interface Poe2GuideStep {
  /** Campaign act this checkpoint plays in, for reward scoping. */
  act?: number;
  id: string;
  level: number;
  label?: string;
  summary?: string;
  main?: string;
  gems?: SkillGroup[];
  flasks?: FlaskChoice[];
  watch?: string;
  reason?: string;
  /** The authored condition for switching the guide's main skill at this step. */
  switchWhen?: string;
  goals?: string[];
  lookFor?: { slot: string; mods: string[]; note?: string }[];
  crafting?: { slot: string; mods: string[]; note?: string }[];
  band?: string;
  trigger?: {
    from: number;
    skill?: string;
    support?: string;
    link?: number;
    jewel?: string;
    slot?: string;
    budget?: string;
  };
}

export interface Poe2GuideRoot {
  sub: Poe2GuideStep[];
}

export interface Poe2GuideSection {
  text: string;
  facts?: string[];
}

export interface Poe2GuideSections {
  summary: Poe2GuideSection;
  leveling: Poe2GuideSection;
  maps: Poe2GuideSection;
  bossing: Poe2GuideSection;
}

export interface Poe2Guide {
  schemaVersion: 1;
  game: 'poe2';
  season?: string;
  /** Temporary in-page notice while the guide is re-authored for a new patch. */
  notice?: string;
  id: string;
  name: string;
  className: string;
  ascendancy: string;
  ascendancyId?: string;
  family?: string;
  mainSkill: string;
  summary: string;
  gameplayVideos?: GameplayVideo[];
  pros?: BuildTradeoff[];
  cons?: BuildTradeoff[];
  ratings?: BuildRatings;
  /** Ten editorial 1–10 fun-factor ratings for the tier list. */
  funRatings?: FunRatings;
  tree: {
    targets: string[];
    checkpoints?: Record<string, number[]>;
    ascendancyAllocations?: Record<string, number[]>;
    attributeOverrides?: Record<string, {
      strength?: number[];
      dexterity?: number[];
      intelligence?: number[];
    }>;
  };
  gear?: Record<string, GearItem[]>;
  charms?: Record<string, GearItem[]>;
  flasks?: Partial<Record<StepRootId, FlaskChoice[]>>;
  steps: Partial<Record<StepRootId, Poe2GuideRoot>>;
  ascendancyOrder: Poe2AscendancyAward[];
  guide: Poe2GuideSections;
  /** A published Path of Building code; absent when the guide has no PoB2 export. */
  changelog?: BuildChangelogEntry[];
  updatedAt: string;
}

export const POE2_GUIDES: readonly Poe2Guide[] = [
  entangleOracle as unknown as Poe2Guide,
  essenceDrainLich as unknown as Poe2Guide,
  whirlingAssaultMartialArtist as unknown as Poe2Guide,
  minionArmySpiritWalker as unknown as Poe2Guide,
  iceShotDeadeye as unknown as Poe2Guide,
  djinnDisciple as unknown as Poe2Guide,
  minionArmyInfernalist as unknown as Poe2Guide,
  sunderTitan as unknown as Poe2Guide,
  arcStormweaver as unknown as Poe2Guide,
  poisonburstPathfinder as unknown as Poe2Guide,
  lightningSpearAmazon as unknown as Poe2Guide,
  permafrostBoltWitchhunter as unknown as Poe2Guide,
  stormblastBoltsTactician as unknown as Poe2Guide,
  cycloneMasterAtArms as unknown as Poe2Guide,
  shieldWallWarbringer as unknown as Poe2Guide,
  chargedSlashMasterOfArms as unknown as Poe2Guide,
  infiltratorTraps as unknown as Poe2Guide,
  orbOfStormsStormweaver as unknown as Poe2Guide,
  ravenousSwarmInfernalist as unknown as Poe2Guide,
  sparkStormweaver as unknown as Poe2Guide,
  assassinShroud as unknown as Poe2Guide,
  heraldOfChayulaAcolyteOfChayula as unknown as Poe2Guide,
  eviscerateMasterAtArms as unknown as Poe2Guide,
  gasArrowInfiltrator as unknown as Poe2Guide,
  oilGrenadeGemlingLegionnaire as unknown as Poe2Guide,
];

const LEGACY_POE2_GUIDE_IDS: Record<string, string> = {
  'trinity-cyclone-master-at-arms': 'cyclone-master-at-arms',
  'boneshatter-titan': 'sunder-titan',
};

export function getPoe2Guide(id: string): Poe2Guide | undefined {
  const resolved = LEGACY_POE2_GUIDE_IDS[id] ?? id;
  return POE2_GUIDES.find((guide) => guide.id === resolved);
}

export { POE2_ROOT_IDS, poe2OrderedSteps } from '../core/poe2/guide-checkpoints.ts';
import { poe2OrderedSteps, poe2CanonicalCheckpoint } from '../core/poe2/guide-checkpoints.ts';

/**
 * The tree, gear and charms the page shows for one step. PoE 2 authors a
 * checkpoint or inventory only where it changes, so later steps inherit the
 * previous authored value. The guide page and the Build Planner export both
 * read this one view so they can never disagree.
 *
 * A level-1 checkpoint is empty on purpose: a new character has no passive
 * points. With nothing allocated before it, the step previews the next
 * authored checkpoint instead, so the opening route is visible from level 1.
 */
export interface Poe2StepSnapshot {
  step: string;
  stepData: Poe2GuideStep | undefined;
  tree: number[];
  previousTree: number[];
  ascendancy: number[];
  gear: GearItem[];
  charms: GearItem[];
  flasks: FlaskChoice[];
}

export function poe2StepSnapshot(
  guide: Poe2Guide,
  step: string,
): Poe2StepSnapshot {
  const ordered = poe2OrderedSteps(guide);
  const index = ordered.findIndex((entry) => entry.id === step);
  const window = ordered.slice(0, Math.max(index + 1, 0));

  const checkpointStep = window
    .slice()
    .reverse()
    .find((entry) => guide.tree.checkpoints?.[entry.id])?.id;
  const canonical = poe2CanonicalCheckpoint(guide, step);
  const tree = canonical.tree;
  const previousCheckpoint = checkpointStep
    ? ordered
        .slice(0, ordered.findIndex((entry) => entry.id === checkpointStep))
        .reverse()
        .map((entry) => guide.tree.checkpoints?.[entry.id])
        .find(Boolean)
    : undefined;

  // Nothing allocated yet and this step's checkpoint is empty: preview the
  // next authored checkpoint so the level-1 guide and the in-game planner
  // point at the opening nodes instead of an empty tree.
  const openingCheckpoint =
    tree.length === 0 && !previousCheckpoint
      ? ordered
          .slice(index + 1)
          .map((entry) => guide.tree.checkpoints?.[entry.id])
          .find((nodes): nodes is number[] => Boolean(nodes && nodes.length > 0))
      : undefined;

  return {
    step,
    stepData: index >= 0 ? ordered[index] : undefined,
    tree: openingCheckpoint ?? tree,
    previousTree: previousCheckpoint ?? [],
    ascendancy: canonical.ascendancy,
    gear: canonical.gear,
    charms: canonical.charms,
    flasks: canonical.flasks,
  };
}
