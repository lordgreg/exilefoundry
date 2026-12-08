#!/usr/bin/env node
/**
 * Build the browser/verifier PoE 2 passive-tree geometry from the pinned
 * Path of Building PoE 2 tree export.
 *
 *   node scripts/extract-poe2-tree.mjs
 *   node scripts/extract-poe2-tree.mjs --source /path/to/PoB2
 *
 * The committed `src/generated/poe2/tree-geometry.json` is the only tree input
 * used by the app and `verify:poe2`; neither downloads or clones PoB at build
 * time. This is a maintenance command, like the RePoE and gem extractors.
 *
 * Pin: PoB2 release-0.24.0 (2026-12-08), which exports 0.5.5 game data. The
 * tree file stays `0_5` because PoB versions trees by minor, not patch.
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const SOURCE = Object.freeze({
  repository: 'PathOfBuildingCommunity/PathOfBuilding-PoE2',
  ref: 'v0.24.0',
  commit: 'f97c134958d8d9b8288f8a2ccfe1087d5846e967',
  path: 'src/TreeData/0_5/tree.json',
  gameVersion: '0.5.5',
});

const DEFAULT_SOURCE = resolve(ROOT, '.cache/poe2-spike/upstream-0.24.0');
const OUTPUT = resolve(ROOT, 'src/generated/poe2/tree-geometry.json');

function fail(message) {
  throw new Error(message);
}

/** Git's blob object id for the exact bytes, so the pin is content-addressed. */
export function gitBlobSha1(bytes) {
  return createHash('sha1')
    .update(`blob ${bytes.length}\0`)
    .update(bytes)
    .digest('hex');
}

function nodeType(source) {
  if (source?.classesStart != null) return 'ClassStart';
  if (source?.isAscendancyStart) return 'AscendClassStart';
  if (source?.isOnlyImage) return 'OnlyImage';
  return 'Passive';
}

function resolveGroup(tree, source) {
  const index = source?.group;
  if (!Number.isInteger(index) || index < 1 || index > tree.groups.length) return null;
  const group = tree.groups[index - 1];
  if (!group || !Number.isFinite(group.x) || !Number.isFinite(group.y)) return null;
  return group;
}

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
    fail('PoB tree source is missing geometry fields');
  }
  const scaleImage = tree.scaleImage ?? 1;
  if (!Number.isFinite(scaleImage) || scaleImage <= 0) {
    fail('PoB tree source has an invalid scaleImage');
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
      if (!topologyEdges.has(key)) topologyEdges.set(key, true);
      if (!isRenderableConnection(id, source, otherId, other)) continue;
      if (!edges.has(key)) edges.set(key, connection.orbit ?? 0);
    }
  }

  nodes.sort((a, b) => {
    const numeric = Number(a.id) - Number(b.id);
    return Number.isNaN(numeric) ? String(a.id).localeCompare(String(b.id)) : numeric;
  });
  const positionedNodes = nodes.filter((node) => Number.isFinite(node.x) && Number.isFinite(node.y));
  if (positionedNodes.length === 0) fail('PoB tree has no positioned nodes');
  const edgeKeys = [...edges.keys()].sort();
  const topologyEdgeKeys = [...topologyEdges.keys()].sort();

  return {
    game: 'poe2',
    gameVersion: SOURCE.gameVersion,
    pobCommit: SOURCE.commit,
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
    edgeOrbits: edgeKeys.map((edge) => edges.get(edge)),
    topologyEdges: topologyEdgeKeys.map((edge) => edge.split(':')),
    unpositionedNodes,
  };
}

export async function buildPoe2TreeGeometry({
  sourcePath = resolve(DEFAULT_SOURCE, SOURCE.path),
  outputPath = OUTPUT,
} = {}) {
  const bytes = await readFile(sourcePath);
  const tree = JSON.parse(bytes.toString('utf8'));
  const geometry = compilePoe2TreeGeometry(tree, gitBlobSha1(bytes));
  await writeFile(outputPath, `${JSON.stringify(geometry, null, 2)}\n`);
  return geometry;
}

function parseArgs(args) {
  const result = { source: null, output: null };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--source') result.source = resolve(args[++index] ?? '');
    else if (arg === '--output') result.output = resolve(args[++index] ?? '');
    else fail(`Unknown argument: ${arg}`);
  }
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const sourcePath = args.source
      ? resolve(args.source, SOURCE.path)
      : resolve(DEFAULT_SOURCE, SOURCE.path);
    const geometry = await buildPoe2TreeGeometry({
      sourcePath,
      outputPath: args.output ?? OUTPUT,
    });
    const positioned = geometry.nodes.length - geometry.unpositionedNodes.length;
    console.log(
      `Wrote ${geometry.nodes.length} PoE 2 tree nodes (${positioned} positioned, ` +
      `${geometry.unpositionedNodes.length} unpositioned; ${geometry.edges.length} edges) ` +
      `from PoB2 ${SOURCE.ref} (${SOURCE.commit.slice(0, 12)}, game ${SOURCE.gameVersion}).`,
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
