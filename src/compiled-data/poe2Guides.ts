import grimPillars from '../builds-poe2/grim-pillars-spell-totem-oracle.json';
import type { StepRootId } from '../core/builds/steps.ts';
import type { BuildRatings } from '../core/builds/ratings.ts';
import type {
  AscendancyPoint,
  Build,
  BuildChangelogEntry,
  BuildTradeoff,
  GearItem,
  SkillGroup,
} from '../core/builds/types.ts';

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
  ascendancyOrder: AscendancyPoint[];
  guide: Poe2GuideSections;
  /** A published Path of Building code; absent while the PoE 2 verifier is paused. */
  pob?: Build['pob'];
  changelog?: BuildChangelogEntry[];
  updatedAt: string;
}

export const POE2_GUIDES: readonly Poe2Guide[] = [
  grimPillars as unknown as Poe2Guide,
];

export function getPoe2Guide(id: string): Poe2Guide | undefined {
  return POE2_GUIDES.find((guide) => guide.id === id);
}
