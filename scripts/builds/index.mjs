/**
 * The catalogue index, built from compiled build details.
 *
 * `builds:build` and the verify path both publish the index, and they must
 * produce byte-identical output from the same details. Keeping the entry shape
 * and the chips here is what stops a re-verify from leaving a stale
 * `ratingSummary`, `signOff`, medal or Boss-killer chip in the catalogue.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  catalogueVersionFor,
  editorialDigestFor,
} from '../../src/core/builds/catalogueDigest.ts';
import {
  ratingSummaryOf,
  supportsBossKiller,
} from '../../src/core/builds/ratings.ts';

const NON_BUILD_FILES = new Set(['index.json', 'calibration.json', 'pob-links.json']);

/** A Fast clear note is only honest when the published clear rating earns it. */
export const FAST_CLEAR_MIN = 9;
/** A Tanky note is only honest when the published tankiness rating earns it. */
export const TANKY_MIN = 8;

/** The catalogued detail files, in the order the index has always used. */
export function compiledBuildFiles(outDir) {
  return readdirSync(outDir)
    .filter((name) => name.endsWith('.json') && !NON_BUILD_FILES.has(name))
    .sort();
}

/** The band a measured step belongs to, or undefined for a checkpoint id. */
function stepBand(build, id) {
  return (build.steps ?? [])
    .flatMap((root) => root.sub)
    .find((entry) => entry.id === id)?.band;
}

/**
 * The single note chip a build may carry, chosen by family/mechanic and gated
 * by its published rating. A missing rating earns nothing.
 */
function noteChipFor(build) {
  const clear = build.ratings?.clear ?? 0;
  const tankiness = build.ratings?.tankiness ?? 0;
  if (build.family === 'bow') {
    return clear >= FAST_CLEAR_MIN
      ? { label: 'Fast clear', kind: 'note', title: 'A single arrow clears packs at range.' }
      : null;
  }
  if (build.family !== 'melee') return null;
  if (build.mainSkill === 'Flicker Strike') {
    return clear >= FAST_CLEAR_MIN
      ? { label: 'Fast clear', kind: 'note', title: 'Flicker teleports through the pack.' }
      : null;
  }
  return tankiness >= TANKY_MIN
    ? { label: 'Tanky', kind: 'note', title: 'Armour, life and ascendancy defences carry the tank.' }
    : null;
}

/**
 * Catalogue chips. SSF is the gate for every published build; the playstyle
 * comes from the family, with Totems layered on when the guide is built around
 * a totem skill; Boss killer only for a signed
 * non-provisional single-target record.
 *
 * The note chip follows the published ratings, not the family alone: a bow
 * build whose clear is only 8 is a good mapper, not a Fast clear build. The
 * family or mechanic still chooses the wording (bow, Flicker, melee tank), but
 * the claim needs clear >= 9 or tankiness >= 8 to appear at all.
 */
export function chipsFor(build) {
  const chips = [];
  if (build.meta) {
    chips.push({
      label: 'META',
      kind: 'meta',
      title:
        'Built from the current poe.ninja ladder. Uses the trade budget and does not claim SSF.',
    });
  }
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
      build.family
    ];
  if (playstyle) chips.push({ label: playstyle, kind: 'playstyle' });
  // The main skill gem alone does not say "totem" (Arc is still Arc), so the
  // guide name is part of the signal: "Arc Totem Hierophant".
  if (/\btotems?\b/i.test(`${build.name} ${build.mainSkill}`)) {
    chips.push({
      label: 'Totems',
      kind: 'playstyle',
      title: 'The damage comes from summoned totems, not from self-casting.',
    });
  }
  if (build.dad) {
    chips.push({
      label: 'Dad',
      kind: 'note',
      title: 'Easy to play: low-APM, forgiving and a good build to learn the league with.',
    });
  }
  // A legacy high single-target number is carried, not proven: only a signed
  // REVIEWED/VERIFIED record may advertise the build as a Boss killer.
  if (supportsBossKiller(build.ratingEvidence?.singleTarget)) {
    chips.push({
      label: 'Boss killer',
      kind: 'note',
      title: 'Single-target damage is the build’s defining strength.',
    });
  }
  const note = noteChipFor(build);
  if (note) chips.push(note);
  return chips;
}

/**
 * The index for a set of compiled builds. `editorialHash` keeps the catalogue
 * version sensitive to ratings/guide edits that no longer move `seedHash`.
 */
export function buildCatalogueIndex(builds) {
  const editorialHashById = new Map(
    builds.map((build) => [build.id, editorialDigestFor(build)]),
  );
  const version = catalogueVersionFor(
    builds.map((build) => ({
      id: build.id,
      seedHash: build.seedHash,
      editorialHash: editorialHashById.get(build.id),
    })),
  );
  return {
    version,
    builds: builds.map((build) => ({
      id: build.id,
      name: build.name,
      class: build.class,
      ascendancyId: build.ascendancyId,
      family: build.family,
      mainSkill: build.mainSkill,
      summary: build.summary,
      status: build.status,
      seedHash: build.seedHash,
      editorialHash: editorialHashById.get(build.id),
      ...(build.pipeline?.checkedAt ? { verifiedAt: build.pipeline.checkedAt } : {}),
      ...(build.stale ? { stale: build.stale } : {}),
      ...(build.ratings ? { ratings: build.ratings } : {}),
      ...(build.ratingEvidence
        ? { ratingSummary: ratingSummaryOf(build.ratingEvidence) }
        : {}),
      ...(build.medal ? { medal: build.medal } : {}),
      ...(build.season ? { season: build.season } : {}),
      ...(build.meta ? { meta: true } : {}),
      chips: chipsFor(build),
      // The catalogue page reads the index only (no per-build fetch), so each
      // measured damage travels with it; no performance verdict is published.
      ...(build.measurements
        ? {
            measuredSteps: Object.entries(build.measurements).map(([id, measurement]) => ({
              id,
              level: measurement.level,
              dps: measurement.metrics.dps,
              ...(stepBand(build, id) ? { band: stepBand(build, id) } : {}),
            })),
          }
        : {}),
      ...(build.filter ? { filter: build.filter } : {}),
    })),
  };
}

/** Read every compiled detail and write the index exactly as the compiler does. */
export function writeCatalogueIndex(outDir) {
  const files = compiledBuildFiles(outDir);
  const builds = files.map(
    (name) => JSON.parse(readFileSync(resolve(outDir, name), 'utf8')),
  );
  const index = buildCatalogueIndex(builds);
  writeFileSync(resolve(outDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  return index;
}
