#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const PIN = Object.freeze({
  targetBuildId: '26744644',
  dataCommit: '4eb0262760c83dde068921479bfa689bb9d576cd',
  dataExport: '0.5.5.10',
  exportedVersionSha256: 'c8f922560a533da099d93a29278d504f3506c95d3542272b9f2e4995b325bc52',
  baseItemsSha256: 'da8c113624dde7c494e853a8d538a09aab4daa343434829b39f907e14f0d83a8',
  itemClassesSha256: 'c235f54b1801a84bc03c121072d2003615b8efd40be423cf498c9b6965d35d60',
  skillGemsSha256: '48b1c8fc2650d44ff73e58c85beb932fec72b71666fc63e1e90797257b740ca2',
  uniquesSha256: '5c303e991763d4f89c7e41306561c1eb02bb55d79ebe0c26f43520906f9c059b',
});

const ROOT = 'https://raw.githubusercontent.com/repoe-fork/poe2';
const REVIEW_PATH = new URL('../src/core/data/poe2-registry-review.json', import.meta.url);
const SOURCE_PATHS = {
  baseItems: 'data/base_items.json',
  itemClasses: 'data/item_classes.json',
};

function fail(message) {
  throw new Error(message);
}
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const meta = {
  targetBuildId: PIN.targetBuildId,
  dataCommit: PIN.dataCommit,
  dataExport: PIN.dataExport,
};

function assertUniqueRows(rows, label) {
  const ids = new Set();
  const names = new Set();
  for (const [index, row] of rows.entries()) {
    if (!isRecord(row) || typeof row.name !== 'string' || !row.name.trim()) {
      fail(`${label}[${index}] must have a non-empty name`);
    }
    if (row.name !== row.name.trim() || !/^[\x20-\x7e]+$/.test(row.name) || row.name.includes('"')) {
      fail(`${label}[${index}] must have an exact ASCII filter name without quotes`);
    }
    if (names.has(row.name)) fail(`Duplicate ${label} name "${row.name}"`);
    names.add(row.name);
    if (row.sourceId !== null) {
      if (typeof row.sourceId !== 'string' || !row.sourceId.trim()) {
        fail(`${label}[${index}].sourceId must be a non-empty string or null`);
      }
      if (ids.has(row.sourceId)) fail(`Duplicate ${label} sourceId "${row.sourceId}"`);
      ids.add(row.sourceId);
    }
    if (row.probe !== null &&
        (typeof row.probe !== 'string' || !/^[a-z0-9-]+$/.test(row.probe))) {
      fail(`${label}[${index}].probe must be a lowercase slug or null`);
    }
    if (row.clientLoad === 'accepted' && row.probe === null) {
      fail(`${label}[${index}] needs a probe when clientLoad is "accepted"`);
    }
    if (!['accepted', 'not-tested'].includes(row.clientLoad)) {
      fail(`${label}[${index}].clientLoad must be "accepted" or "not-tested"`);
    }
    if (!['matched', 'not-tested'].includes(row.clientMatch)) {
      fail(`${label}[${index}].clientMatch must be "matched" or "not-tested"`);
    }
  }
}

export function validateReview(review) {
  if (!isRecord(review)) fail('Review must be an object');
  if (review.targetBuildId !== PIN.targetBuildId || review.dataCommit !== PIN.dataCommit) {
    fail('Review target build or data commit does not match the pinned source');
  }
  for (const key of ['classes', 'bases', 'removedClasses', 'removedBases']) {
    if (!Array.isArray(review[key])) fail(`Review ${key} must be an array`);
  }
  assertUniqueRows(review.classes, 'classes');
  assertUniqueRows(review.bases, 'bases');
  for (const [key, entries] of Object.entries({
    removedClasses: review.removedClasses,
    removedBases: review.removedBases,
  })) {
    const seen = new Set();
    for (const [index, entry] of entries.entries()) {
      if (!isRecord(entry) || typeof entry.name !== 'string' || !entry.name.trim()
        || typeof entry.probe !== 'string' || !entry.probe.trim()) {
        fail(`${key}[${index}] must have a non-empty name and client probe evidence`);
      }
      if (seen.has(entry.name)) fail(`Duplicate ${key} entry "${entry.name}"`);
      seen.add(entry.name);
    }
  }
  for (const [label, entries, removals] of [
    ['Class', review.classes, review.removedClasses],
    ['Base', review.bases, review.removedBases],
  ]) {
    const removedNames = new Set(removals.map(({ name }) => name));
    for (const { name } of entries) {
      if (removedNames.has(name)) fail(`${label} "${name}" is both included and removed`);
    }
  }
}

