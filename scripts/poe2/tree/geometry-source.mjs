#!/usr/bin/env node
// Builds the verifier's read-only passive-tree source view from the committed
// PoE 2 geometry artifact. The artifact is pinned by git blob hash in
// `contract.json`; verification never clones, downloads or re-exports the
// upstream PoB2 tree.

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  contract as treeContract,
  computeGitBlobSha1Hex,
  DEFAULT_COUNTS,
  validateSourceStructure,
} from './validate.mjs';

const moduleDir = dirname(fileURLToPath(import.meta.url));

export const DEFAULT_GEOMETRY_PATH = resolve(moduleDir, '../../../src/generated/poe2/tree-geometry.json');

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function sameList(actual, expected) {
  return Array.isArray(actual) && Array.isArray(expected) &&
    actual.length === expected.length && actual.every((value, index) => value === expected[index]);
}

// Rebuilds the topology input expected by `validateSourceStructure` from the
// browser geometry artifact. Geometry keeps every known `connections` entry, so
// the rebuilt graph is the same `linkedId` topology used for allocation checks.
export function buildTreeSourceFromGeometry(geometry, {
  source = treeContract.source,
  counts = treeContract.expectedCounts ?? DEFAULT_COUNTS,
  approval,
} = {}) {
  const errors = [];
  if (!isPlainObject(approval)) errors.push('approval: approved production contract is required');
  if (!isPlainObject(geometry)) {
    return { valid: false, errors: [...errors, 'geometry: expected a JSON object'], source: null };
  }

  if (geometry.game !== 'poe2') {
    errors.push(`geometry: game ${JSON.stringify(geometry.game)} is outside the approved production contract`);
  }
  if (approval && geometry.gameVersion !== approval.gameVersion) {
    errors.push(`geometry: game version ${JSON.stringify(geometry.gameVersion)} does not match approved ${JSON.stringify(approval.gameVersion)}`);
  }
  if (geometry.pobCommit !== source.commit) {
    errors.push(`geometry: PoB commit ${JSON.stringify(geometry.pobCommit)} does not match tree contract ${JSON.stringify(source.commit)}`);
  }
  if (approval && geometry.pobCommit !== approval.commit) {
    errors.push(`geometry: PoB commit ${JSON.stringify(geometry.pobCommit)} does not match approved ${JSON.stringify(approval.commit)}`);
  }
  if (geometry.sourceBlobSha1 !== source.blobSha1) {
    errors.push(`geometry: source blob ${JSON.stringify(geometry.sourceBlobSha1)} does not match tree contract ${JSON.stringify(source.blobSha1)}`);
  }
  if (!Array.isArray(geometry.classes)) {
    errors.push('geometry: "classes" must be an array');
  } else if (approval) {
    const classNames = geometry.classes.map((entry) => entry?.name);
    if (!sameList(classNames, approval.classes)) {
      errors.push('geometry: class table does not match the approved production classes');
    }
  }
  if (!Array.isArray(geometry.nodes)) {
    errors.push('geometry: "nodes" must be an array');
  } else if (geometry.nodes.length !== counts.nodes) {
    errors.push(`geometry: expected ${counts.nodes} nodes, found ${geometry.nodes.length}`);
  }

  const nodes = {};
  if (Array.isArray(geometry.nodes)) {
    for (const [index, node] of geometry.nodes.entries()) {
      if (!isPlainObject(node) || typeof node.id !== 'string' || node.id.length === 0) {
        errors.push(`geometry: node at index ${index} must have a non-empty string id`);
        continue;
      }
      if (hasOwn(nodes, node.id)) {
        errors.push(`geometry: duplicate node id "${node.id}"`);
        continue;
      }
      nodes[node.id] = {
        name: typeof node.name === 'string' ? node.name : null,
        classesStart: Array.isArray(node.classesStart) ? node.classesStart : [],
        ascendancyName: typeof node.ascendancyName === 'string' ? node.ascendancyName : null,
        notable: node.notable === true,
        connections: (Array.isArray(node.connections) ? node.connections : []).map((id) => ({ id })),
      };
    }
  }

  const structure = validateSourceStructure(
    { classes: geometry.classes, nodes, groups: {} },
    { source, counts },
  );
  return {
    valid: errors.length === 0 && structure.valid,
    errors: [...errors, ...structure.errors],
    source: structure.source,
  };
}

// Reads the committed geometry artifact, verifies its byte-level pin, then
// rebuilds and structurally validates the tree source view.
export function loadPoe2TreeSource({
  geometryPath = DEFAULT_GEOMETRY_PATH,
  contract = treeContract,
  approval,
} = {}) {
  const errors = [];
  let buffer;
  try {
    buffer = readFileSync(geometryPath);
  } catch (error) {
    return { valid: false, errors: [`geometry: cannot read ${geometryPath}: ${error.message}`], source: null };
  }

  const pin = contract?.geometry;
  const blobSha1 = computeGitBlobSha1Hex(buffer);
  if (!isPlainObject(pin) || typeof pin.blobSha1 !== 'string') {
    errors.push('geometry: tree contract is missing the committed geometry blob pin');
  } else {
    if (pin.byteLength !== buffer.length) {
      errors.push(`geometry: byte length ${buffer.length} does not match pinned ${pin.byteLength}`);
    }
    if (pin.blobSha1 !== blobSha1) {
      errors.push(`geometry: git blob sha1 ${blobSha1} does not match pinned ${pin.blobSha1}`);
    }
  }

  let geometry;
  try {
    geometry = JSON.parse(buffer.toString('utf8'));
  } catch (error) {
    return { valid: false, errors: [...errors, `geometry: file is not valid JSON: ${error.message}`], source: null };
  }

  const built = buildTreeSourceFromGeometry(geometry, {
    source: contract?.source,
    counts: contract?.expectedCounts ?? DEFAULT_COUNTS,
    approval,
  });
  return { ...built, valid: errors.length === 0 && built.valid, errors: [...errors, ...built.errors] };
}
