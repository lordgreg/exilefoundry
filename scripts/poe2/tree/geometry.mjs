#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSourceFile } from './validate.mjs';
import { contract } from './validate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SOURCE = resolve(process.env.POB2_SOURCE ?? resolve(ROOT, '.cache/poe2-spike/upstream'), contract.source.path);
const OUTPUT = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');

// PoB's PassiveTree.lua indexes `groups`, `orbitRadii` and
// `orbitAnglesByOrbit` with 1-based Lua tables (`groups[node.group]`,
// `orbitRadii[node.orbit + 1]`). The same JSON arrays are 0-based in JS, so a
// node's 1-based `group` resolves to `groups[group - 1]`; `orbit` and
// `orbitIndex` already map to their JS arrays directly.
function resolveGroup(tree, source) {
  const index = source?.group;
  if (!Number.isInteger(index) || index < 1 || index > tree.groups.length) return null;
  const group = tree.groups[index - 1];
  if (!group || !Number.isFinite(group.x) || !Number.isFinite(group.y)) return null;
  return group;
}

// PoB classifies a node in this order (PassiveTree.lua), and later checks use
// the derived type rather than the raw `isOnlyImage` flag.
function nodeType(source) {
  if (source?.classesStart != null) return 'ClassStart';
  if (source?.isAscendancyStart) return 'AscendClassStart';
  if (source?.isOnlyImage) return 'OnlyImage';
  return 'Passive';
}

// PoB skips a connector when either endpoint is missing or an OnlyImage node,
// when it is a self-loop, or when the endpoints cross ascendancies or include a
// class start (PassiveTree.lua:287-313). Everything else is a renderable edge,
// including connections between different node groups.
function isRenderableConnection(id, source, otherId, other) {
  if (!other) return false;
  if (nodeType(source) === 'OnlyImage' || nodeType(other) === 'OnlyImage') return false;
  if (String(id) === String(otherId)) return false;
  if ((source.ascendancyName ?? null) !== (other.ascendancyName ?? null)) return false;
  if (source.classesStart != null || other.classesStart != null) return false;
  return true;
}

function orderedNodeEntries(nodes) {
  return Object.entries(nodes).sort(([a], [b]) => {
    const numeric = Number(a) - Number(b);
    return Number.isNaN(numeric) ? String(a).localeCompare(String(b)) : numeric;
  });
}

