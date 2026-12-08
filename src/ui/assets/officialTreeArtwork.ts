import { useEffect, useMemo, useState } from 'react';
import type { TreeSpriteFrame } from './TreeSprite.tsx';

type GameSource = 'poe1-passive' | 'poe2-passive';
type NodeArtStates = { active?: TreeSpriteFrame; inactive?: TreeSpriteFrame };
type TreeArtMap = ReadonlyMap<string, NodeArtStates>;

interface SpriteSheet {
  filename: string;
  w: number;
  h: number;
  coords: Record<string, SpriteRect>;
}

interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Poe1Node {
  skill?: number;
  name?: string;
  stats?: readonly string[];
  ascendancyName?: string;
  group?: number;
  orbit?: number;
  orbitIndex?: number;
  out?: readonly string[];
  icon?: string;
  isMastery?: boolean;
  isNotable?: boolean;
  isKeystone?: boolean;
  isJewelSocket?: boolean;
  isBlighted?: boolean;
  activeIcon?: string;
  inactiveIcon?: string;
}

interface Poe1Export {
  nodes: Record<string, Poe1Node>;
  sprites: Record<string, Record<string, SpriteSheet>>;
  groups?: Record<string, {
    x: number;
    y: number;
    background?: { image: string; isHalfImage?: boolean; offsetX?: number; offsetY?: number };
  }>;
  constants?: {
    skillsPerOrbit: readonly number[];
    orbitRadii: readonly number[];
  };
  classes?: readonly {
    ascendancies?: readonly { id: string; name: string }[];
  }[];
}

export interface OfficialPoe1TreeBackground {
  x: number;
  y: number;
  frame: TreeSpriteFrame;
  half: boolean;
}

/** A frame already scaled from the 0.5 export atlas to tree units. */
export interface OfficialPoe2ScaledFrame {
  /** Display size in tree units. */
  width: number;
  height: number;
  frame: TreeSpriteFrame;
}

/** The class art and rings drawn at the tree root, centred on the origin. */
export interface OfficialPoe2CenterBackground {
  /** The selected class's base illustration. */
  art?: OfficialPoe2ScaledFrame;
  /** The ornate ring around the class art. */
  ring?: OfficialPoe2ScaledFrame;
  /** The bright start ring, rotated to point at the selected class's start. */
  highlight?: OfficialPoe2ScaledFrame & { rotation: number };
}

export interface OfficialPoe2AscendancyBackground {
  /** Display size in tree units. */
  width: number;
  height: number;
  /** Offset from the ascendancy's start node, in tree units. */
  offsetX: number;
  offsetY: number;
  frame: TreeSpriteFrame;
}

export interface OfficialPoe1AscendancyTopology {
  nodes: readonly {
    id: number;
    x: number;
    y: number;
    name: string;
    stats: readonly string[];
    notable: boolean;
    keystone: boolean;
  }[];
  edges: readonly (readonly [number, number])[];
  backgrounds: readonly OfficialPoe1TreeBackground[];
  /** Centre of the ascendancy start group, when the export records one. */
  center?: { x: number; y: number };
  /** Skill id of the ascendancy start node, when the export records one. */
  startId?: number;
}

interface Poe2Node {
  skill?: number;
  id?: string;
  name?: string;
  icon?: string;
  isMastery?: boolean;
  isNotable?: boolean;
  isKeystone?: boolean;
  isJewelSocket?: boolean;
  isAscendancyStart?: boolean;
  ascendancyId?: string;
  classStartIndex?: readonly number[];
  x?: number;
  y?: number;
  stats?: readonly string[];
  out?: readonly string[];
  in?: readonly string[];
  activeEffectImage?: string;
}

interface Poe2Export {
  nodes: Record<string, Poe2Node>;
  classes?: readonly {
    name: string;
    ascendancies?: readonly {
      id: string;
      name: string | null;
      offsetX?: number;
      offsetY?: number;
    }[];
  }[];
}

export interface Poe2GeometryNode {
  id: string;
  x: number | null;
  y: number | null;
  name: string;
  stats: readonly string[];
  ascendancyName?: string | null;
  classesStart?: readonly string[];
  notable: boolean;
  keystone: boolean;
}

export interface Poe2GeometryData<T extends Poe2GeometryNode = Poe2GeometryNode> {
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  nodes: readonly T[];
  edges: readonly (readonly [string, string])[];
  unpositionedNodes: readonly { id: string; name: string }[];
}

export interface OfficialPoe2AscendancyTopology {
  nodes: readonly {
    id: string;
    x: number;
    y: number;
    name: string;
    stats: readonly string[];
    notable: boolean;
    keystone: boolean;
    ascendancyName: string;
  }[];
  edges: readonly (readonly [string, string])[];
}

