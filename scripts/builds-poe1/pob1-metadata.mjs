#!/usr/bin/env node
/** Refresh compact browser PoB metadata from an already-present pinned checkout.
 * Usage: node scripts/builds-poe1/pob1-metadata.mjs <PoB1 checkout> <LuaJIT> [--check]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const path = dirname(fileURLToPath(import.meta.url));
const root = resolve(path, '../..');
const [checkout, lua, ...flags] = process.argv.slice(2);
if (!checkout || !lua) throw new Error('Provide a pinned PoB checkout path and LuaJIT binary.');
const { treeVersion } = JSON.parse(readFileSync(resolve(root, 'src/generated/poe1/patch-facts.json'), 'utf8'));
const { ref, commit: expectedCommit } = JSON.parse(readFileSync(resolve(root, 'src/core/builds/pob1-metadata.json'), 'utf8'));
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], {encoding: 'utf8'}).trim();
const commit = git('rev-parse', 'HEAD');
if (commit !== expectedCommit || git('rev-parse', ref + '^{commit}') !== commit) throw new Error(`PoB checkout must be cleanly pinned to ${ref}`);
if (git('status', '--porcelain', '--untracked-files=no')) throw new Error('PoB checkout has local tracked modifications.');
const tsv = execFileSync(lua, [resolve(path, 'pob1-metadata.lua'), resolve(checkout), treeVersion], {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024});
const gems = new Map(), ascendancies = [], ascendancyStarts = new Map(), classStarts = new Map();
for (const line of tsv.trim().split('\n')) {
  const [type, ...parts] = line.split('\t');
  if (type === 'gem') {
    const [name, key, gemId, variantId, skillId, color] = parts;
    if (!gems.has(name)) gems.set(name, []);
    gems.get(name).push({gemId, variantId, skillId, support: key.includes('SupportGem') || key.includes('SkillGemSupport'), color});
  } else if (type === 'asc') ascendancies.push(parts);
  else if (type === 'ascstart') ascendancyStarts.set(parts[0], Number(parts[1]));
  else if (type === 'classstart') classStarts.set(Number(parts[0]), Number(parts[1]));
}
const classes = {};
for (const [name, id, display, internal, ai] of ascendancies) {
  const classId = Number(id);
  classes[name] ??= {classId, start: classStarts.get(classId), ascendancies: {}};
  classes[name].ascendancies[display.toLowerCase()] = {
    name: display, ascendClassId: Number(ai), start: ascendancyStarts.get(internal) ?? ascendancyStarts.get(display),
  };
}
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const sort = (value) => Array.isArray(value) ? value.map(sort) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort(cmp).map((key) => [key, sort(value[key])]))
  : value;
const data = {ref, commit, treeVersion, classes, gems: Object.fromEntries([...gems.entries()].map(([key, values]) => [key, values.sort((a,b) => cmp(a.gemId,b.gemId))]))};
const json = JSON.stringify(sort(data)) + '\n';
const output = resolve(root, 'src/core/builds/pob1-metadata.json');
if (flags.includes('--check')) {
  if (readFileSync(output, 'utf8') !== json) throw new Error('PoB1 metadata out of date');
} else writeFileSync(output, json);
console.log(`${ref} ${commit}: ${gems.size} gem names, ${Object.keys(classes).length} classes`);