export function compilePoe2TreeGeometry(tree, sourceBlobSha1 = null) {
  if (!Array.isArray(tree?.classes) || !Array.isArray(tree?.groups) ||
      !Array.isArray(tree?.constants?.orbitRadii) ||
      !Array.isArray(tree?.constants?.orbitAnglesByOrbit) ||
      !tree.nodes || typeof tree.nodes !== 'object') {
    throw new Error('PoB tree source is missing geometry fields');
  }
  const scaleImage = tree.scaleImage ?? 1;
  if (!Number.isFinite(scaleImage) || scaleImage <= 0) {
    throw new Error('PoB tree source has an invalid scaleImage');
  }

  const nodes = [];
  const edges = new Map();
  const topologyEdges = new Map();
  const unpositionedNodes = [];
  for (const [id, source] of orderedNodeEntries(tree.nodes)) {
    const group = resolveGroup(tree, source);
    const orbit = source.orbit;
    const angle = tree.constants.orbitAnglesByOrbit[orbit]?.[source.orbitIndex];
    const radius = tree.constants.orbitRadii[orbit] * scaleImage;
    const positioned = group !== null && Number.isFinite(angle) && Number.isFinite(radius);
    if (!positioned) unpositionedNodes.push({ id, name: source.name ?? '' });
    nodes.push({
      id,
      x: positioned ? group.x * scaleImage + Math.sin(angle) * radius : null,
      y: positioned ? group.y * scaleImage - Math.cos(angle) * radius : null,
      name: source.name ?? '',
      stats: Array.isArray(source.stats) ? source.stats : [],
      classesStart: Array.isArray(source.classesStart) ? source.classesStart : [],
      ascendancyName: source.ascendancyName ?? null,
      notable: source.isNotable === true,
      keystone: source.isKeystone === true,
      group: source.group ?? null,
      orbit: source.orbit ?? null,
      orbitIndex: source.orbitIndex ?? null,
      onlyImage: nodeType(source) === 'OnlyImage',
      connections: (source.connections ?? []).map((edge) => String(edge.id))
        .filter((other) => Object.hasOwn(tree.nodes, other)).sort(),
    });
    for (const connection of source.connections ?? []) {
      const otherId = String(connection.id);
      const other = tree.nodes[otherId];
      if (!other) continue;
      if (nodeType(source) === 'OnlyImage' || nodeType(other) === 'OnlyImage') continue;
      if (String(id) === otherId) continue;
      const from = id < otherId ? id : otherId;
      const to = id < otherId ? otherId : id;
      const key = `${from}:${to}`;
      // PoB records `linkedId` before the ascendancy and class-start renderer
      // exclusions, so allocation topology keeps those links even though the
      // renderer does not draw them.
      if (!topologyEdges.has(key)) topologyEdges.set(key, true);
      if (!isRenderableConnection(id, source, otherId, other)) continue;
      // `connection.orbit` is PoB's arc hint: 0 is a straight connector, a
      // non-zero radius selects an arc, and 2147483647 is its no-arc sentinel.
      // Preserve the raw value so a renderer can apply the same rule.
      if (!edges.has(key)) edges.set(key, connection.orbit ?? 0);
    }
  }
  nodes.sort((a, b) => {
    const numeric = Number(a.id) - Number(b.id);
    return Number.isNaN(numeric) ? String(a.id).localeCompare(String(b.id)) : numeric;
  });
  const positionedNodes = nodes.filter((node) => Number.isFinite(node.x) && Number.isFinite(node.y));
  if (positionedNodes.length === 0) throw new Error('PoB tree has no positioned nodes');
  const edgeKeys = [...edges.keys()].sort();
  const topologyEdgeKeys = [...topologyEdges.keys()].sort();
  return {
    game: 'poe2',
    gameVersion: '0.5.0',
    pobCommit: contract.source.commit,
    sourceBlobSha1,
    scaleImage,
    classes: tree.classes.map(({ name, ascendancies }) => ({
      name,
      ascendancies: (ascendancies ?? []).map(({ id, name: label }) => ({ id, name: label })),
    })),
    bounds: {
      minX: Math.min(...positionedNodes.map((node) => node.x)),
      minY: Math.min(...positionedNodes.map((node) => node.y)),
      maxX: Math.max(...positionedNodes.map((node) => node.x)),
      maxY: Math.max(...positionedNodes.map((node) => node.y)),
    },
    nodes,
    edges: edgeKeys.map((edge) => edge.split(':')),
    // Parallel to `edges`: the raw PoB `connection.orbit` hint per edge.
    edgeOrbits: edgeKeys.map((edge) => edges.get(edge)),
    // PoB `linkedId` topology: dangling, OnlyImage and self links removed, but
    // cross-ascendancy and class-start links retained for allocation checks.
    topologyEdges: topologyEdgeKeys.map((edge) => edge.split(':')),
    unpositionedNodes,
  };
}

export async function buildPoe2TreeGeometry({ sourcePath = SOURCE, outputPath = OUTPUT } = {}) {
  const validation = await validateSourceFile(sourcePath);
  if (!validation.valid) throw new Error(validation.errors.join('\n'));
  const tree = JSON.parse(await readFile(sourcePath, 'utf8'));
  const geometry = compilePoe2TreeGeometry(tree, validation.sha1.split('\0')[1]);
  await writeFile(outputPath, `${JSON.stringify(geometry, null, 2)}\n`);
  return geometry;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const geometry = await buildPoe2TreeGeometry();
    const positioned = geometry.nodes.length - geometry.unpositionedNodes.length;
    console.log(`Generated ${geometry.nodes.length} PoE 2 tree nodes (${positioned} positioned, ` +
      `${geometry.unpositionedNodes.length} unpositioned; ${geometry.edges.length} edges) from pinned PoB data.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