function rowsFrom(value, label) {
  if (!isRecord(value)) fail(`${label} source must be a JSON object`);
  return value;
}

function findSourceRecord(table, id, label) {
  if (!Object.hasOwn(table, id)) fail(`${label} source ID "${id}" is missing`);
  return table[id];
}

export function buildRegistry({ review, baseItems, itemClasses }) {
  validateReview(review);
  const bases = rowsFrom(baseItems, 'base_items');
  const classes = rowsFrom(itemClasses, 'item_classes');
  for (const entry of review.classes) {
    if (entry.sourceId !== null) {
      const sourceName = findSourceRecord(classes, entry.sourceId, 'item_classes')?.name;
      if (sourceName !== entry.name) fail(`Class "${entry.name}" does not match source ID "${entry.sourceId}" (source name: ${String(sourceName)})`);
    }
  }
  for (const entry of review.bases) {
    if (entry.sourceId !== null) {
      const source = findSourceRecord(bases, entry.sourceId, 'base_items');
      const sourceName = source?.name;
      if (sourceName !== entry.name) fail(`Base "${entry.name}" does not match source ID "${entry.sourceId}" (source name: ${String(sourceName)})`);
    }
  }
  return {
    meta,
    classes: review.classes.map(({ name }) => name).sort(),
    bases: review.bases.map(({ name }) => name).sort(),
  };
}

export function maintenanceCatalogue({ baseItems, itemClasses }) {
  const project = (table, kind) => Object.entries(rowsFrom(table, kind))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, row]) => {
      if (!isRecord(row)) fail(`${kind} row "${id}" must be an object`);
      const result = { id, name: row.name };
      const fields = kind === 'base_items'
        ? ['item_class', 'release_state', 'drop_level', 'tags']
        : ['category', 'category_id'];
      for (const field of fields) {
        if (Object.hasOwn(row, field)) result[field] = row[field];
      }
      if (typeof result.name !== 'string') fail(`${kind} row "${id}" has no name field`);
      return result;
    });
  return {
    meta,
    itemClasses: project(itemClasses, 'item_classes'),
    baseItems: project(baseItems, 'base_items'),
  };
}

async function fetchPinned(path, expectedHash) {
  const response = await fetch(`${ROOT}/${PIN.dataCommit}/${path}`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) fail(`Source request failed (${response.status}): ${path}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== expectedHash) fail(`SHA-256 mismatch for ${path}: expected ${expectedHash}, got ${digest}`);
  return bytes.toString('utf8');
}

export async function fetchPinnedJson(path, expectedHash) {
  const text = await fetchPinned(path, expectedHash);
  try { return JSON.parse(text); }
  catch { fail(`Invalid JSON source: ${path}`); }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--maintenance')) {
    fail('Usage: extract-repoe-poe2.mjs [--maintenance]');
  }
  const [baseItems, itemClasses, version] = await Promise.all([
    fetchPinnedJson(SOURCE_PATHS.baseItems, PIN.baseItemsSha256),
    fetchPinnedJson(SOURCE_PATHS.itemClasses, PIN.itemClassesSha256),
    fetchPinned('exported-version.txt', PIN.exportedVersionSha256),
  ]);
  if (version.trim() !== PIN.dataExport) fail(`Unexpected RePoE export version: ${version.trim()}`);
  const result = args.includes('--maintenance')
    ? maintenanceCatalogue({ baseItems, itemClasses })
    : buildRegistry({
        review: JSON.parse(await readFile(REVIEW_PATH, 'utf8')),
        baseItems,
        itemClasses,
      });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
