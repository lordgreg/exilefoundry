#!/usr/bin/env node
/**
 * Build the browser/verifier PoE 2 passive-tree geometry from GGG's official
 * `poe2-skilltree-export` data.
 *
 * The 1.0 export dropped the top-level `edges` array and moved connection
 * orbits onto each node's `connections`. This is the reviewed replacement for
 * the PoB2 tree extractor when the pin moves to 1.0; it is not yet the default.
 *
 *   node --experimental-strip-types scripts/extract-poe2-tree-official.mjs
 *   node --experimental-strip-types scripts/extract-poe2-tree-official.mjs \
 *     --source /path/to/data.json --sha256 <hash> --tag 1.0.0 --commit <sha>
 *
 * Without overrides the command reads the pinned `poe2-passive` export and
 * verifies its SHA-256. Overrides let a reviewer compile a newer upstream tag
 * before the pin is adopted; they never change the pin themselves.
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilePoe2TreeGeometryFromOfficial } from '../src/core/assets/official-tree/compile.ts';
import { requireOfficialTreeSource } from '../src/core/assets/official-tree/sources.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE = resolve(
  ROOT,
  '.cache/official-assets/sources/poe2-passive/data.json',
);
const OUTPUT = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');

function fail(message) {
  throw new Error(message);
}

function parseArgs(args) {
  const result = {
    source: DEFAULT_SOURCE,
    output: OUTPUT,
    tag: null,
    commit: null,
    gameVersion: null,
    sha256: null,
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const value = () => {
      const next = args[index + 1];
      if (next === undefined) fail(`Missing value for ${arg}`);
      index += 1;
      return next;
    };
    if (arg === '--source') result.source = resolve(value());
    else if (arg === '--output') result.output = resolve(value());
    else if (arg === '--tag') result.tag = value();
    else if (arg === '--commit') result.commit = value();
    else if (arg === '--game-version') result.gameVersion = value();
    else if (arg === '--sha256') result.sha256 = value();
    else fail(`Unknown argument: ${arg}`);
  }
  return result;
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

const args = parseArgs(process.argv.slice(2));
const pinned = requireOfficialTreeSource('poe2-passive');
const pinnedFile = pinned.sourceFiles.find((file) => file.path === pinned.dataFile)
  ?? pinned.sourceFiles[0];
if (!pinnedFile) fail('Pinned poe2-passive source has no data file hash');

const bytes = await readFile(args.source);
const digest = sha256(bytes);
const expected = args.sha256 ?? pinnedFile.sha256;
if (digest !== expected) {
  fail(
    `Official PoE 2 tree SHA-256 mismatch: expected ${expected}, got ${digest}. ` +
    'Pass --sha256 for a newer upstream export without changing the pin.',
  );
}

const source = {
  repository: pinned.repository,
  tag: args.tag ?? pinned.tag,
  commit: args.commit ?? pinned.commit,
  path: pinned.dataFile,
  sha256: digest,
  gameVersion: args.gameVersion ?? args.tag ?? pinned.patch,
};
const data = JSON.parse(bytes.toString("utf8"));
const geometry = compilePoe2TreeGeometryFromOfficial(data, source);
await writeFile(args.output, `${JSON.stringify(geometry, null, 2)}\n`);

const positioned = geometry.nodes.length - geometry.unpositionedNodes.length;
console.log(
  `Wrote ${geometry.nodes.length} PoE 2 tree nodes (${positioned} positioned, ` +
  `${geometry.unpositionedNodes.length} unpositioned; ${geometry.edges.length} edges) ` +
  `from ${source.repository} ${source.tag} (game ${source.gameVersion}).`,
);
