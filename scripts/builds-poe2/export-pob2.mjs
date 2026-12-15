#!/usr/bin/env node
/**
 * Verify the same on-demand PoB2 generator used by the browser.
 *
 * One code carries every authored step as its own passive-tree spec, skill set
 * and item set, the same shape the PoE 1 guides use. PoB 2 has a single global
 * character level, so the code opens on the published checkpoint and each set
 * title carries its modeled level.
 *
 * Per-weapon-set persistent skill activation is not encoded: every authored
 * group is emitted for both sets. Equipment is an authored target, not a
 * measured snapshot; per-set Spirit reservations are not validated.
 *
 * The pinned headless PoB 2 import is the authority: the script asks it to load
 * the XML, then asserts that every intended passive and ascendancy node survived
 * in every step. Exact authored equipment is exported as targets, not measured snapshots.
 *
 * This step needs the pinned PoB 2 checkout and a LuaJIT with lua-utf8. It is
 * not part of `npm test` or the browser build. Use `pob:check:poe2` to verify
 * the live-generated browser code against the pinned PoB2 runtime. The pinned
 * PoB 2 sources use compound assignment (`+=`), optional chaining (`?.`) and
 * `continue`, so the LuaJIT must parse them; LuaJIT 2.1.1784580905 (the
 * upstream test image) does, older 2.1 builds do not.
 *
 * Usage:
 *   POB2_LUAJIT=/path/to/luajit POB2_LUA_CPATH=/path/to/lua/5.1 \
 *     node scripts/builds-poe2/export-pob2.mjs
 *   ... --check
 *   ... --refresh-metadata (only when refreshing the pinned metadata)
 *   ... --guide src/builds-poe2/arc-stormweaver.json
 *   ... --source /path/to/PathOfBuilding-PoE2
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import { generatePob2, compactPob2Metadata } from '../../src/core/poe2/pob2-export.mjs';
export { buildSkillGroups } from '../../src/core/poe2/pob2-serializer.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BUILDS = resolve(ROOT, 'src/builds-poe2');
const HELPER = resolve(ROOT, 'scripts/builds-poe2/pob2-export.lua');
// The runtime pin may advance only after validating frozen authored checkpoints.
const METADATA = join(ROOT, 'src/generated/poe2/pob2-metadata.json');
// Reviewed importer differences for this pin. Never silently accept new losses.
const KNOWN_IMPORT_DIFFERENCES = JSON.parse(readFileSync(join(ROOT, 'src/generated/poe2/pob2-known-import-differences.json'), 'utf8'));

function parseArgs(args) {
  const result = { check: false, refreshMetadata: false, guide: null, source: null, luajit: null, luaCpath: null };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--check') result.check = true;
    else if (arg === '--refresh-metadata') result.refreshMetadata = true;
    else if (arg === '--guide') result.guide = args[++index] ?? null;
    else if (arg === '--source') result.source = args[++index] ?? null;
    else if (arg === '--luajit') result.luajit = args[++index] ?? null;
    else if (arg === '--lua-cpath') result.luaCpath = args[++index] ?? null;
    else throw new Error(`unknown argument "${arg}"`);
  }
  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const source = resolve(args.source ?? process.env.POB2_SOURCE ?? join(ROOT, '.cache/poe2-spike/upstream'));
  const sourceSrc = join(source, 'src');
  const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: source, encoding: 'utf8' }).trim();
  const pin = JSON.parse(readFileSync(METADATA, 'utf8'));
  const git = (...args) => execFileSync('git', args, { cwd: source, encoding: 'utf8' }).trim();
  if (sourceCommit !== pin.commit || git('rev-parse', pin.ref + '^{commit}') !== sourceCommit || git('status', '--porcelain', '--untracked-files=no')) throw new Error('PoB2 source does not match clean pinned tag and commit');
  const luajit = args.luajit ?? process.env.POB2_LUAJIT ?? 'luajit';
  const luaCpath = args.luaCpath ?? process.env.POB2_LUA_CPATH ?? '';
  for (const file of ['HeadlessWrapper.lua', 'Data/Gems.lua']) {
    try {
      readFileSync(join(sourceSrc, file));
    } catch {
      throw new Error(
        `PoB 2 source not found at ${source} (missing ${file}). ` +
          `Check out the pinned ${pin.ref} tree at .cache/poe2-spike/upstream or pass --source.`,
      );
    }
  }

  const env = {
    PATH: process.env.PATH,
    LUA_PATH: './?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua',
    ...(luaCpath ? { LUA_CPATH: `${luaCpath.replace(/\/$/, '')}/?.so` } : {}),
  };
  const runLua = (mode, ...extra) => {
    const output = execFileSync(luajit, [HELPER, mode, ...extra], {
      cwd: sourceSrc,
      env,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      timeout: 180_000,
    });
    const line = output.split('\n').find((entry) => entry.startsWith('POBJSON '));
    if (!line) throw new Error(`PoB 2 helper returned no result for ${mode}`);
    return JSON.parse(line.slice('POBJSON '.length));
  };

  const tree = runLua('tree');
  const gems = runLua('gems');
  const metadata = JSON.stringify(compactPob2Metadata(tree, gems), null, 0) + '\n';
  if (args.refreshMetadata) { writeFileSync(METADATA, metadata); console.log('Refreshed pinned PoB2 metadata'); return; }
  if (readFileSync(METADATA, 'utf8') !== metadata) throw new Error('Pinned PoB2 metadata drift; refresh explicitly');
  const workDir = join(ROOT, '.cache/poe2-spike');
  mkdirSync(workDir, { recursive: true });
  const paths = args.guide
    ? [resolve(ROOT, args.guide)]
    : readdirSync(BUILDS)
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map((name) => join(BUILDS, name));

  for (const path of paths) {
    const guide = JSON.parse(readFileSync(path, 'utf8'));
    const { xml, built, activeIndex, steps, code } = await generatePob2(guide);

    // The pinned importer is the oracle: every step's intended nodes and gems
    // must survive, and the code must open on the published checkpoint.
    const verifyPath = join(workDir, `verify-${guide.id}.xml`);
    writeFileSync(verifyPath, xml);
    const state = runLua('verify', verifyPath);
    if (state.class !== guide.className || state.level !== built[activeIndex].step.level) {
      throw new Error(
        `${guide.id}: PoB 2 loaded ${state.class}/${state.level}, expected ${guide.className}/${built[activeIndex].step.level}`,
      );
    }
    if (state.specs.length !== steps.length || state.skillSets.length !== steps.length || state.itemSets.length !== steps.length) {
      throw new Error(
        `${guide.id}: PoB 2 loaded ${state.specs.length} specs and ${state.skillSets.length} skill sets for ${steps.length} steps`,
      );
    }
    if (state.activeSpec !== activeIndex + 1 || state.activeSkillSet !== activeIndex + 1 || state.activeItemSet !== activeIndex + 1) {
      throw new Error(`${guide.id}: PoB 2 did not open on the published checkpoint`);
    }
    for (const [index, entry] of built.entries()) {
      for (const [slot, base] of Object.entries(entry.items)) {
        if (state.itemSets[index].slots[slot] !== base) throw new Error(
          `${guide.id} ${entry.step.id}: item ${slot} ${base} failed import (got ${state.itemSets[index].slots[slot]})`);
      }
      const specNodes = new Set(state.specs[index].nodes.map(String));
      const missing = entry.nodes.filter((id) => !specNodes.has(String(id)));
      const extra = state.specs[index].nodes.filter((id) => !entry.nodes.includes(id) && !['ClassStart', 'AscendClassStart', 'OnlyImage'].includes(tree.nodes[String(id)]?.type));
      if (extra.length) throw new Error(`${guide.id} ${entry.step.id}: unexpected nodes ${extra.join(', ')}`);
      const knownMissing = (KNOWN_IMPORT_DIFFERENCES[guide.id]?.[entry.step.id] ?? []).filter(id => entry.nodes.includes(id));
      if (JSON.stringify(missing) !== JSON.stringify(knownMissing)) {
        throw new Error(`${guide.id} ${entry.step.id}: unexpected importer difference; expected [${knownMissing}], got [${missing}]`);
      }
      if (missing.length > 0) {
        const warning = `Pinned PoB2 importer dropped authored node IDs: ${missing.join(', ')}. The code preserves the official guide allocations; PoB2 may show fewer points.`;

        console.warn(`${guide.id} ${entry.step.id}: ${warning}`);
      }
      if (state.skillSets[index].groups.length === 0) {
        throw new Error(`${guide.id} ${entry.step.id}: PoB 2 loaded no gem groups`);
      }
    }

    const roundTripPath = join(workDir, `verify-${guide.id}-code.xml`);
    writeFileSync(roundTripPath, inflateSync(Buffer.from(code, 'base64url')).toString('utf8'));
    const roundTrip = runLua('verify', roundTripPath);
    if (
      roundTrip.class !== guide.className ||
      roundTrip.level !== built[activeIndex].step.level ||
      JSON.stringify(roundTrip) !== JSON.stringify(state)
    ) {
      throw new Error(`${guide.id}: the encoded code does not round-trip`);
    }

    console.log(`${guide.id}: verified ${steps.length} live-generated steps (${(code.length / 1024).toFixed(1)} KB)`);

  }

}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
