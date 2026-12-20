import absolutionGuardian from '../builds-poe1/absolution-guardian.json';
import essenceDrainOccultist from '../builds-poe1/essence-drain-occultist.json';
import flickerStrikeSlayer from '../builds-poe1/flicker-strike-slayer.json';
import lightningArrowDeadeye from '../builds-poe1/lightning-arrow-deadeye.json';
import metaAnimateWeaponRangedArmsNecromancer from '../builds-poe1/meta-animate-weapon-ranged-arms-necromancer.json';
import metaCycloneOfTumultSlayer from '../builds-poe1/meta-cyclone-of-tumult-slayer.json';
import metaStormBurstRepulsionHierophant from '../builds-poe1/meta-storm-burst-repulsion-hierophant.json';
import penanceBrandElementalist from '../builds-poe1/penance-brand-elementalist.json';
import poisonRangedAnimateWeaponNecromancer from '../builds-poe1/poison-ranged-animate-weapon-necromancer.json';
import righteousFireChieftain from '../builds-poe1/righteous-fire-chieftain.json';
import smiteDivineJudgementInquisitor from '../builds-poe1/smite-divine-judgement-inquisitor.json';
import spectreNecromancer from '../builds-poe1/spectre-necromancer.json';
import summonRagingSpiritNecromancer from '../builds-poe1/summon-raging-spirit-necromancer.json';
import winterOrbElementalist from '../builds-poe1/winter-orb-elementalist.json';
import type { BuildFilterProfileFile } from '../core/builds/build-filter-profile.ts';
import type { BuildIndexEntry } from '../core/builds/types.ts';
import { buildCatalogue } from '../core/builds/catalogue.ts';
import filterBuilds from '../generated/poe1/filter-builds.json';
import { enrichPoe1 } from './poe1-guide.ts';

/**
 * Accessors over the committed PoE 1 guides. The complete guides live under
 * `src/builds-poe1/` and are imported directly, mirroring PoE 2.
 */
const GUIDE_SOURCES = [
  absolutionGuardian,
  essenceDrainOccultist,
  flickerStrikeSlayer,
  lightningArrowDeadeye,
  metaAnimateWeaponRangedArmsNecromancer,
  metaCycloneOfTumultSlayer,
  metaStormBurstRepulsionHierophant,
  penanceBrandElementalist,
  poisonRangedAnimateWeaponNecromancer,
  righteousFireChieftain,
  smiteDivineJudgementInquisitor,
  spectreNecromancer,
  summonRagingSpiritNecromancer,
  winterOrbElementalist,
];

const GUIDES = GUIDE_SOURCES.map(enrichPoe1);
const catalogue = buildCatalogue(GUIDES);
const FILTER_PROFILES = new Map(
  (filterBuilds as unknown as BuildFilterProfileFile).builds.map((build) => [build.id, build]),
);

export const BUILDS = catalogue.builds;

/** The generated shared focus profile for one PoE 1 build. */
export function getBuildFilterProfile(id: string) {
  return FILTER_PROFILES.get(id);
}

/** The same publication gate for catalogue browsing and recommendations. */
export function publishedBuilds(entries: readonly BuildIndexEntry[] = BUILDS): BuildIndexEntry[] {
  return entries.filter((build) => build.status === 'verified');
}

export const BUILD_VERSION = catalogue.version;

export function getBuildEntry(id: string): BuildIndexEntry | undefined {
  return BUILDS.find((build) => build.id === id);
}

export function isBuildId(id: string | undefined): boolean {
  return typeof id === 'string' && BUILDS.some((build) => build.id === id);
}