interface Poe2Atlas {
  frames: Record<string, { frame: SpriteRect }>;
  meta: {
    image: string;
    /** Export scale; 0.5 means every frame pixel is two tree units. */
    scale?: string | number;
    size: { w: number; h: number };
  };
}

const BASE = '/__official-assets';
const LOADS = new Map<GameSource, Promise<TreeArtMap>>();
let poe1ExportPromise: Promise<Poe1Export> | null = null;
let poe2ExportPromise: Promise<Poe2Export> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error(`Local official tree data unavailable (${response.status})`);
  return response.json() as Promise<T>;
}

function safeLocalAssetUrl(source: GameSource, filename: string): string | undefined {
  if (typeof filename !== 'string' || filename.length === 0) return undefined;
  try {
    // Export metadata includes CDN URLs. Parse only the final filename; never
    // request the URL embedded in the export.
    const path = new URL(filename, 'https://local.invalid').pathname;
    const basename = path.slice(path.lastIndexOf('/') + 1);
    if (!/^[A-Za-z0-9._-]+$/.test(basename) || basename === '.' || basename === '..') return undefined;
    return `${BASE}/${source}/assets/${basename}`;
  } catch {
    return undefined;
  }
}

function poe1Frame(
  data: Poe1Export,
  source: GameSource,
  spriteKey: string,
  icon: string | undefined,
): TreeSpriteFrame | undefined {
  if (!icon) return undefined;
  const sheet = data.sprites[spriteKey]?.['0.5'];
  const crop = sheet?.coords?.[icon];
  const href = sheet && safeLocalAssetUrl(source, sheet.filename);
  if (!sheet || !crop || !href || !validRect(crop)
    || !Number.isFinite(sheet.w) || !Number.isFinite(sheet.h)) return undefined;
  return {
    href,
    sheetWidth: sheet.w,
    sheetHeight: sheet.h,
    x: crop.x,
    y: crop.y,
    width: crop.w,
    height: crop.h,
  };
}

function loadPoe1(): Promise<TreeArtMap> {
  return loadPoe1Export().then(buildPoe1TreeArtMap);
}

function loadPoe1Export(): Promise<Poe1Export> {
  poe1ExportPromise ??= getJson<Poe1Export>(`${BASE}/poe1-passive/data.json`);
  return poe1ExportPromise;
}

export function buildPoe1TreeArtMap(data: Poe1Export): TreeArtMap {
  const source: GameSource = 'poe1-passive';
  if (!isRecord(data.nodes) || !isRecord(data.sprites)) return new Map();
  const frames = new Map<string, NodeArtStates>();
  const withNodeFrame = (
    iconFrame: TreeSpriteFrame | undefined,
    frameKey: string,
  ): TreeSpriteFrame | undefined => {
    if (!iconFrame) return undefined;
    const overlay = poe1Frame(data, source, 'frame', frameKey);
    return overlay ? { ...iconFrame, overlay } : iconFrame;
  };
  for (const [id, node] of Object.entries(data.nodes)) {
    if (!node || typeof node !== 'object') continue;
    if (node.isMastery) {
      const active = withNodeFrame(
        poe1Frame(data, source, 'masteryActiveSelected', node.activeIcon),
        'PSSkillFrameActive',
      );
      const inactive = withNodeFrame(
        poe1Frame(data, source, 'masteryInactive', node.inactiveIcon),
        'PSSkillFrame',
      );
      if (active || inactive) frames.set(id, { active, inactive });
      continue;
    }
    const type = node.isKeystone ? 'keystone' : node.isNotable ? 'notable' : 'normal';
    const frameType = node.isKeystone
      ? 'KeystoneFrame'
      : node.isNotable
        ? node.isBlighted
          ? 'BlightedNotableFrame'
          : 'NotableFrame'
        : node.isJewelSocket
          ? 'JewelFrame'
          : 'PSSkillFrame';
    const activeFrame = frameType === 'PSSkillFrame' ? 'PSSkillFrameActive' : `${frameType}Allocated`;
    const inactiveFrame = frameType === 'PSSkillFrame' ? 'PSSkillFrame' : `${frameType}Unallocated`;
    const active = withNodeFrame(
      poe1Frame(data, source, `${type}Active`, node.icon),
      activeFrame,
    );
    const inactive = withNodeFrame(
      poe1Frame(data, source, `${type}Inactive`, node.icon),
      inactiveFrame,
    );
    if (active || inactive) frames.set(id, { active, inactive });
  }
  return frames;
}

