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

const failures = [];
const checked = [];
let poe2PresetsValidated = false;

for (const file of files.sort()) {
  const path = relative(ROOT, file).replaceAll('\\', '/');
  const name = path.slice(path.lastIndexOf('/') + 1);

  if (path.startsWith('src/presets/poe2/') && path.endsWith('.yaml')) {
    if (poe2PresetsValidated) continue;
    poe2PresetsValidated = true;
    const families = readYaml('src/presets/poe2/families.yaml');
    const ascendancies = readYaml('src/presets/poe2/ascendancies.yaml');
    const presets = readYaml('src/presets/poe2/presets.yaml');
    const data = {
      ...presets,
      schemaVersion: presets.schemaVersion ?? families.schemaVersion,
      game: presets.game ?? families.game,
      families: families.families,
      ascendancies: ascendancies.ascendancies,
    };
    const validate = compile(
      'src/presets/poe2/schema.json',
      readJson('src/presets/poe2/schema.json'),
    );
    checked.push('src/presets/poe2/{families,ascendancies,presets}.yaml');
    if (!validate(data)) failures.push(fail('src/presets/poe2/*.yaml', validate.errors));
    continue;
  }

  let schemaPath;
  if (path === 'src/presets/families.yaml') {
    schemaPath = 'src/presets/schema/families.schema.json';
  } else if (path === 'src/presets/ascendancies.yaml') {
    schemaPath = 'src/presets/schema/ascendancies.schema.json';
  } else if (path === 'src/presets/leagues/index.yaml') {
    schemaPath = 'src/presets/schema/leagues-index.schema.json';
  } else if (path.startsWith('src/presets/leagues/') && path.endsWith('.yaml')) {
    schemaPath = 'src/presets/schema/league.schema.json';
  } else if (path === 'src/presets/economy-overrides.yaml') {
    schemaPath = 'src/presets/schema/economy-overrides.schema.json';
  } else if (/^src\/builds-poe1\/[^/]+\.yaml$/.test(path)) {
    schemaPath = 'src/presets/schema/build.schema.json';
  } else if (path.startsWith('src/builds-poe1/config/') && path.endsWith('.yaml')) {
    schemaPath = `src/builds-poe1/config/schema/${name.replace(/\.yaml$/, '.schema.json')}`;
  } else if (path.startsWith('src/builds-poe1/gear/') && path.endsWith('.yaml')) {
    schemaPath = `src/builds-poe1/gear/schema/${name.replace(/\.yaml$/, '.schema.json')}`;
  } else if (path.startsWith('src/builds-poe2/config/') && path.endsWith('.yaml')) {
    schemaPath = `src/builds-poe2/config/schema/${name.replace(/\.yaml$/, '.schema.json')}`;
  } else {
    continue;
  }

  let data;
  if (path.endsWith('.json')) {
    data = readJson(path);
  } else {
    data = readYaml(path);
  }
  const validate = compile(schemaPath, readJson(schemaPath));
  checked.push(path);
  if (!validate(data)) failures.push(fail(path, validate.errors));
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`error: ${failure}`);
  console.error(`\n${failures.length} file(s) failed schema validation.`);
  process.exit(1);
}

console.log(`Validated ${checked.length} authored file(s) against their schemas.`);
