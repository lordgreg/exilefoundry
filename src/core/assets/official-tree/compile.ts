/**
 * Compile the browser/verifier PoE 2 passive-tree geometry from GGG's official
 * `poe2-skilltree-export` data.
 *
 * The export has no top-level `edges` array; each node's `connections` carry
 * the connection orbits. This compiler derives the browser geometry from the
 * nodes, normalises the export's stat markup, and maps the export's class and
 * mastery flags onto the renderer's existing fields.
 */

export interface OfficialTreeGeometrySource {
  readonly repository: string;
  readonly tag: string;
  readonly commit: string;
  readonly path: string;
  readonly sha256: string;
  readonly gameVersion: string;
}

export interface Poe2TreeGeometryNode {
  readonly id: string;
  readonly x: number | null;
  readonly y: number | null;
  readonly name: string;
  readonly stats: readonly string[];
  readonly classesStart: readonly string[];
  readonly ascendancyName: string | null;
  readonly ascendancyStart: boolean;
  readonly notable: boolean;
  readonly keystone: boolean;
  readonly group: number | null;
  readonly orbit: number | null;
  readonly orbitIndex: number | null;
  readonly onlyImage: boolean;
  readonly connections: readonly string[];
}

export interface Poe2TreeGeometryClass {
  readonly name: string;
  readonly ascendancies: readonly { readonly id: string; readonly name: string }[];
}

export interface Poe2TreeGeometry {
  readonly game: 'poe2';
  readonly gameVersion: string;
  readonly source: OfficialTreeGeometrySource;
  readonly scaleImage: number;
  readonly classes: readonly Poe2TreeGeometryClass[];
  readonly bounds: {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
  };
  readonly nodes: readonly Poe2TreeGeometryNode[];
  readonly edges: readonly (readonly [string, string])[];
  readonly edgeOrbits: readonly number[];
  readonly topologyEdges: readonly (readonly [string, string])[];
  readonly unpositionedNodes: readonly { readonly id: string; readonly name: string }[];
}

interface RawConnection {
  readonly to?: unknown;
  readonly orbit?: unknown;
}

interface RawNode {
  readonly skill?: unknown;
  readonly name?: unknown;
  readonly stats?: unknown;
  readonly classesStart?: unknown;
  readonly classStartIndex?: unknown;
  readonly ascendancyId?: unknown;
  readonly ascendancyName?: unknown;
  readonly isNotable?: unknown;
  readonly isKeystone?: unknown;
  readonly isMastery?: unknown;
  readonly isOnlyImage?: unknown;
  readonly isAscendancyStart?: unknown;
  readonly group?: unknown;
  readonly orbit?: unknown;
  readonly orbitIndex?: unknown;
  readonly x?: unknown;
  readonly y?: unknown;
  readonly out?: unknown;
  readonly connections?: unknown;
}

interface RawClass {
  readonly name?: unknown;
  readonly ascendancies?: unknown;
}

interface RawAscendancy {
  readonly id?: unknown;
  readonly name?: unknown;
}

export interface OfficialTreeData {
  readonly tree?: unknown;
  readonly classes?: unknown;
  readonly nodes?: unknown;
  readonly groups?: unknown;
}

/** `[Tag|Text]` and `[Text]` are display annotations, not stat text. */
const STAT_MARKUP = /\[(?:[^\]|]*\|)?([^\]]*)\]/g;
/** `<underline>{Text}` and other display tags are annotations too. */
const TAG_WITH_TEXT = /<[^>]+>\{([^}]*)\}/g;
const DISPLAY_TAG = /<[^>]+>/g;

/** Strip the export's display markup from a name or a stat line. */
export function normalizeOfficialMarkup(value: string): string {
  return value
    .replace(TAG_WITH_TEXT, '$1')
    .replace(DISPLAY_TAG, '')
    .replace(STAT_MARKUP, '$1');
}