export function buildPoe1AscendancyPortrait(
  data: Poe1Export,
  ascendancyName: string,
): TreeSpriteFrame | undefined {
  const exportedId = data.classes
    ?.flatMap((characterClass) => characterClass.ascendancies ?? [])
    .find((ascendancy) => ascendancy.name === ascendancyName)?.id;
  return exportedId
    ? poe1Frame(data, 'poe1-passive', 'ascendancy', `Classes${exportedId}`)
    : undefined;
}

export function buildPoe1AscendancyTopology(
  data: Poe1Export,
  ascendancyName: string,
): OfficialPoe1AscendancyTopology {
  const { skillsPerOrbit, orbitRadii } = data.constants ?? {};
  if (!skillsPerOrbit || !orbitRadii) {
    return { nodes: [], edges: [], backgrounds: [] };
  }
  const ascendancyGroups = new Set(Object.values(data.nodes)
    .filter((node) => node.ascendancyName === ascendancyName && node.group !== undefined)
    .map((node) => String(node.group)));
  const nodes = Object.entries(data.nodes)
    .filter(([, node]) => node.ascendancyName === ascendancyName &&
      Number.isInteger(node.skill) && Number.isInteger(node.group) &&
      Number.isInteger(node.orbit) && Number.isInteger(node.orbitIndex))
    .flatMap(([, node]) => {
      const group = data.groups?.[String(node.group)];
      const radius = orbitRadii[node.orbit!];
      const orbitCount = skillsPerOrbit[node.orbit!];
      if (!group || !Number.isFinite(radius) || !Number.isFinite(orbitCount) || orbitCount <= 0) {
        return [];
      }
      const angle = -Math.PI / 2 + (node.orbitIndex! * 2 * Math.PI) / orbitCount;
      return [{
        id: node.skill!,
        x: group.x + Math.cos(angle) * radius,
        y: group.y + Math.sin(angle) * radius,
        name: node.name ?? `Node ${node.skill}`,
        stats: node.stats ?? [],
        notable: node.isNotable === true,
        keystone: node.isKeystone === true,
      }];
    });
  const nodeIds = new Set(nodes.map((node) => String(node.id)));
  const edges = new Map<string, readonly [number, number]>();
  for (const [id, node] of Object.entries(data.nodes)) {
    if (!nodeIds.has(id)) continue;
    const from = Number(id);
    for (const target of node.out ?? []) {
      if (!nodeIds.has(target)) continue;
      const to = Number(target);
      const key = from < to ? `${from}:${to}` : `${to}:${from}`;
      edges.set(key, from < to ? [from, to] : [to, from]);
    }
  }
  const startNodes = Object.values(data.nodes).filter((node) =>
    node.ascendancyName === ascendancyName &&
    node.orbit === 0 &&
    node.group !== undefined &&
    Number.isInteger(node.skill));
  const startNode = startNodes.find((node) => node.name === ascendancyName) ?? startNodes[0];
  const startGroup = startNode ? data.groups?.[String(startNode.group)] : undefined;
  const center = startGroup ? { x: startGroup.x, y: startGroup.y } : undefined;
  return {
    nodes,
    edges: [...edges.values()].sort(([a1, a2], [b1, b2]) => a1 - b1 || a2 - b2),
    backgrounds: buildPoe1TreeBackgrounds(data, ascendancyGroups),
    ...(center ? { center } : {}),
    ...(startNode?.skill !== undefined ? { startId: startNode.skill } : {}),
  };
}

/**
 * Ascendancy nodes use their own round frames, not the passive-tree frames.
 * Allocated notables and path nodes get the gold ascendancy frame; the start
 * node uses the middle emblem. Icons are the same export sprites.
 */
export function buildPoe1AscendancyArtMap(
  data: Poe1Export,
  ascendancyName: string,
): TreeArtMap {
  const source: GameSource = 'poe1-passive';
  if (!isRecord(data.nodes) || !isRecord(data.sprites)) return new Map();
  const frames = new Map<string, NodeArtStates>();
  const withFrame = (
    iconFrame: TreeSpriteFrame | undefined,
    frameKey: string,
  ): TreeSpriteFrame | undefined => {
    if (!iconFrame) return undefined;
    const overlay = poe1Frame(data, source, 'ascendancy', frameKey);
    return overlay ? { ...iconFrame, overlay } : iconFrame;
  };
  for (const [id, node] of Object.entries(data.nodes)) {
    if (!node || typeof node !== 'object' || node.ascendancyName !== ascendancyName) continue;
    if (node.orbit === 0) {
      const middle = poe1Frame(data, source, 'ascendancy', 'AscendancyMiddle');
      if (middle) frames.set(id, { active: middle, inactive: middle });
      continue;
    }
    const type = node.isKeystone ? 'keystone' : node.isNotable ? 'notable' : 'normal';
    const large = node.isKeystone === true || node.isNotable === true;
    const active = withFrame(
      poe1Frame(data, source, `${type}Active`, node.icon),
      large ? 'AscendancyFrameLargeAllocated' : 'AscendancyFrameSmallAllocated',
    );
    const inactive = withFrame(
      poe1Frame(data, source, `${type}Inactive`, node.icon),
      large ? 'AscendancyFrameLargeNormal' : 'AscendancyFrameSmallNormal',
    );
    if (active || inactive) frames.set(id, { active, inactive });
  }
  return frames;
}

