#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const PIN = Object.freeze({
  targetBuildId: 'unknown',
  dataCommit: '9f756c1867074254dee86eeb2b1c000653d588ba',
  dataExport: '1.0.0.2.4',
  exportedVersionSha256: '0712a71fbf4ba64aae7cc31ffd4361f5ac0320edfd6eafeb775f5a2a315c041a',
  baseItemsSha256: '8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475',
  itemClassesSha256: '6c7e99d0ea3888d9bb33a13d9ace5f98d5c06873aa71989544a7d1fda260e872',
  skillGemsSha256: '34b7419b3d46008d2f8b06f08adc1013f6afe946faf75482fba044f1a8720545',
  uniquesSha256: '145b7fc17e0c4a9615a31a9a236ed00755f635d03cd4b5d75fe37c14b2ff21c2',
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

async function fetchPinned(path, expectedHash, commit = PIN.dataCommit) {
  const response = await fetch(`${ROOT}/${commit}/${path}`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) fail(`Source request failed (${response.status}): ${path}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== expectedHash) fail(`SHA-256 mismatch for ${path}: expected ${expectedHash}, got ${digest}`);
  return bytes.toString('utf8');
}

export async function fetchPinnedJson(path, expectedHash, commit = PIN.dataCommit) {
  const text = await fetchPinned(path, expectedHash, commit);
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
