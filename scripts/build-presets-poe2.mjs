#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { PIN, validateReview } from './extract-repoe-poe2.mjs';
import { writeGenerated } from './lib/write-generated.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = resolve(ROOT, 'src/presets/poe2/filter');
const REGISTRY = resolve(ROOT, 'src/core/data/poe2-registry.json');
const REVIEW = resolve(ROOT, 'src/core/data/poe2-registry-review.json');
const OUTPUT = resolve(ROOT, 'src/generated/poe2/presets.json');

const REQUIRED_PHASES = [
  { id: 'campaign', name: 'Campaign' },
  { id: 'maps', name: 'Maps' },
  { id: 'endgame', name: 'Endgame' },
];
const REQUIRED_STRICTNESS = [
  { id: 'soft', name: 'Soft' },
  { id: 'strict', name: 'Strict' },
  { id: 'uber', name: 'Uber' },
];

const readYaml = async (path) => parse(await readFile(path, 'utf8'));

function assertUniqueIds(entries, label) {
  const ids = new Set();
  for (const entry of entries) {
    if (ids.has(entry.id)) {
      throw new Error(`${label}: duplicate id "${entry.id}"`);
    }
    ids.add(entry.id);
  }
}

function assertExactKeys(document, expected, label) {
  const actual = Object.keys(document ?? {}).sort();
  const allowed = [...expected].sort();
  const unexpected = actual.filter((key) => !allowed.includes(key));
  const missing = allowed.filter((key) => !actual.includes(key));
  if (unexpected.length || missing.length) {
    throw new Error(
      `${label}: ${[
        ...unexpected.map((key) => `unsupported field "${key}"`),
        ...missing.map((key) => `missing field "${key}"`),
      ].join('; ')}`,
    );
  }
}

function assertExactOptions(entries, expected, label) {
  assertUniqueIds(entries, label);
  if (
    entries.length !== expected.length ||
    entries.some(
      (entry, index) =>
        entry.id !== expected[index].id ||
        entry.name !== expected[index].name,
    )
  ) {
    throw new Error(
      `${label}: expected ordered options ${expected
        .map(({ id, name }) => `${id} (${name})`)
        .join(', ')}`,
    );
  }
}

function validateReviewedRegistry(registry, review) {
  validateReview(review);
  assertExactKeys(
    registry.meta,
    ['targetBuildId', 'dataCommit', 'dataExport'],
    'filter-registry.json meta',
  );
  if (
    registry.meta.targetBuildId !== PIN.targetBuildId ||
    registry.meta.dataCommit !== PIN.dataCommit ||
    registry.meta.dataExport !== PIN.dataExport
  ) {
    throw new Error('filter-registry.json: stale or conflicting source provenance');
  }

  for (const [label, actual, entries] of [
    ['classes', registry.classes, review.classes],
    ['bases', registry.bases, review.bases],
  ]) {
    if (!Array.isArray(actual)) {
      throw new Error(`filter-registry.json: ${label} must be an array`);
    }
    const expected = entries.map(({ name }) => name).sort();
    const received = [...actual].sort();
    if (
      received.length !== expected.length ||
      received.some((name, index) => name !== expected[index])
    ) {
      throw new Error(
        `filter-registry.json: ${label} do not exactly match reviewed accepted names`,
      );
    }
  }
}

function assertKnownNames(values, known, label) {
  for (const value of values ?? []) {
    if (!known.has(value)) {
      throw new Error(`${label}: unknown registry value "${value}"`);
    }
  }
}

