import type { Build, BuildIndexEntry } from './types.ts';
import { catalogueVersionFor, editorialDigestFor } from './catalogue-digest.ts';

/** A Tanky note is only honest when the published tankiness rating earns it. */
export const TANKY_MIN = 8;

/** The fields catalogue chips read; tests may pass partial fixtures. */
export interface CatalogueChipSource {
  status?: BuildIndexEntry['status'];
  meta?: boolean;
  season?: BuildIndexEntry['season'];
  family?: string;
  name?: string;
  mainSkill?: string;
  ratings?: { tankiness?: number };
  uniques?: Build['uniques'];
}

/** The single note chip a build may carry, chosen by family/mechanic. */
function noteChipFor(build: CatalogueChipSource) {
  const tankiness = build.ratings?.tankiness ?? 0;
  if (build.family === 'bow') {
    return { label: 'Fast clear', kind: 'note', title: 'A single arrow clears packs at range.' };
  }
  if (build.family !== 'melee') return null;
  if (build.mainSkill === 'Flicker Strike') {
    return { label: 'Fast clear', kind: 'note', title: 'Flicker teleports through the pack.' };
  }
  return tankiness >= TANKY_MIN
    ? { label: 'Tanky', kind: 'note', title: 'Armour, life and ascendancy defences carry the tank.' }
    : null;
}

/**
 * Catalogue chips. SSF marks a guide verified against self-found budgets; the
 * playstyle comes from the family, with Totems layered on when the guide is
 * built around a totem skill.
 */
export function chipsFor(build: CatalogueChipSource): BuildIndexEntry['chips'] {
  const chips: NonNullable<BuildIndexEntry['chips']> = [];
  if (build.status === 'verified' && !build.meta) {
    chips.push({
      label: 'SSF',
      kind: 'ssf',
      title:
        (build.uniques?.core?.length ?? 0) > 0
          ? 'Verified against self-found budgets; the required uniques are cheap drops, not chase items.'
          : 'Verified against self-found budgets with no required unique.',
    });
  }
  if (build.season) {
    chips.push({
      label: build.season.name,
      kind: 'season',
      title: `Created for, or last updated for, the ${build.season.name} league.`,
    });
  }
  const playstyle =
    { minion: 'Minion', melee: 'Melee', bow: 'Ranged', caster: 'Caster', hybrid: 'Hybrid' }[
      build.family ?? ''
    ];
  if (playstyle) chips.push({ label: playstyle, kind: 'playstyle' });
  if (/\btotems?\b/i.test(`${build.name ?? ''} ${build.mainSkill ?? ''}`)) {
    chips.push({
      label: 'Totems',
      kind: 'playstyle',
      title: 'The damage comes from summoned totems, not from self-casting.',
    });
  }
  const note = noteChipFor(build);
  if (note) chips.push(note as NonNullable<BuildIndexEntry['chips']>[number]);
  return chips;
}

/** Small discovery projection; the wizard never downloads full guide bodies. */
export function wizardProjection(
  build: Pick<Build, 'steps' | 'gemInfo' | 'cons' | 'mainSkill'>,
): BuildIndexEntry['wizard'] {
  const firstStep = build.steps?.find((root) => root.id === 'leveling')?.sub[0];
  return firstStep ? {
    firstStepId: firstStep.id,
    tags: build.gemInfo?.[build.mainSkill]?.tags ?? [],
    ...(build.cons?.[0] ? { tradeoff: build.cons[0].text } : {}),
  } : undefined;
}

/** The catalogue projection of a complete PoE 1 build guide. */
export function buildCatalogueEntry(build: Build): BuildIndexEntry {
  const editorialHash = editorialDigestFor(build);
  const entry: BuildIndexEntry = {
    id: build.id,
    name: build.name,
    class: build.class,
    ascendancyId: build.ascendancyId,
    family: build.family,
    mainSkill: build.mainSkill,
    summary: build.summary,
    status: build.status,
    seedHash: build.seedHash,
    editorialHash,
    ...(build.changelog?.[0]?.date ? { createdAt: build.changelog[0].date } : {}),
    ...(build.changelog?.at(-1)?.date ? { updatedAt: build.changelog.at(-1)!.date } : {}),
    ...(build.pipeline?.checkedAt ? { verifiedAt: build.pipeline.checkedAt } : {}),
    ...(build.stale ? { stale: build.stale } : {}),
    ...(build.ratings ? { ratings: build.ratings } : {}),
    ...(build.funRatings ? { funRatings: build.funRatings } : {}),
    ...(build.medal ? { medal: build.medal } : {}),
    ...(build.season ? { season: build.season } : {}),
    ...(build.meta ? { meta: true } : {}),
    ...(build.budgetOverrides ? { budgetOverrides: build.budgetOverrides } : {}),
    ...(build.filter ? { filter: build.filter } : {}),
  };
  const chips = chipsFor({ ...entry, uniques: build.uniques });
  if (chips?.length) entry.chips = chips;
  const wizard = wizardProjection(build);
  if (wizard) entry.wizard = wizard;
  return entry;
}

/** The catalogue snapshot and its version, derived from the committed builds. */
export function buildCatalogue(builds: readonly Build[]): {
  version: string;
  builds: BuildIndexEntry[];
} {
  const entries = builds.map(buildCatalogueEntry);
  return {
    version: catalogueVersionFor(
      entries.map((entry) => ({
        id: entry.id,
        seedHash: entry.seedHash,
        editorialHash: entry.editorialHash ?? '',
      })),
    ),
    builds: entries,
  };
}
