import grimPillars from '../builds-poe2/grim-pillars-spell-totem-oracle.json';
import twisterGemling from '../builds-poe2/twister-gemling-legionnaire.json';
import whirlingAssaultMartialArtist from '../builds-poe2/whirling-assault-martial-artist.json';
import twisterSpiritWalker from '../builds-poe2/twister-spirit-walker-huntress.json';
import iceShotDeadeye from '../builds-poe2/ice-shot-deadeye-poe2.json';
import djinnDisciple from '../builds-poe2/djinn-minion-disciple-of-varashta.json';
import minionArmyInfernalist from '../builds-poe2/minion-army-infernalist.json';
import boneshatterTitan from '../builds-poe2/boneshatter-titan.json';
import sparkCometGemling from '../builds-poe2/spark-comet-gemling-legionnaire.json';
import arcStormweaver from '../builds-poe2/arc-stormweaver.json';
import poisonburstPathfinder from '../builds-poe2/poisonburst-arrow-pathfinder.json';
import minionArmyLich from '../builds-poe2/minion-army-lich.json';
import lightningSpearAmazon from '../builds-poe2/lightning-spear-amazon.json';
import type { StepRootId } from '../core/builds/steps.ts';
import type { BuildRatings } from '../core/builds/ratings.ts';
import type {
  Build,
  BuildChangelogEntry,
  BuildTradeoff,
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
  id: string;
  level: number;
  label?: string;
  summary?: string;
  main?: string;
  gems?: SkillGroup[];
  watch?: string;
  reason?: string;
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
  id: string;
  name: string;
  className: string;
  ascendancy: string;
  ascendancyId?: string;
  family?: string;
  mainSkill: string;
  summary: string;
  pros?: BuildTradeoff[];
  cons?: BuildTradeoff[];
  ratings?: BuildRatings;
  tree: {
    targets: string[];
    checkpoints?: Record<string, number[]>;
    ascendancyAllocations?: Record<string, number[]>;
  };
  gear?: Record<string, GearItem[]>;
  charms?: Record<string, GearItem[]>;
  steps: Partial<Record<StepRootId, Poe2GuideRoot>>;
  ascendancyOrder: Poe2AscendancyAward[];
  guide: Poe2GuideSections;
  /** A published Path of Building code; absent when the guide has no PoB2 export. */
  pob?: Build['pob'];
  changelog?: BuildChangelogEntry[];
  updatedAt: string;
}

export const POE2_GUIDES: readonly Poe2Guide[] = [
  grimPillars as unknown as Poe2Guide,
  twisterGemling as unknown as Poe2Guide,
  whirlingAssaultMartialArtist as unknown as Poe2Guide,
  twisterSpiritWalker as unknown as Poe2Guide,
  iceShotDeadeye as unknown as Poe2Guide,
  djinnDisciple as unknown as Poe2Guide,
  minionArmyInfernalist as unknown as Poe2Guide,
  boneshatterTitan as unknown as Poe2Guide,
  sparkCometGemling as unknown as Poe2Guide,
  arcStormweaver as unknown as Poe2Guide,
  poisonburstPathfinder as unknown as Poe2Guide,
  minionArmyLich as unknown as Poe2Guide,
  lightningSpearAmazon as unknown as Poe2Guide,
];

export function getPoe2Guide(id: string): Poe2Guide | undefined {
  return POE2_GUIDES.find((guide) => guide.id === id);
}