export function buildPoe1TreeBackgrounds(
  data: Poe1Export,
  groupIds?: ReadonlySet<string>,
): OfficialPoe1TreeBackground[] {
  const sheet = data.sprites.groupBackground?.['0.5'];
  const href = sheet && safeLocalAssetUrl('poe1-passive', sheet.filename);
  if (!sheet || !href) return [];
  return Object.entries(data.groups ?? {}).flatMap(([id, group]) => {
    if (groupIds && !groupIds.has(id)) return [];
    const background = group.background;
    const crop = background && sheet.coords[background.image];
    if (!background || !crop || !validRect(crop)) return [];
    return [{
      x: group.x + (background.offsetX ?? 0),
      y: group.y + (background.offsetY ?? 0),
      frame: {
        href,
        sheetWidth: sheet.w,
        sheetHeight: sheet.h,
        x: crop.x,
        y: crop.y,
        width: crop.w,
        height: crop.h,
      },
      half: background.isHalfImage === true,
    }];
  });
}

function poe2Frame(
  source: GameSource,
  metadata: Poe2Atlas,
  key: string,
): TreeSpriteFrame | undefined {
  const crop = metadata.frames[key]?.frame;
  const href = safeLocalAssetUrl(source, metadata.meta.image);
  if (!crop || !href || !validRect(crop)
    || !Number.isFinite(metadata.meta.size?.w) || !Number.isFinite(metadata.meta.size?.h)) return undefined;
  return {
    href,
    sheetWidth: metadata.meta.size.w,
    sheetHeight: metadata.meta.size.h,
    x: crop.x,
    y: crop.y,
    width: crop.w,
    height: crop.h,
  };
}

function loadPoe2(): Promise<TreeArtMap> {
  const source: GameSource = 'poe2-passive';
  const path = `${BASE}/${source}/assets`;
  return Promise.all([
    loadPoe2Export(),
    getJson<Poe2Atlas>(`${path}/skills.json`),
    getJson<Poe2Atlas>(`${path}/skills-disabled.json`),
    getJson<Poe2Atlas>(`${path}/mastery-effect-active.json`),
    getJson<Poe2Atlas>(`${path}/mastery-effect-disabled.json`),
    getJson<Poe2Atlas>(`${path}/frame.json`),
  ]).then(([data, activeSkills, inactiveSkills, activeMasteries, inactiveMasteries, frames]) =>
    buildPoe2TreeArtMap(
      data,
      activeSkills,
      inactiveSkills,
      activeMasteries,
      inactiveMasteries,
      frames,
    ));
}

function loadPoe2Export(): Promise<Poe2Export> {
  poe2ExportPromise ??= getJson<Poe2Export>(`${BASE}/poe2-passive/data.json`);
  return poe2ExportPromise;
}

/** Returns the pinned export; callers treat a failed load as no artwork. */
export function loadLocalPoe2PassiveExport(): Promise<Poe2Export> {
  return loadPoe2Export();
}

let poe2GroupBackgroundPromise: Promise<Poe2Atlas> | null = null;
const poe2ClassBackgroundPromises = new Map<string, Promise<Poe2Atlas>>();

/**
 * The official export ships atlases at half resolution, so one atlas pixel is
 * two tree units. Read the declared scale instead of assuming it.
 */
function poe2AtlasScale(atlas: Poe2Atlas): number {
  const scale = Number(atlas.meta?.scale);
  return Number.isFinite(scale) && scale > 0 ? 1 / scale : 2;
}

function loadPoe2GroupBackground(): Promise<Poe2Atlas> {
  poe2GroupBackgroundPromise ??= getJson<Poe2Atlas>(
    `${BASE}/poe2-passive/assets/group-background.json`,
  );
  return poe2GroupBackgroundPromise;
}

