import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { compilePoe2PresetData } from './build-poe2-presets.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const SOURCE = resolve(ROOT, 'src/presets/poe2');

async function loadInputs() {
  const [families, ascendancies, presets, registry, review, schema] =
    await Promise.all([
      readFile(resolve(SOURCE, 'families.yaml'), 'utf8').then(parse),
      readFile(resolve(SOURCE, 'ascendancies.yaml'), 'utf8').then(parse),
      readFile(resolve(SOURCE, 'presets.yaml'), 'utf8').then(parse),
      readFile(resolve(ROOT, 'docs/poe2/filter-registry.json'), 'utf8').then(
        JSON.parse,
      ),
      readFile(resolve(ROOT, 'docs/poe2/registry-review.json'), 'utf8').then(
        JSON.parse,
      ),
      readFile(resolve(SOURCE, 'schema.json'), 'utf8').then(JSON.parse),
    ]);
  return {
    documents: { families, ascendancies, presets },
    registry,
    review,
    schema,
  };
}

test('compiled source matches the committed artifact byte-for-byte', async () => {
  const inputs = await loadInputs();
  const output = compilePoe2PresetData(
    inputs.documents,
    inputs.registry,
    inputs.review,
    inputs.schema,
  );
  const committed = await readFile(
    resolve(ROOT, 'src/generated/poe2/presets.json'),
    'utf8',
  );

  assert.equal(`${JSON.stringify(output, null, 2)}\n`, committed);
  assert.deepEqual(output.families.map(({ id }) => id), [
    'spear-shield',
    'crossbow',
    'wand-focus',
  ]);
  assert.deepEqual(output.fromScratch, {
    id: 'from-scratch',
    name: 'From Scratch',
    kind: 'from-scratch',
  });
  assert.deepEqual(output.phases.map(({ id }) => id), ['campaign', 'maps', 'endgame']);
  assert.deepEqual(output.strictness.map(({ id }) => id), [
    'soft',
    'strict',
    'uber',
  ]);
  assert.equal(output.meta, null);
  assert.equal(output.visibility.fallback, 'show');
  assert.equal(output.visibility.hideUnlisted, false);
});

test('rejects stale, broadened, or conflicting reviewed registry data', async () => {
  const stale = await loadInputs();
  stale.registry.meta.dataCommit = 'stale-commit';
  assert.throws(
    () =>
      compilePoe2PresetData(
        stale.documents,
        stale.registry,
        stale.review,
        stale.schema,
      ),
    /stale or conflicting source provenance/,
  );

  const staleReview = await loadInputs();
  staleReview.review.targetBuildId = 'older-build';
  assert.throws(
    () =>
      compilePoe2PresetData(
        staleReview.documents,
        staleReview.registry,
        staleReview.review,
        staleReview.schema,
      ),
    /Review target build or data commit does not match the pinned source/,
  );

  const broadened = await loadInputs();
  broadened.registry.classes.push('Unreviewed Class');
  assert.throws(
    () =>
      compilePoe2PresetData(
        broadened.documents,
        broadened.registry,
        broadened.review,
        broadened.schema,
      ),
    /classes do not exactly match reviewed accepted names/,
  );

  const conflicting = await loadInputs();
  conflicting.review.classes[0].name = 'Renamed Waystones';
  assert.throws(
    () =>
      compilePoe2PresetData(
        conflicting.documents,
        conflicting.registry,
        conflicting.review,
        conflicting.schema,
      ),
    /classes do not exactly match reviewed accepted names/,
  );
});

test('rejects unknown class names instead of dropping a condition', async () => {
  const { documents, registry, review, schema } = await loadInputs();
  documents.presets.visibility.priorities[0].condition.classes = [
    'Fake Currency',
  ];

  assert.throws(
    () => compilePoe2PresetData(documents, registry, review, schema),
    /unknown registry value "Fake Currency"/,
  );
});

test('rejects unknown bases and unsupported source fields', async () => {
  const inputs = await loadInputs();
  inputs.documents.presets.visibility.priorities[1].condition.baseTypes = [
    'Fake Orb',
  ];
  assert.throws(
    () =>
      compilePoe2PresetData(
        inputs.documents,
        inputs.registry,
        inputs.review,
        inputs.schema,
      ),
    /unknown registry value "Fake Orb"/,
  );

  const invalid = await loadInputs();
  invalid.documents.presets.visibility.priorities[0].condition.hide = true;
  assert.throws(
    () =>
      compilePoe2PresetData(
        invalid.documents,
        invalid.registry,
        invalid.review,
        invalid.schema,
      ),
    /must NOT have additional properties/,
  );

  const unsupported = await loadInputs();
  unsupported.documents.presets.unused = true;
  assert.throws(
    () =>
      compilePoe2PresetData(
        unsupported.documents,
        unsupported.registry,
        unsupported.review,
        unsupported.schema,
      ),
    /presets.yaml: unsupported field "unused"/,
  );
});

test('requires every phase and strictness and keeps meta disabled', async () => {
  const { documents, registry, review, schema } = await loadInputs();
  documents.presets.phases = documents.presets.phases.filter(
    ({ id }) => id !== 'endgame',
  );
  assert.throws(
    () => compilePoe2PresetData(documents, registry, review, schema),
    /\/phases/,
  );

  const mislabeled = await loadInputs();
  mislabeled.documents.presets.phases[0].name = 'Early';
  assert.throws(
    () =>
      compilePoe2PresetData(
        mislabeled.documents,
        mislabeled.registry,
        mislabeled.review,
        mislabeled.schema,
      ),
    /expected ordered options campaign \(Campaign\), maps \(Maps\), endgame \(Endgame\)/,
  );

  const reordered = await loadInputs();
  reordered.documents.presets.strictness.reverse();
  assert.throws(
    () =>
      compilePoe2PresetData(
        reordered.documents,
        reordered.registry,
        reordered.review,
        reordered.schema,
      ),
    /expected ordered options soft \(Soft\), strict \(Strict\), uber \(Uber\)/,
  );

  const invalid = await loadInputs();
  invalid.documents.presets.meta = { snapshot: 'invented' };
  assert.throws(
    () =>
      compilePoe2PresetData(
        invalid.documents,
        invalid.registry,
        invalid.review,
        invalid.schema,
      ),
    /must be null/,
  );
});

test('rejects duplicate IDs and invalid family relationships', async () => {
  const { documents, registry, review, schema } = await loadInputs();
  documents.families.families[1].id = documents.families.families[0].id;
  assert.throws(
    () => compilePoe2PresetData(documents, registry, review, schema),
    /families: duplicate id "spear-shield"/,
  );

  const invalid = await loadInputs();
  invalid.documents.ascendancies.ascendancies[0].defaultFamily = 'unknown';
  assert.throws(
    () =>
      compilePoe2PresetData(
        invalid.documents,
        invalid.registry,
        invalid.review,
        invalid.schema,
      ),
    /unknown default family "unknown"/,
  );
});
