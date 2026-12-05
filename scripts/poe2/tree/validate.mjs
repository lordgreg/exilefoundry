#!/usr/bin/env node
// Offline PoE 2 passive-tree topology validation (issue #67 slice).
//
// This module consumes a local tree export file plus a proposed allocation and
// performs offline validation only. It never performs network access and never
// calls out to the PoB2 oracle. See docs/poe2/passive-tree-validation.md for the
// scope and explicit non-goals.

import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const moduleDir = dirname(fileURLToPath(import.meta.url));

export const contract = JSON.parse(readFileSync(join(moduleDir, 'contract.json'), 'utf8'));

export const DEFAULT_COUNTS = Object.freeze({
  classes: 8,
  nodes: 4914,
  rootEdges: 6,
});

export class TreeValidationError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'TreeValidationError';
    this.code = code;
    this.details = details;
  }
}

// Git blob object hash: "blob <byteLength>\0<sha1 hex>".
export function computeGitBlobSha1Hex(buffer) {
  const full = Buffer.concat([Buffer.from(`blob ${buffer.length}\0`, 'utf8'), buffer]);
  return createHash('sha1').update(full).digest('hex');
}

export function computeGitBlobSha1(buffer) {
  return `blob ${buffer.length}\0${computeGitBlobSha1Hex(buffer)}`;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

// Edge endpoints are the "root" pseudo-node or an existing `nodes` object key.
// Numbers are accepted where the export uses numeric ids; the canonical key is
// the string form of the node object key.
function endpointKey(value, nodes, errors, context) {
  if (value === 'root') return 'root';
  const key = typeof value === 'string' ? value : typeof value === 'number' ? String(value) : null;
  if (key === null || !isPlainObject(nodes) || !hasOwn(nodes, key)) {
    errors.push(`${context}: endpoint ${JSON.stringify(value)} is neither "root" nor a known node key`);
    return null;
  }
  return key;
}

function reachableFrom(startKey, edges, allowed) {
  const adjacency = new Map();
  const addEdge = (from, to) => {
    if (!adjacency.has(from)) adjacency.set(from, new Set());
    if (!adjacency.has(to)) adjacency.set(to, new Set());
    adjacency.get(from).add(to);
    adjacency.get(to).add(from);
  };
  for (const edge of edges) {
    if (edge.from === null || edge.to === null) continue;
    if (!allowed.has(edge.from) || !allowed.has(edge.to)) continue;
    addEdge(edge.from, edge.to);
  }
  const visited = new Set([startKey]);
  const queue = [startKey];
  while (queue.length > 0) {
    const current = queue.shift();
    const neighbours = adjacency.get(current);
    if (!neighbours) continue;
    for (const next of neighbours) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited;
}

function emptySourceView() {
  return {
    classCount: 0,
    classNames: [],
    classes: [],
    nodes: {},
    edges: [],
    startsByClassIndex: {},
    ascendancyPicksByClass: new Map(),
    rootKey: 'root',
  };
}

function normalizePobTree(tree, errors) {
  if (Array.isArray(tree.edges)) return tree;
  if (!Array.isArray(tree.classes) || !isPlainObject(tree.nodes)) return tree;
  const classIndex = new Map(tree.classes.map((entry, index) => [entry?.name, index]));
  const nodes = {};
  const edges = [];
  const starts = new Set();
  const knownNodes = new Set(Object.keys(tree.nodes));
  for (const [id, node] of Object.entries(tree.nodes)) {
    if (!isPlainObject(node)) {
      nodes[id] = node;
      continue;
    }
    const classStartIndex = [];
    for (const name of Array.isArray(node.classesStart) ? node.classesStart : []) {
      // PoB stores legacy and current class labels on each shared start node.
      // Only current classes are present in its eight-entry class table.
      if (classIndex.has(name)) classStartIndex.push(classIndex.get(name));
    }
    if (classStartIndex.length > 0) starts.add(id);
    nodes[id] = { ...node, classStartIndex };
    for (const connection of Array.isArray(node.connections) ? node.connections : []) {
      // Some pruned legacy-only nodes remain referenced by a connection in the
      // current PoB export. They are outside its `nodes` table and are not
      // allocatable by a supported class.
      if (knownNodes.has(String(connection?.id))) edges.push({ from: id, to: connection?.id });
    }
  }
  // PoB's six shared start nodes each represent the root for one or two of the
  // eight supported classes. Link the synthetic root to each unique start.
  for (const id of starts) edges.push({ from: 'root', to: id });
  return { ...tree, nodes, edges };
}

// Structural validation of a parsed tree export. Fail closed: any structural
// problem is reported and `valid` is false.
export function validateSourceStructure(tree, { source = contract.source, counts = DEFAULT_COUNTS } = {}) {
  const errors = [];
  const expectedClasses = counts?.classes ?? DEFAULT_COUNTS.classes;
  const expectedNodes = counts?.nodes ?? DEFAULT_COUNTS.nodes;
  const expectedRootEdges = counts?.rootEdges ?? DEFAULT_COUNTS.rootEdges;

  if (!isPlainObject(tree)) {
    errors.push('source: export must be a JSON object');
    return { valid: false, errors, source: emptySourceView() };
  }
  tree = normalizePobTree(tree, errors);
  for (const field of ['classes', 'nodes', 'edges', 'groups']) {
    if (!hasOwn(tree, field)) errors.push(`source: missing required top-level field "${field}"`);
  }
  if (hasOwn(tree, 'classes') && !Array.isArray(tree.classes)) errors.push('source: "classes" must be an array');
  if (hasOwn(tree, 'nodes') && !isPlainObject(tree.nodes)) errors.push('source: "nodes" must be an object');
  if (hasOwn(tree, 'edges') && !Array.isArray(tree.edges)) errors.push('source: "edges" must be an array');
  if (hasOwn(tree, 'groups') && !isPlainObject(tree.groups) && !Array.isArray(tree.groups)) errors.push('source: "groups" must be an object or array');

  let classes = null;
  if (Array.isArray(tree.classes)) {
    classes = tree.classes;
    if (classes.length !== expectedClasses) errors.push(`source: expected ${expectedClasses} classes, found ${classes.length}`);
    const seenNames = new Set();
    classes.forEach((entry, index) => {
      if (!isPlainObject(entry) || typeof entry.name !== 'string' || entry.name.length === 0) {
        errors.push(`source: class at index ${index} must have a non-empty string name`);
        return;
      }
      if (seenNames.has(entry.name)) errors.push(`source: duplicate class name "${entry.name}"`);
      seenNames.add(entry.name);
    });
  }

  let nodes = null;
  if (isPlainObject(tree.nodes)) {
    nodes = tree.nodes;
    const nodeCount = Object.keys(nodes).length;
    if (nodeCount !== expectedNodes) errors.push(`source: expected ${expectedNodes} nodes, found ${nodeCount}`);
  }

  const normalizedEdges = [];
  const rootEdgeKeys = new Set();
  const seenEdges = new Set();
  let rootEdgeCount = 0;
  if (Array.isArray(tree.edges)) {
    tree.edges.forEach((edge, index) => {
      if (!isPlainObject(edge)) {
        errors.push(`source: edge ${index} must be an object`);
        return;
      }
      const fromKey = endpointKey(edge.from, nodes, errors, `source: edge ${index} "from"`);
      const toKey = endpointKey(edge.to, nodes, errors, `source: edge ${index} "to"`);
      if (fromKey === null || toKey === null) return;
      normalizedEdges.push({ from: fromKey, to: toKey });
      const edgeKey = JSON.stringify([fromKey, toKey]);
      if (seenEdges.has(edgeKey)) {
        errors.push(`source: duplicate normalized edge "${fromKey}" -> "${toKey}"`);
      } else {
        seenEdges.add(edgeKey);
      }
      if (fromKey === 'root') {
        rootEdgeCount += 1;
        rootEdgeKeys.add(toKey);
      }
    });
    if (rootEdgeCount !== expectedRootEdges) errors.push(`source: expected ${expectedRootEdges} root edges, found ${rootEdgeCount}`);
  }

  const classCount = Array.isArray(classes) ? classes.length : 0;

  const startsByClassIndex = new Map();
  const classNames = [];
  const classEntries = [];
  const ascendancyPicksByClass = new Map();
  if (Array.isArray(classes)) {
    for (const entry of classes) {
      classNames.push(entry?.name ?? '');
      classEntries.push(entry);
      if (!Array.isArray(entry?.ascendancies)) continue;
      const picksByAscendancy = new Map();
      for (const ascendancy of entry.ascendancies) {
        const picks = new Set();
        const pairs = isPlainObject(ascendancy?.overridePairs) ? ascendancy.overridePairs : null;
        if (pairs) {
          for (const value of Object.values(pairs)) picks.add(typeof value === 'string' ? value : String(value));
        }
        picksByAscendancy.set(String(ascendancy?.id ?? ''), picks);
      }
      if (entry?.name && picksByAscendancy.size > 0) ascendancyPicksByClass.set(entry.name, picksByAscendancy);
    }
  }

  const startKeysByClassIndex = new Map();
  if (isPlainObject(nodes)) {
    for (const [key, node] of Object.entries(nodes)) {
      if (!Array.isArray(node?.classStartIndex)) continue;
      for (const value of node.classStartIndex) {
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= classCount) {
          errors.push(`source: node "${key}" has classStartIndex ${JSON.stringify(value)} outside class range [0, ${classCount})`);
          continue;
        }
        if (!startKeysByClassIndex.has(value)) startKeysByClassIndex.set(value, new Set());
        startKeysByClassIndex.get(value).add(key);
      }
    }
  }

  const resolvedStartsByClassIndex = {};
  for (let index = 0; index < classCount; index += 1) {
    const keys = startKeysByClassIndex.get(index);
    if (!keys) {
      errors.push(`source: no start node resolves for class index ${index}`);
      continue;
    }
    if (keys.size > 1) {
      errors.push(`source: class index ${index} resolves to multiple start nodes: ${[...keys].sort().join(', ')}`);
      continue;
    }
    resolvedStartsByClassIndex[index] = [...keys][0];
  }

  const sourceAllowed = new Set(['root']);
  if (isPlainObject(nodes)) for (const key of Object.keys(nodes)) sourceAllowed.add(key);
  const visited = reachableFrom('root', normalizedEdges, sourceAllowed);
  for (const [classIndex, startKey] of Object.entries(resolvedStartsByClassIndex)) {
    if (!visited.has(startKey)) errors.push(`source: start "${startKey}" for class index ${classIndex} is not root-connected`);
  }

  const sourceView = {
    classCount,
    classNames,
    classes: classEntries,
    nodes,
    edges: normalizedEdges.filter((edge) => edge.from !== null && edge.to !== null),
    startsByClassIndex: resolvedStartsByClassIndex,
    ascendancyPicksByClass,
    rootKey: 'root',
  };

  return { valid: errors.length === 0, errors, source: sourceView };
}

// Full source check: git blob SHA-1 pinning plus structural validation.
export async function validateSourceFile(path, { source = contract.source, counts = DEFAULT_COUNTS } = {}) {
  const buffer = await readFile(path);
  const sha1Hex = computeGitBlobSha1Hex(buffer);
  const sha1 = `blob ${buffer.length}\0${sha1Hex}`;
  const effectiveSource = source.blobSha1 == null ? { ...source, blobSha1: sha1Hex } : source;
  let tree = null;
  try {
    tree = JSON.parse(buffer.toString('utf8'));
  } catch (error) {
    return { valid: false, errors: [`source: file is not valid JSON: ${error.message}`], sha1 };
  }
  const result = validateSourceStructure(tree, { source, counts });
  if (source.blobSha1 != null && source.blobSha1 !== sha1Hex) {
    result.errors.push(`source: blob sha1 mismatch: expected ${source.blobSha1}, computed ${sha1Hex}`);
    result.valid = false;
  }
  return { ...result, sha1 };
}

// Offline topology validation of a proposed allocation against a validated
// source view. Validates connectivity to the class start and ascendancy
// membership only; no point budget, respec, weapon-set, progression or
// optimality checks are performed here.
export function validateAllocation(allocation, source) {
  const errors = [];
  if (!isPlainObject(allocation)) {
    return { valid: false, errors: ['allocation: proposal must be a JSON object'] };
  }

  const allocatedKeys = [];
  const allocatedSet = new Set();
  const nodes = source?.nodes;
  if (!Array.isArray(allocation.nodes)) {
    errors.push('allocation: "nodes" must be an array of node keys');
  } else if (allocation.nodes.length === 0) {
    errors.push('allocation: proposal must select at least one node');
  }
  for (const key of Array.isArray(allocation.nodes) ? allocation.nodes : []) {
    if (typeof key !== 'string') {
      errors.push(`allocation: node entries must be strings, found ${JSON.stringify(key)}`);
      continue;
    }
    if (key === source?.rootKey) {
      errors.push(`allocation: "${key}" is the tree root pseudo-node and cannot be allocated`);
      continue;
    }
    if (allocatedSet.has(key)) {
      errors.push(`allocation: duplicate allocated node "${key}"`);
      continue;
    }
    allocatedSet.add(key);
    if (!isPlainObject(nodes) || !hasOwn(nodes, key)) {
      errors.push(`allocation: allocated node "${key}" is not a known node key`);
      continue;
    }
    allocatedKeys.push(key);
  }

  const className = allocation.class;
  let startKey = null;
  let classIndex = -1;
  if (typeof className !== 'string') {
    errors.push('allocation: "class" must be a string class name');
  } else {
    classIndex = source?.classNames?.indexOf?.(className) ?? -1;
    if (classIndex < 0) errors.push(`allocation: selected class "${className}" is not in the source class table`);
  }
  if (classIndex >= 0) {
    const resolved = source?.startsByClassIndex?.[classIndex];
    if (resolved === undefined) errors.push(`allocation: no start node resolves for class index ${classIndex}`);
    else startKey = resolved;
  }

  if (classIndex >= 0 && startKey) {
    const allowed = new Set(allocatedKeys);
    allowed.add(startKey);
    const visited = reachableFrom(startKey, source.edges, allowed);
    for (const key of allocatedKeys) {
      if (!visited.has(key)) errors.push(`allocation: allocated node "${key}" is not connected to start "${startKey}" through allocated nodes`);
    }
  }

  const ascendancyId = allocation.ascendancy ?? null;
  if (typeof ascendancyId === 'string') {
    const classEntry = source?.classes?.[classIndex];
    const ascendancy = classEntry?.ascendancies?.find((entry) => entry?.id === ascendancyId || entry?.name === ascendancyId);
    if (!ascendancy) {
      errors.push(`allocation: ascendancy "${ascendancyId}" is not an ascendancy of selected class "${allocation.class}"`);
    } else {
      const canonicalId = String(ascendancy.id ?? ascendancyId);
      const canonicalName = String(ascendancy.name ?? canonicalId);
      const picksByAscendancy = source?.ascendancyPicksByClass?.get?.(allocation.class);
      const picks = picksByAscendancy?.get?.(canonicalId) ?? new Set();
      for (const key of allocatedKeys) {
        if (picks.has(key)) continue;
        let owner = source?.nodes?.[key]?.ascendancyName ?? null;
        if (picksByAscendancy) {
          for (const [ascId, pickSet] of picksByAscendancy) {
            if (pickSet.has(key)) {
              owner = ascId;
              break;
            }
          }
        }
        if (owner && owner !== canonicalId && owner !== canonicalName) {
          errors.push(`allocation: allocated node "${key}" belongs to ascendancy "${owner}", not "${canonicalId}"`);
        }
      }
    }
  } else if (allocatedKeys.length > 0) {
    const picksByAscendancy = source?.ascendancyPicksByClass?.get?.(allocation.class);
    const ascendancyPick = allocatedKeys.find((key) => {
      if (source?.nodes?.[key]?.ascendancyName) return true;
      if (!picksByAscendancy) return false;
      for (const [, pickSet] of picksByAscendancy) {
        if (pickSet.has(key)) return true;
      }
      return false;
    });
    if (ascendancyPick) {
      errors.push(`allocation: allocated node "${ascendancyPick}" is an ascendancy pick but no ascendancy was selected`);
    }
  }

  return { valid: errors.length === 0, errors };
}

// Validate a source file against the pinned contract and an allocation against
// the validated source. Offline only.
export async function validatePair(sourcePath, allocationPath, { source = contract.source, counts = DEFAULT_COUNTS } = {}) {
  const sourceResult = await validateSourceFile(sourcePath, { source, counts });
  const allocation = JSON.parse(await readFile(allocationPath, 'utf8'));
  const allocationResult = sourceResult.valid
    ? validateAllocation(allocation, sourceResult.source)
    : { valid: false, errors: sourceResult.errors };
  return { source: sourceResult, allocation: allocationResult };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [sourcePath, allocationPath] = process.argv.slice(2);
  if (!sourcePath || !allocationPath) {
    console.error('Usage: node scripts/poe2/tree/validate.mjs <source.json> <allocation.json>');
    process.exitCode = 2;
  } else {
    try {
      const result = await validatePair(sourcePath, allocationPath);
      if (result.source.valid && result.allocation.valid) {
        console.log('PoE 2 tree source and allocation are topology-valid (offline validation only).');
      } else {
        for (const error of [...result.source.errors, ...result.allocation.errors]) console.error(error);
        process.exitCode = 1;
      }
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