function loadPoe2ClassBackground(className: string): Promise<Poe2Atlas> {
  const file = className.toLowerCase();
  if (!/^[a-z0-9]+$/.test(file)) {
    return Promise.reject(new Error(`Unsupported PoE 2 class background (${className})`));
  }
  let load = poe2ClassBackgroundPromises.get(file);
  if (!load) {
    load = getJson<Poe2Atlas>(`${BASE}/poe2-passive/assets/background-${file}.json`);
    poe2ClassBackgroundPromises.set(file, load);
  }
  return load;
}

export function buildPoe2AscendancyTopology(
  data: Poe2Export,
  ascendancyName: string,
): OfficialPoe2AscendancyTopology {
  const ascendancyId = data.classes
    ?.flatMap((characterClass) => characterClass.ascendancies ?? [])
    .find((ascendancy) => ascendancy.name === ascendancyName)?.id;
  if (!ascendancyId) return { nodes: [], edges: [] };

  const nodes = Object.entries(data.nodes)
    .filter(([, node]) => node.ascendancyId === ascendancyId &&
      Number.isInteger(node.skill) && Number.isFinite(node.x) && Number.isFinite(node.y))
    .map(([, node]) => ({
      id: String(node.skill),
      x: node.x!,
      y: node.y!,
      name: node.name ?? `Node ${node.skill}`,
      stats: node.stats ?? [],
      notable: node.isNotable === true,
      keystone: node.isKeystone === true,
      ascendancyName,
    }));
  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges = new Map<string, readonly [string, string]>();
  for (const node of Object.values(data.nodes)) {
    const id = Number.isInteger(node.skill) ? String(node.skill) : undefined;
    if (!id || !nodeIds.has(id)) continue;
    for (const target of node.out ?? []) {
      if (!nodeIds.has(target)) continue;
      const key = id < target ? `${id}:${target}` : `${target}:${id}`;
      edges.set(key, id < target ? [id, target] : [target, id]);
    }
  }
  return {
    nodes,
    edges: [...edges.values()].sort(([a1, a2], [b1, b2]) =>
      a1.localeCompare(b1) || a2.localeCompare(b2)),
  };
}

/**
 * The class illustration shown at the tree root. `Class0` is the base class
 * art; the export also ships one frame per ascendancy, which the ascendancy
 * panel uses instead.
 */
export function buildPoe2CenterArt(
  atlas: Poe2Atlas,
  className: string,
  ascendancyIndex = 0,
): OfficialPoe2ScaledFrame | undefined {
  const frame = poe2Frame('poe2-passive', atlas, `class${className}:Class${ascendancyIndex}`);
  if (!frame) return undefined;
  const scale = poe2AtlasScale(atlas);
  return { width: frame.width * scale, height: frame.height * scale, frame };
}

/**
 * Clockwise degrees that put the highlight ring's marker on the class's start.
 * The export's six starts sit at 60° intervals around the origin and the ring
 * marker starts at the top, so the rotation is the start angle plus 90°.
 */
export function poe2ClassStartRotation(
  data: Poe2Export,
  className: string,
): number | undefined {
  const classIndex = (data.classes ?? []).findIndex((entry) => entry.name === className);
  if (classIndex < 0) return undefined;
  const start = Object.values(data.nodes ?? {}).find((node) =>
    node.classStartIndex?.includes(classIndex) &&
    Number.isFinite(node.x) && Number.isFinite(node.y));
  if (!start) return undefined;
  const degrees = (Math.atan2(start.y!, start.x!) * 180) / Math.PI;
  return (degrees + 90 + 360) % 360;
}

/**
 * The single ring pair drawn at the tree root: the ornate `startNode:MainCircle`
 * ring around the class art and the bright `startNode:MainCircleActive` ring
 * rotated towards the selected class's start. Without a class only the ornate
 * ring resolves.
 */
export function buildPoe2CenterRings(
  data: Poe2Export,
  groupBackground: Poe2Atlas,
  className?: string,
): OfficialPoe2CenterBackground {
  if (!isRecord(data.nodes)) return {};
  const scale = poe2AtlasScale(groupBackground);
  const scaled = (key: string): OfficialPoe2ScaledFrame | undefined => {
    const frame = poe2Frame('poe2-passive', groupBackground, key);
    return frame ? { width: frame.width * scale, height: frame.height * scale, frame } : undefined;
  };
  const ring = scaled('startNode:MainCircle');
  const highlight = scaled('startNode:MainCircleActive');
  const rotation = className ? poe2ClassStartRotation(data, className) : undefined;
  return {
    ...(ring ? { ring } : {}),
    ...(highlight && rotation !== undefined ? { highlight: { ...highlight, rotation } } : {}),
  };
}

