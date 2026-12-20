#!/usr/bin/env node
/**
 * The single schema gate for authored YAML and JSON data.
 *
 * Every preset and build file must map to a schema. The compiler scripts parse
 * the data; they do not carry their own validators.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

const files = [];
function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) walk(full);
    else files.push(full);
  }
}
for (const directory of [
  'src/presets',
  'src/builds-poe1',
  'src/builds-poe2',
]) {
  walk(resolve(ROOT, directory));
}

const readJson = (path) => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));
const readYaml = (path) => parse(readFileSync(resolve(ROOT, path), 'utf8'));
const validators = new Map();
const poe1GuidePath = /^src\/builds-poe1\/[^/]+\.json$/;
const poe2GuidePath = /^src\/builds-poe2\/[^/]+\.json$/;

function compile(key, schema, engine = ajv) {
  if (!validators.has(key)) validators.set(key, engine.compile(schema));
  return validators.get(key);
}

function fail(path, errors) {
  const detail = (errors ?? [])
    .map((error) => `${error.instancePath || '/'} ${error.message ?? ''}`)
    .join('; ');
  return `${path}: ${detail}`;
}

/**
 * One schema directory for the whole repository. The mapping is explicit so a
 * new authored file cannot silently validate against the wrong contract.
 */
function schemaFor(path) {
  const exact = {
    'src/presets/poe1/filter/group-families.yaml': 'filter-families',
    'src/presets/poe1/filter/group-ascendancies.yaml': 'filter-ascendancies',
    'src/presets/poe1/filter/global-presets.yaml': 'filter-global-presets',
    'src/presets/poe1/ascendancies.yaml': 'build-poe1-ascendancies',
    'src/presets/poe1/league.yaml': 'build-poe1-league',
    'src/presets/poe1/pantheon.yaml': 'build-poe1-pantheon',
    'src/presets/poe1/viscera.yaml': 'build-poe1-viscera',
    'src/presets/poe1/quest-rewards.yaml': 'quest-rewards',
    'src/presets/poe2/quest-rewards.yaml': 'quest-rewards',
    'src/presets/poe2/campaign-checklist.yaml': 'quest-rewards',
    'src/presets/poe1/gear/affixes.yaml': 'gear-affixes',
    'src/presets/poe1/gear/budgets.yaml': 'gear-budgets',
    'src/presets/poe1/gear/eldritch.yaml': 'gear-eldritch',
    'src/presets/poe1/gear/profiles.yaml': 'gear-profiles',
    'src/presets/poe2/ascendancies.yaml': 'build-poe2-ascendancies',
    'src/presets/poe2/league.yaml': 'build-poe2-league',
  };
  if (exact[path]) return `src/schema/${exact[path]}.schema.json`;
  if (poe1GuidePath.test(path) || poe2GuidePath.test(path)) {
    return 'src/schema/guide.schema.json';
  }
  return undefined;
}

const failures = [];
const checked = [];
let poe2PresetsValidated = false;

for (const file of files.sort()) {
  const path = relative(ROOT, file).replaceAll('\\', '/');

  if (path.startsWith('src/presets/poe2/filter/') && path.endsWith('.yaml')) {
    if (poe2PresetsValidated) continue;
    poe2PresetsValidated = true;
    const families = readYaml('src/presets/poe2/filter/group-families.yaml');
    const ascendancies = readYaml('src/presets/poe2/filter/group-ascendancies.yaml');
    const builds = readYaml('src/presets/poe2/filter/group-builds.yaml');
    const globals = readYaml('src/presets/poe2/filter/global-presets.yaml');
    const data = {
      ...globals,
      schemaVersion: globals.schemaVersion ?? families.schemaVersion,
      game: globals.game ?? families.game,
      meta: builds.meta,
      families: families.families,
      ascendancies: ascendancies.ascendancies,
    };
    const validate = compile(
      'src/schema/filter-poe2.schema.json',
      readJson('src/schema/filter-poe2.schema.json'),
    );
    checked.push('src/presets/poe2/filter/{group-*,global-presets}.yaml');
    if (!validate(data)) failures.push(fail('src/presets/poe2/filter/*.yaml', validate.errors));
    continue;
  }

  const schemaPath = schemaFor(path);
  if (!schemaPath) continue;

  let data;
  if (path.endsWith('.json')) {
    data = readJson(path);
  } else {
    data = readYaml(path);
  }
  const validate = compile(schemaPath, readJson(schemaPath));
  checked.push(path);
  if (!validate(data)) failures.push(fail(path, validate.errors));
  else if (poe1GuidePath.test(path) && data.game !== 'poe1') {
    failures.push(`${path}: game must be poe1`);
  } else if (poe2GuidePath.test(path) && data.game !== 'poe2') {
    failures.push(`${path}: game must be poe2`);
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`error: ${failure}`);
  console.error(`\n${failures.length} file(s) failed schema validation.`);
  process.exit(1);
}

console.log(`Validated ${checked.length} authored file(s) against their schemas.`);