/** Strip the export's markup and split stats that share one string. */
export function normalizeOfficialStats(stats: unknown): string[] {
  if (!Array.isArray(stats)) return [];
  return stats.flatMap((stat) => {
    if (typeof stat !== 'string') return [];
    return stat
      .split('\n')
      .map((line) => normalizeOfficialMarkup(line).trim())
      .filter((line) => line.length > 0);
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function integerOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === 'string');
}

function connectionOrbit(connections: unknown, target: string): number | null {
  if (!Array.isArray(connections)) return null;
  for (const entry of connections) {
    if (!isRecord(entry)) continue;
    const connection = entry as RawConnection;
    if (String(connection.to) !== target) continue;
    return integerOrNull(connection.orbit) ?? 0;
  }
  return null;
}

function sortedNodeIds(nodes: readonly Poe2TreeGeometryNode[]): Poe2TreeGeometryNode[] {
  return [...nodes].sort((a, b) => {
    const numeric = Number(a.id) - Number(b.id);
    return Number.isNaN(numeric) ? a.id.localeCompare(b.id) : numeric;
  });
}

/**
 * Compile the raw export into the geometry contract. Throws on a structurally
 * unusable export rather than emitting a partial tree.
 */
export function compilePoe2TreeGeometryFromOfficial(
  data: OfficialTreeData,
  source: OfficialTreeGeometrySource,
): Poe2TreeGeometry {
  if (!isRecord(data.nodes)) throw new Error('Official tree export has no nodes object');
  if (!isRecord(data.groups)) throw new Error('Official tree export has no groups object');
  if (!Array.isArray(data.classes)) throw new Error('Official tree export has no classes array');

  const classes: Poe2TreeGeometryClass[] = data.classes
    .filter(isRecord)
    .map((rawClass: RawClass) => {
      const name = stringOrNull(rawClass.name);
      if (!name) throw new Error('Official tree export has a class without a name');
      const ascendancies = Array.isArray(rawClass.ascendancies)
        ? rawClass.ascendancies
          .filter(isRecord)
          .map((rawAscendancy: RawAscendancy) => {
            const ascendancyName = stringOrNull(rawAscendancy.name);
            if (!ascendancyName) return null;
            return {
              id: stringOrNull(rawAscendancy.id) ?? ascendancyName,
              name: ascendancyName,
            };
          })
          .filter((entry): entry is { id: string; name: string } => entry !== null)
        : [];
      return { name, ascendancies };
    });
  if (classes.length === 0) throw new Error('Official tree export has no named classes');

  const ascendancyNames = new Map<string, string>();
  for (const characterClass of classes) {
    for (const ascendancy of characterClass.ascendancies) {
      ascendancyNames.set(ascendancy.id, ascendancy.name);
    }
  }

  const rawNodes = Object.values(data.nodes).filter(isRecord) as RawNode[];
  const rawById = new Map<string, RawNode>();
  for (const rawNode of rawNodes) {
    if (!Number.isInteger(rawNode.skill)) continue;
    const ascendancyId = stringOrNull(rawNode.ascendancyId);
    // Unnamed ascendancy slots are placeholders for classes that are not
    // playable yet (e.g. Templar1). Drop them so the renderer never receives
    // anonymous nodes.
    if (ascendancyId && !stringOrNull(rawNode.ascendancyName)
      && !ascendancyNames.has(ascendancyId)) continue;
    const id = String(rawNode.skill);
    if (rawById.has(id)) throw new Error(`Official tree export has duplicate node id ${id}`);
    rawById.set(id, rawNode);
  }
  if (rawById.size === 0) throw new Error('Official tree export has no nodes with a skill id');
  const ids = new Set(rawById.keys());

  const nodes: Poe2TreeGeometryNode[] = [];
  for (const rawNode of rawById.values()) {
    const id = String(rawNode.skill);
    const classStartNames = stringArray(rawNode.classesStart);
    const classStartIndices = Array.isArray(rawNode.classStartIndex)
      ? rawNode.classStartIndex
        .map((index) => (Number.isInteger(index) ? classes[index as number]?.name : undefined))
        .filter((name): name is string => typeof name === 'string')
      : [];
    const ascendancyName = stringOrNull(rawNode.ascendancyName)
      ?? (stringOrNull(rawNode.ascendancyId)
        ? ascendancyNames.get(rawNode.ascendancyId as string) ?? null
        : null);
    const connections = Array.isArray(rawNode.out)
      ? stringArray(rawNode.out)
        .filter((target) => ids.has(target) && target !== id)
        .sort()
      : [];
    nodes.push({
      id,
      x: finiteNumber(rawNode.x),
      y: finiteNumber(rawNode.y),
      name: normalizeOfficialMarkup(stringOrNull(rawNode.name) ?? ''),
      stats: normalizeOfficialStats(rawNode.stats),
      classesStart: [...new Set([...classStartNames, ...classStartIndices])],
      ascendancyName,
      ascendancyStart: rawNode.isAscendancyStart === true,
      notable: rawNode.isNotable === true,
      keystone: rawNode.isKeystone === true,
      group: integerOrNull(rawNode.group),
      orbit: integerOrNull(rawNode.orbit),
      orbitIndex: integerOrNull(rawNode.orbitIndex),
      onlyImage: rawNode.isMastery === true || rawNode.isOnlyImage === true,
      connections,
    });
  }

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edges = new Map<string, number>();
  const topologyEdges = new Map<string, true>();
  for (const node of sortedNodeIds(nodes)) {
    if (node.onlyImage) continue;
    const rawNode = rawById.get(node.id);
    for (const targetId of node.connections) {
      const target = byId.get(targetId);
      if (!target || target.onlyImage) continue;
      const from = node.id < targetId ? node.id : targetId;
      const to = node.id < targetId ? targetId : node.id;
      const key = `${from}:${to}`;
      if (!topologyEdges.has(key)) topologyEdges.set(key, true);
      if (node.classesStart.length > 0 || target.classesStart.length > 0) continue;
      if (node.ascendancyName !== target.ascendancyName) continue;
      if (!edges.has(key)) {
        edges.set(key, connectionOrbit(rawNode?.connections, targetId) ?? 0);
      }
    }
  }

  const positioned = nodes.filter(
    (node) => typeof node.x === 'number' && typeof node.y === 'number',
  );
  if (positioned.length === 0) throw new Error('Official tree export has no positioned nodes');
  const edgeKeys = [...edges.keys()].sort();
  const topologyKeys = [...topologyEdges.keys()].sort();
  const unpositionedNodes = sortedNodeIds(nodes)
    .filter((node) => typeof node.x !== 'number' || typeof node.y !== 'number')
    .map((node) => ({ id: node.id, name: node.name }));

  return {
    game: 'poe2',
    gameVersion: source.gameVersion,
    source,
    scaleImage: 1,
    classes,
    bounds: {
      minX: Math.min(...positioned.map((node) => node.x as number)),
      minY: Math.min(...positioned.map((node) => node.y as number)),
      maxX: Math.max(...positioned.map((node) => node.x as number)),
      maxY: Math.max(...positioned.map((node) => node.y as number)),
    },
    nodes: sortedNodeIds(nodes),
    edges: edgeKeys.map((key) => key.split(':') as [string, string]),
    edgeOrbits: edgeKeys.map((key) => edges.get(key) ?? 0),
    topologyEdges: topologyKeys.map((key) => key.split(':') as [string, string]),
    unpositionedNodes,
  };
}