function poe2AscendancyClassName(
  data: Poe2Export,
  ascendancyName: string,
): string | undefined {
  return (data.classes ?? []).find((characterClass) =>
    (characterClass.ascendancies ?? []).some((ascendancy) => ascendancy.name === ascendancyName),
  )?.name;
}

/**
 * The class art frame for one ascendancy. `Class0` is the base class
 * illustration, so each ascendancy uses `Class<index + 1>` for its position in
 * that class's exported ascendancy array; the frame is drawn around the
 * ascendancy start node with the export's own offset.
 */
export function buildPoe2AscendancyBackground(
  data: Poe2Export,
  atlas: Poe2Atlas,
  ascendancyName: string,
): OfficialPoe2AscendancyBackground | undefined {
  for (const characterClass of data.classes ?? []) {
    const ascendancies = characterClass.ascendancies ?? [];
    const index = ascendancies.findIndex((ascendancy) => ascendancy.name === ascendancyName);
    if (index < 0) continue;
    const frame = poe2Frame(
      'poe2-passive',
      atlas,
      `class${characterClass.name}:Class${index + 1}`,
    );
    if (!frame) return undefined;
    const scale = poe2AtlasScale(atlas);
    const ascendancy = ascendancies[index]!;
    return {
      width: frame.width * scale,
      height: frame.height * scale,
      offsetX: Number.isFinite(ascendancy.offsetX) ? ascendancy.offsetX! : 0,
      offsetY: Number.isFinite(ascendancy.offsetY) ? ascendancy.offsetY! : 0,
      frame,
    };
  }
  return undefined;
}

/** Uses the pinned export's exact `skill` IDs for coordinates and topology. */
export function applyPoe2ExportGeometry(
  data: Poe2Export,
  fallback: Poe2GeometryData,
): Poe2GeometryData {
  const ascendancyNames = new Map(
    (data.classes ?? []).flatMap((characterClass) =>
      (characterClass.ascendancies ?? [])
        .filter((ascendancy): ascendancy is { id: string; name: string } =>
          typeof ascendancy.name === 'string')
        .map((ascendancy) => [ascendancy.id, ascendancy.name] as const)),
  );
  const officialBySkill = new Map<string, Poe2Node>();
  for (const node of Object.values(data.nodes)) {
    if (Number.isInteger(node.skill)) {
      officialBySkill.set(String(node.skill), node);
    }
  }
  const classNames = (data.classes ?? []).map((characterClass) => characterClass.name);
  const nodes = [...officialBySkill].map(([id, official]) => {
    return {
      id,
      x: Number.isFinite(official.x) ? official.x! : null,
      y: Number.isFinite(official.y) ? official.y! : null,
      name: official.name ?? '',
      stats: official.stats ?? [],
      ascendancyName: official.ascendancyId
        ? ascendancyNames.get(official.ascendancyId) ?? null
        : null,
      classesStart: (official.classStartIndex ?? [])
        .map((index) => classNames[index])
        .filter((name): name is string => typeof name === 'string'),
      notable: official.isNotable === true,
      keystone: official.isKeystone === true,
    };
  });
  const officialIds = new Set(officialBySkill.keys());
  // Keep old/unknown allocated IDs discoverable, but do not place them or
  // connect them using topology from a different tree snapshot.
  const fallbackOnlyNodes = fallback.nodes
    .filter((node) => !officialIds.has(node.id))
    .map((node) => ({ ...node, x: null, y: null }));
  const allNodes = [...nodes, ...fallbackOnlyNodes];
  const edges = new Map<string, readonly [string, string]>();
  const addEdge = (from: string, to: string) => {
    if (!officialIds.has(from) || !officialIds.has(to) || from === to) return;
    const edge = from < to ? [from, to] as const : [to, from] as const;
    edges.set(`${edge[0]}:${edge[1]}`, edge);
  };
  for (const node of Object.values(data.nodes)) {
    if (!Number.isInteger(node.skill)) continue;
    const from = String(node.skill);
    for (const to of node.out ?? []) addEdge(from, to);
  }
  const positioned = nodes.filter((node) => node.x !== null && node.y !== null);
  const xs = positioned.map((node) => node.x!);
  const ys = positioned.map((node) => node.y!);
  return {
    ...fallback,
    bounds: {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    },
    nodes: allNodes,
    edges: [...edges.values()],
    unpositionedNodes: allNodes
      .filter((node) => node.x === null || node.y === null)
      .map(({ id, name }) => ({ id, name })),
  };
}

