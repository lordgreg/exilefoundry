import { BUILDS, publishedBuilds } from '../../compiled-data/builds.ts';
import { buildGuidePath } from '../../core/build-urls.ts';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import type { BuildIndexEntry } from '../../core/builds/types.ts';
import type { GameId } from '../../core/games/types.ts';
import type { TierListBuild } from '../../core/tier-list/tier-list.ts';
import { guideChips, titleCase } from '../poe2/guide-chips.ts';

/** PoE 1's index already carries SSF, playstyle and note chips; the season is shown in the header. */
export function poe1TierBuild(build: BuildIndexEntry): TierListBuild {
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
    chips: (build.chips ?? []).filter((chip) => chip.kind !== 'season'),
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
  const chips = guideChips(guide).filter((chip) => chip.kind !== 'season');
  if (requiredUniques.length === 0) {
    chips.push({
      kind: 'ssf',
      label: 'SSF',
      title: 'No required unique; self-found gear can supply the setup.',
    });
  }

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
    chips,
  };
}

/** The one normalized source every tier-list design renders. */
export function tierListBuilds(game: GameId): TierListBuild[] {
  return game === 'poe2'
    ? POE2_GUIDES.map(poe2TierBuild)
    : publishedBuilds(BUILDS).map(poe1TierBuild);
}