export function compilePoe2PresetData(documents, registry, review) {
  assertExactKeys(documents, ['families', 'ascendancies', 'presets'], 'sources');
  assertExactKeys(
    documents.families,
    ['schemaVersion', 'game', 'families'],
    'group-families.yaml',
  );
  assertExactKeys(
    documents.ascendancies,
    ['schemaVersion', 'game', 'ascendancies'],
    'group-ascendancies.yaml',
  );
  assertExactKeys(
    documents.presets,
    [
      'schemaVersion',
      'game',
      'fromScratch',
      'meta',
      'phases',
      'strictness',
      'visibility',
      'presentation',
    ],
    'global-presets.yaml',
  );
  for (const [label, document] of Object.entries(documents)) {
    if (document.schemaVersion !== 1 || document.game !== 'poe2') {
      throw new Error(`${label}: expected schemaVersion 1 and game poe2`);
    }
  }

  const families = documents.families.families.map((family) => ({
    id: family.id,
    name: family.name,
    summary: family.summary,
    kind: 'gear-focus',
    armourTags: family.armourTags,
    ...(family.shieldTags ? { shieldTags: family.shieldTags } : {}),
    excludedBases: family.excludedBases ?? [],
    excludedMagicBases: family.excludedMagicBases ?? [],
    excludedClasses: family.excludedClasses ?? [],
    gearFocus: {
      weaponClasses: family.weapon.itemClasses,
      ...(family.offhand ? { offhandClasses: family.offhand.itemClasses } : {}),
    },
  }));
  const ascendancies = documents.ascendancies.ascendancies.map((ascendancy) => ({
    id: ascendancy.id,
    name: ascendancy.name,
    kind: 'ascendancy',
    characterClass: ascendancy.class,
    defaultFamily: ascendancy.defaultFamily,
  }));

  const sources = {
    schemaVersion: documents.presets.schemaVersion,
    game: documents.presets.game,
    families,
    ascendancies,
    fromScratch: documents.presets.fromScratch,
    meta: documents.presets.meta,
    phases: documents.presets.phases,
    strictness: documents.presets.strictness,
    visibility: documents.presets.visibility,
    presentation: documents.presets.presentation,
  };
  validateReviewedRegistry(registry, review);
  const classes = new Set(registry.classes);
  const baseTypes = new Set(registry.bases);
  const familyIds = new Set(families.map(({ id }) => id));

  assertUniqueIds(families, 'families');
  assertUniqueIds(ascendancies, 'ascendancies');
  assertExactOptions(sources.phases, REQUIRED_PHASES, 'phases');
  assertExactOptions(sources.strictness, REQUIRED_STRICTNESS, 'strictness');
  assertUniqueIds(sources.visibility.priorities, 'visibility.priorities');

  for (const family of families) {
    assertKnownNames(
      [
        ...family.gearFocus.weaponClasses,
        ...(family.gearFocus.offhandClasses ?? []),
      ],
      classes,
      `families/${family.id}.gearFocus`,
    );
    assertKnownNames(
      family.excludedBases,
      baseTypes,
      `families/${family.id}.excludedBases`,
    );
    assertKnownNames(
      family.excludedMagicBases,
      baseTypes,
      `families/${family.id}.excludedMagicBases`,
    );
    assertKnownNames(
      family.excludedClasses,
      classes,
      `families/${family.id}.excludedClasses`,
    );
  }

  for (const ascendancy of ascendancies) {
    if (!familyIds.has(ascendancy.defaultFamily)) {
      throw new Error(
        `ascendancies/${ascendancy.id}: unknown default family "${ascendancy.defaultFamily}"`,
      );
    }
  }

  for (const priority of sources.visibility.priorities) {
    assertKnownNames(
      priority.condition?.classes,
      classes,
      `visibility/${priority.id}.condition.classes`,
    );
    assertKnownNames(
      priority.condition?.baseTypes,
      baseTypes,
      `visibility/${priority.id}.condition.baseTypes`,
    );
  }

  const data = {
    schemaVersion: sources.schemaVersion,
    game: sources.game,
    families: sources.families,
    ascendancies: sources.ascendancies,
    fromScratch: sources.fromScratch,
    meta: sources.meta,
    phases: sources.phases,
    strictness: sources.strictness,
    visibility: sources.visibility,
    presentation: sources.presentation,
  };
  const version = createHash('sha256')
    .update(JSON.stringify(data))
    .digest('hex')
    .slice(0, 12);
  return { ...data, version };
}

async function main() {
  const check = process.argv.includes('--check');
  const [families, ascendancies, builds, globals, registry, review] =
    await Promise.all([
      readYaml(resolve(SOURCE, 'group-families.yaml')),
      readYaml(resolve(SOURCE, 'group-ascendancies.yaml')),
      readYaml(resolve(SOURCE, 'group-builds.yaml')),
      readYaml(resolve(SOURCE, 'global-presets.yaml')),
      readFile(REGISTRY, 'utf8').then(JSON.parse),
      readFile(REVIEW, 'utf8').then(JSON.parse),
    ]);
  const presets = { ...globals, meta: builds.meta };

  const output = compilePoe2PresetData(
    {
      families,
      ascendancies,
      presets,
    },
    registry,
    review,
  );
  const status = await writeGenerated(OUTPUT, `${JSON.stringify(output, null, 2)}\n`, {
    check,
  });
  if (status === 'stale') process.exitCode = 1;
  console.log(
    `Compiled ${output.families.length} families, ${output.ascendancies.length} ascendancies, ${output.phases.length} phases, and ${output.strictness.length} strictness levels to src/generated/poe2/presets.json`,
  );
  console.log(`PoE 2 preset version ${output.version}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  });
}