export function buildPoe2TreeArtMap(
  data: Poe2Export,
  activeSkills: Poe2Atlas,
  inactiveSkills: Poe2Atlas,
  activeMasteries: Poe2Atlas,
  inactiveMasteries: Poe2Atlas,
  frameAtlas: Poe2Atlas,
): TreeArtMap {
  const source: GameSource = 'poe2-passive';
  if (!isRecord(data.nodes)) return new Map();
  const frames = new Map<string, NodeArtStates>();
  const withNodeFrame = (
    iconFrame: TreeSpriteFrame | undefined,
    frameKey: string,
  ): TreeSpriteFrame | undefined => {
    if (!iconFrame) return undefined;
    const overlay = poe2Frame(source, frameAtlas, `frame:${frameKey}`);
    return overlay ? { ...iconFrame, overlay } : iconFrame;
  };
  for (const node of Object.values(data.nodes)) {
    if (!node || typeof node !== 'object') continue;
    if (!Number.isInteger(node.skill)) continue;
    const skillId = String(node.skill);
    if (node.isMastery) {
      if (!node.activeEffectImage) continue;
      const active = withNodeFrame(
        poe2Frame(source, activeMasteries, `masteryEffectActive:${node.activeEffectImage}`),
        'PSSkillFrameActive',
      );
      const inactive = withNodeFrame(
        poe2Frame(source, inactiveMasteries, `masteryEffectInactive:${node.activeEffectImage}`),
        'PSSkillFrame',
      );
      if (active || inactive) frames.set(skillId, { active, inactive });
      continue;
    }
    if (!node.icon) continue;
    const type = node.isKeystone ? 'keystone' : node.isNotable ? 'notable' : 'normal';
    const frameType = node.ascendancyId
      ? node.isNotable ? 'AscendancyFrameNotable' : 'AscendancyFrameNormal'
      : node.isKeystone
        ? 'KeystoneFrame'
        : node.isNotable
          ? 'NotableFrame'
          : node.isJewelSocket
            ? 'JewelFrame'
            : 'PSSkillFrame';
    const activeFrame = frameType === 'PSSkillFrame' ? 'PSSkillFrameActive' : `${frameType}Allocated`;
    const inactiveFrame = frameType === 'PSSkillFrame' ? 'PSSkillFrame' : `${frameType}Unallocated`;
    const active = withNodeFrame(
      poe2Frame(source, activeSkills, `${type}Active:${node.icon}`),
      activeFrame,
    );
    const inactive = withNodeFrame(
      poe2Frame(source, inactiveSkills, `${type}Inactive:${node.icon}`),
      inactiveFrame,
    );
    if (active || inactive) frames.set(skillId, { active, inactive });
  }
  return frames;
}

function validRect(rect: SpriteRect): boolean {
  return [rect.x, rect.y, rect.w, rect.h].every(Number.isFinite)
    && rect.x >= 0 && rect.y >= 0 && rect.w > 0 && rect.h > 0;
}

function loadTreeArt(source: GameSource): Promise<TreeArtMap> {
  let load = LOADS.get(source);
  if (!load) {
    load = (source === 'poe1-passive' ? loadPoe1() : loadPoe2()).catch(() => new Map());
    LOADS.set(source, load);
  }
  return load;
}

export interface TreeArtLookup {
  (nodeId: number | string, allocated: boolean): TreeSpriteFrame | undefined;
  /** True once the pinned export resolved, successfully or not. */
  ready: boolean;
  /** True when at least one node frame resolved. */
  available: boolean;
}

/**
 * Loads official sprite metadata. A checkout without imported exports keeps its
 * neutral artwork because the request fails into an empty map.
 *
 * `ready` and `available` let callers keep the neutral SVG render until real
 * frames exist, then switch to the canvas artwork pass.
 */
export function useOfficialTreeArtwork(source: GameSource): TreeArtLookup {
  const [state, setState] = useState<{ frames: TreeArtMap; ready: boolean }>(
    () => ({ frames: new Map(), ready: false }),
  );
  useEffect(() => {
    let active = true;
    void loadTreeArt(source).then((result) => {
      if (active) setState({ frames: result, ready: true });
    }).catch(() => {
      if (active) setState({ frames: new Map(), ready: true });
    });
    return () => { active = false; };
  }, [source]);

  return useMemo(() => {
    const lookup = ((nodeId: number | string, allocated: boolean) => {
      const node = state.frames.get(String(nodeId));
      return allocated ? node?.active ?? node?.inactive : node?.inactive ?? node?.active;
    }) as TreeArtLookup;
    lookup.ready = state.ready;
    lookup.available = state.frames.size > 0;
    return lookup;
  }, [state]);
}

