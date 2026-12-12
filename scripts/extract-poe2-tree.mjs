#!/usr/bin/env node
/**
 * Build the browser/verifier PoE 2 passive-tree geometry from GGG's official
 * `poe2-skilltree-export` data.
 *
 *   node scripts/extract-poe2-tree.mjs
 *   node scripts/extract-poe2-tree.mjs --source /path/to/data.json
 *
 * The committed `src/generated/poe2/tree-geometry.json` is the only tree input
 * used by the app and `builds:verify:poe2`; neither downloads or clones the export at
 * build time. This is a maintenance command, like the RePoE and gem extractors.
 *
 * The command reads the `poe2-passive` pin in `sources.ts`, refuses a file whose
 * SHA-256 does not match it, and records the pin in the geometry's `source`.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { writeGenerated } from './lib/write-generated.mjs';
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
  const result = { source: DEFAULT_SOURCE, output: OUTPUT };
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
    else if (arg === '-h' || arg === '--help') {
      console.log('Usage: node scripts/extract-poe2-tree.mjs [--source data.json] [--output geometry.json]');
      process.exit(0);
    } else fail(`Unknown argument: ${arg}`);
  }
  return result;
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function main() {
  const check = process.argv.includes('--check');
  const args = parseArgs(process.argv.slice(2));
  const pinned = requireOfficialTreeSource('poe2-passive');
  const pinnedFile = pinned.sourceFiles.find((file) => file.path === pinned.dataFile)
    ?? pinned.sourceFiles[0];
  if (!pinnedFile) fail('Pinned poe2-passive source has no data file hash');

  const bytes = await readFile(args.source);
  const digest = sha256(bytes);
  if (digest !== pinnedFile.sha256) {
    fail(
      `Official PoE 2 tree SHA-256 mismatch for ${args.source}: expected ` +
      `${pinnedFile.sha256} (${pinned.id} ${pinned.tag}), got ${digest}. ` +
      'Sync the pinned export instead of compiling an unpinned file.',
    );
  }

  const source = {
    repository: pinned.repository,
    tag: pinned.tag,
    commit: pinned.commit,
    path: pinned.dataFile,
    sha256: digest,
    gameVersion: pinned.patch,
  };
  const data = JSON.parse(bytes.toString('utf8'));
  const geometry = compilePoe2TreeGeometryFromOfficial(data, source);
  const status = await writeGenerated(
    args.output,
    `${JSON.stringify(geometry, null, 2)}\n`,
    { check },
  );
  if (status === 'stale') process.exitCode = 1;

  const positioned = geometry.nodes.length - geometry.unpositionedNodes.length;
  console.log(
    `Wrote ${geometry.nodes.length} PoE 2 tree nodes (${positioned} positioned, ` +
    `${geometry.unpositionedNodes.length} unpositioned; ${geometry.edges.length} edges) ` +
    `from ${source.repository} ${source.tag} (game ${source.gameVersion}) to ${args.output}`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
