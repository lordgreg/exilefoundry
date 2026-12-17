import { BUILDS, publishedBuilds } from '../../compiled-data/builds.ts';
import { buildGuidePath } from '../../core/build-urls.ts';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import type { BuildIndexEntry } from '../../core/builds/types.ts';
import type { GameId } from '../../core/games/types.ts';
import type { TierListBuild, TierListTag, UniqueRequirement } from '../../core/tier-list/tier-list.ts';
import { titleCase } from '../poe2/guide-chips.ts';

const BOSSKILLER_MIN = 8;
const HARDCORE_MIN = 7;

function tagsFor(
  ratings: BuildIndexEntry['ratings'] | undefined,
  leagueStart: boolean,
  ssf: boolean,
): TierListTag[] {
  const tags: TierListTag[] = ['endgame'];
  if (leagueStart) tags.push('league-start');
  if (ssf) tags.push('ssf');
  if ((ratings?.singleTarget ?? 0) >= BOSSKILLER_MIN) tags.push('bosskiller');
  if ((ratings?.tankiness ?? 0) >= HARDCORE_MIN) tags.push('hardcore');
  return tags;
}

/** PoE 1's index carries the SSF claim on its chip and META trade builds on their flag. */
export function poe1TierBuild(build: BuildIndexEntry): TierListBuild {
  const meta = Boolean(build.meta);
  const ssfChip = build.chips?.find((chip) => chip.kind === 'ssf');
  const mentionsRequiredUnique =
    Boolean(ssfChip?.title) && !/no required unique/i.test(ssfChip?.title ?? '');
  const uniqueRequirement: UniqueRequirement = meta
    ? 'trade'
    : mentionsRequiredUnique
      ? 'common'
      : 'none';

  return {
    id: build.id,
    game: 'poe1',
    name: build.name,
    className: build.class,
    ascendancy: titleCase(build.ascendancyId),
    mainSkill: build.mainSkill,
    summary: build.summary,
    href: buildGuidePath('poe1', build.id),
    image: `/builds/${build.id}.webp`,
    thumbnail: `/builds/thumbs/${build.id}.webp`,
    ratings: build.ratings,
    medal: build.medal,
    season: build.season?.name,
    uniqueRequirement,
    requiredUniques: [],
    tags: tagsFor(
      build.ratings,
      !meta && uniqueRequirement === 'none',
      !meta && Boolean(ssfChip),
    ),
  };
}

/** PoE 2 gear records carry unique names directly; the draft treats any authored unique as required. */
export function poe2TierBuild(guide: (typeof POE2_GUIDES)[number]): TierListBuild {
  const requiredUniques = [
    ...new Set(
      Object.values(guide.gear ?? {})
        .flat()
        .filter((item) => item.rarity === 'UNIQUE')
        .map((item) => item.base),
    ),
  ];
  const uniqueRequirement: UniqueRequirement =
    requiredUniques.length > 0 ? 'trade' : 'none';

  return {
    id: guide.id,
    game: 'poe2',
    name: guide.name,
    className: guide.className,
    ascendancy: guide.ascendancy,
    mainSkill: guide.mainSkill,
    summary: guide.summary,
    href: buildGuidePath('poe2', guide.id),
    image: `/builds/${guide.id}.webp`,
    thumbnail: `/builds/thumbs/${guide.id}.webp`,
    ratings: guide.ratings,
    season: guide.season ? titleCase(guide.season) : undefined,
    uniqueRequirement,
    requiredUniques,
    tags: tagsFor(
      guide.ratings,
      uniqueRequirement === 'none',
      uniqueRequirement === 'none',
    ),
  };
}

/** The one normalized source every tier-list design renders. */
export function tierListBuilds(game: GameId): TierListBuild[] {
  return game === 'poe2'
    ? POE2_GUIDES.map(poe2TierBuild)
    : publishedBuilds(BUILDS).map(poe1TierBuild);
}