/** Official ascendancy node frames (round gold frames), keyed by skill id. */
export function useOfficialPoe1AscendancyArt(ascendancyName: string): TreeArtLookup {
  const [state, setState] = useState<{ frames: TreeArtMap; ready: boolean }>(
    () => ({ frames: new Map(), ready: false }),
  );
  useEffect(() => {
    let active = true;
    setState({ frames: new Map(), ready: false });
    void loadPoe1Export().then((data) => {
      if (active) setState({ frames: buildPoe1AscendancyArtMap(data, ascendancyName), ready: true });
    }).catch(() => {
      if (active) setState({ frames: new Map(), ready: true });
    });
    return () => { active = false; };
  }, [ascendancyName]);

  return useMemo(() => {
    const lookup = ((nodeId: number | string, allocated: boolean) => {
      const node = state.frames.get(String(nodeId));
      return allocated ? node?.active ?? node?.inactive : node?.inactive ?? node?.active;
    }) as TreeArtLookup;
    lookup.ready = state.ready;
    lookup.available = state.frames.size > 0;
    return lookup;
  }, [state]);
}

/**
 * The class art and root rings for one class. Without a class the art is
 * omitted; a checkout without exports keeps an empty centre.
 */
export function useOfficialPoe2CenterBackground(
  className?: string,
): OfficialPoe2CenterBackground {
  const [background, setBackground] = useState<OfficialPoe2CenterBackground>({});
  useEffect(() => {
    let active = true;
    setBackground({});
    void Promise.all([
      loadPoe2Export(),
      loadPoe2GroupBackground(),
      className
        ? loadPoe2ClassBackground(className).catch(() => undefined)
        : Promise.resolve(undefined),
    ])
      .then(([data, groupBackground, classAtlas]) => {
        if (!active) return;
        const art = className && classAtlas
          ? buildPoe2CenterArt(classAtlas, className)
          : undefined;
        setBackground({
          ...buildPoe2CenterRings(data, groupBackground, className),
          ...(art ? { art } : {}),
        });
      })
      .catch(() => {
        if (active) setBackground({});
      });
    return () => { active = false; };
  }, [className]);
  return background;
}

/** The class art frame behind the selected ascendancy, when the class has one. */
export function useOfficialPoe2AscendancyBackground(ascendancyName: string) {
  const [background, setBackground] = useState<OfficialPoe2AscendancyBackground>();
  useEffect(() => {
    let active = true;
    setBackground(undefined);
    void loadPoe2Export()
      .then(async (data) => {
        const className = poe2AscendancyClassName(data, ascendancyName);
        if (!className) return undefined;
        const atlas = await loadPoe2ClassBackground(className);
        return buildPoe2AscendancyBackground(data, atlas, ascendancyName);
      })
      .then((result) => {
        if (active) setBackground(result);
      })
      .catch(() => {
        if (active) setBackground(undefined);
      });
    return () => { active = false; };
  }, [ascendancyName]);
  return background;
}

export function useOfficialPoe1TreeBackgrounds() {
  const [backgrounds, setBackgrounds] = useState<readonly OfficialPoe1TreeBackground[]>([]);
  useEffect(() => {
    let active = true;
    void loadPoe1Export().then((data) => {
      if (active) setBackgrounds(buildPoe1TreeBackgrounds(data));
    }).catch(() => {
      if (active) setBackgrounds([]);
    });
    return () => { active = false; };
  }, []);
  return backgrounds;
}

export function useOfficialPoe1AscendancyTopology(ascendancyName: string) {
  const [topology, setTopology] = useState<OfficialPoe1AscendancyTopology>();
  useEffect(() => {
    let active = true;
    setTopology(undefined);
    void loadPoe1Export().then((data) => {
      if (active) setTopology(buildPoe1AscendancyTopology(data, ascendancyName));
    }).catch(() => {
      if (active) setTopology({ nodes: [], edges: [], backgrounds: [] });
    });
    return () => { active = false; };
  }, [ascendancyName]);
  return topology;
}

/** Official class portrait from the pinned PoE 1 export when explicitly enabled. */
export function useOfficialAscendancyPortrait(ascendancyName: string) {
  const [frame, setFrame] = useState<TreeSpriteFrame>();
  useEffect(() => {
    let active = true;
    void loadPoe1Export().then((data) => {
      const result = buildPoe1AscendancyPortrait(data, ascendancyName);
      if (active) setFrame(result);
    }).catch(() => {
      if (active) setFrame(undefined);
    });
    return () => { active = false; };
  }, [ascendancyName]);
  return frame;
}
