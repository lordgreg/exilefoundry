#!/usr/bin/env node
/**
 * Compiles the authored PoE 2 guide metadata into the small build list the
 * filter page renders. The browser must not import the full guides for a
 * dropdown, so only the fields the filter and compiler use are copied.
 *
 * The gear focus stays in the compiled preset families; a build only records
 * the family it belongs to.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const PRESETS = resolve(ROOT, 'src/generated/poe2/presets.json');
const OUTPUT = resolve(ROOT, 'src/generated/poe2/filter-builds.json');

const REQUIRED = ['id', 'name', 'className', 'ascendancy', 'mainSkill', 'summary', 'family'];

export function leadSentence(text) {
  const normalised = text.trim().replace(/\s+/g, ' ');
  const [first] = normalised.split(/(?<=[.!?])\s+(?=[A-Z])/);
  return first || normalised;
}

/** Builds the filter's build list from the authored guides and preset families. */
export function compileFilterBuilds(guides, families) {
  const familyIds = new Set(families.map(({ id }) => id));
  const ids = new Set();
  const builds = guides.map((guide, index) => {
    for (const key of REQUIRED) {
      if (typeof guide[key] !== 'string' || guide[key].trim() === '') {
        throw new Error(`build ${index + 1}: missing or invalid "${key}"`);
      }
    }
    if (ids.has(guide.id)) throw new Error(`duplicate build id "${guide.id}"`);
    ids.add(guide.id);
    if (!familyIds.has(guide.family)) {
      throw new Error(`build "${guide.id}": unknown family "${guide.family}"`);
    }
    return {
      id: guide.id,
      name: guide.name,
      className: guide.className,
      ascendancy: guide.ascendancy,
      mainSkill: guide.mainSkill,
      summary: leadSentence(guide.summary),
      familyId: guide.family,
    };
  });
  return { schemaVersion: 1, game: 'poe2', builds };
}

async function main() {
  const [files, presets] = await Promise.all([
    readdir(BUILDS, { withFileTypes: true }),
    readFile(PRESETS, 'utf8').then(JSON.parse),
  ]);
  const guides = await Promise.all(
    files
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort()
      .map((name) => readFile(resolve(BUILDS, name), 'utf8').then(JSON.parse)),
  );
  const output = compileFilterBuilds(guides, presets.families ?? []);
  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, `${JSON.stringify(output, null, 2)}\n`);
  console.log(`Compiled ${output.builds.length} PoE 2 filter build profiles to src/generated/poe2/filter-builds.json`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  });
}
