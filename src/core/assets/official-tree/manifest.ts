import type { OfficialTreeSource } from './sources.ts';

/**
 * Deterministic manifest for one imported official tree export.
 *
 * The manifest is the only file the development server trusts. It records the
 * pinned source identity, the local-only permission scope, the exact byte size
 * and SHA-256 of every cached file, and deterministic inventory counts. It has
 * no timestamp: the same source bytes must always produce the same manifest.
 */

export interface OfficialTreeManifestFile {
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
}

export interface OfficialTreeManifestInventory {
  readonly dataFiles: number;
  readonly assetFiles: number;
  readonly totalFiles: number;
  readonly totalBytes: number;
  readonly nodes: number;
  readonly groups: number;
  readonly classes: number;
  readonly spriteSheets: number;
}

export interface OfficialTreeManifestPermissions {
  readonly scope: 'public-fan-content';
  readonly localCache: 'allowed';
  readonly localDevDisplay: 'allowed';
  readonly publicHosting: 'allowed';
  readonly publicDisplay: 'allowed';
  readonly redistribution: 'allowed';
  readonly commercialUse: 'prohibited';
  readonly conversion: 'unresolved';
}

export interface OfficialTreeManifestSource {
  readonly id: string;
  readonly game: 'poe1' | 'poe2';
  readonly kind: 'passive' | 'atlas';
  readonly title: string;
  readonly patch: string;
  readonly repository: string;
  readonly tag: string;
  readonly commit: string;
  readonly originUrl: string;
  readonly localUseOnly: false;
  readonly publicRedistribution: true;
  readonly publicDisplay: true;
}

export interface OfficialTreeManifest {
  readonly schemaVersion: 1;
  readonly source: OfficialTreeManifestSource;
  readonly permissions: OfficialTreeManifestPermissions;
  readonly categories: {
    readonly present: readonly string[];
    readonly absent: readonly string[];
  };
  readonly inventory: OfficialTreeManifestInventory;
  readonly files: readonly OfficialTreeManifestFile[];
}

export interface OfficialTreeManifestInput {
  readonly files: readonly OfficialTreeManifestFile[];
  readonly nodes: number;
  readonly groups: number;
  readonly classes: number;
  readonly spriteSheets: number;
}

export const OFFICIAL_TREE_PERMISSIONS: OfficialTreeManifestPermissions = Object.freeze({
  scope: 'public-fan-content',
  localCache: 'allowed',
  localDevDisplay: 'allowed',
  publicHosting: 'allowed',
  publicDisplay: 'allowed',
  redistribution: 'allowed',
  commercialUse: 'prohibited',
  conversion: 'unresolved',
});

const SHA256_HEX = /^[0-9a-f]{64}$/;

/** A safe POSIX-style relative path with no empty, dot or parent segments. */
export function isSafeRelativePath(value: string): boolean {
  return splitSafeRelativePath(value) !== null;
}

export function splitSafeRelativePath(value: string): readonly string[] | null {
  if (typeof value !== 'string' || value.length === 0 || value.startsWith('/')) return null;
  if (value.includes('\\') || value.includes('\0')) return null;
  const segments = value.split('/');
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    return null;
  }
  return Object.freeze(segments);
}

function isSafeFileName(value: string): boolean {
  return value.length > 0
    && value !== '.'
    && value !== '..'
    && !value.includes('/')
    && !value.includes('\\')
    && !value.includes('\0');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function assertString(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
}

function assertStringArray(value: unknown, label: string): asserts value is readonly string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string' || entry.length === 0)) {
    throw new Error(`${label} must be an array of non-empty strings`);
  }
}

function comparePaths(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function normalizeFiles(files: readonly OfficialTreeManifestFile[]): OfficialTreeManifestFile[] {
  const normalized = files.map((file) => {
    if (!isSafeRelativePath(file.path)) {
      throw new Error(`Manifest file path is not a safe relative path: ${JSON.stringify(file.path)}`);
    }
    if (!isNonNegativeInteger(file.bytes)) {
      throw new Error(`Manifest file byte count is invalid: ${file.path}`);
    }
    if (typeof file.sha256 !== 'string' || !SHA256_HEX.test(file.sha256)) {
      throw new Error(`Manifest file hash is invalid: ${file.path}`);
    }
    return { path: file.path, bytes: file.bytes, sha256: file.sha256 };
  });
  normalized.sort((a, b) => comparePaths(a.path, b.path));
  for (let index = 1; index < normalized.length; index += 1) {
    if (normalized[index - 1].path === normalized[index].path) {
      throw new Error(`Manifest contains duplicate file path: ${normalized[index].path}`);
    }
  }
  if (normalized.length === 0) throw new Error('Manifest must contain at least one file');
  return normalized;
}

export function buildOfficialTreeManifest(
  source: OfficialTreeSource,
  input: OfficialTreeManifestInput,
): OfficialTreeManifest {
  if (source.tag !== source.patch) {
    throw new Error(`Source ${source.id} tag ${source.tag} does not match patch ${source.patch}`);
  }
  const files = normalizeFiles(input.files);
  const byPath = new Map(files.map((file) => [file.path, file]));
  const presentCategories = [...source.categories.present];
  const absentCategories = [...source.categories.absent];
  if (presentCategories.length === 0) throw new Error('Source must declare at least one present category');
  const categorySet = new Set(presentCategories);
  if (categorySet.size !== presentCategories.length) {
    throw new Error('Source contains duplicate present categories');
  }
  if (absentCategories.some((category) => categorySet.has(category))) {
    throw new Error('Source present and absent categories overlap');
  }
  for (const pinned of source.sourceFiles) {
    const imported = byPath.get(pinned.path);
    if (!imported) throw new Error(`Manifest is missing pinned source file ${pinned.path}`);
    if (imported.sha256 !== pinned.sha256) {
      throw new Error(`Manifest source file ${pinned.path} does not match its pinned hash`);
    }
  }
  const dataFiles = source.sourceFiles.length;
  if (files.length < dataFiles) throw new Error('Manifest has fewer files than pinned source data');
  if (!isNonNegativeInteger(input.nodes) || input.nodes === 0) {
    throw new Error('Manifest node count must be a positive integer');
  }
  if (!isNonNegativeInteger(input.groups) || input.groups === 0) {
    throw new Error('Manifest group count must be a positive integer');
  }
  if (!isNonNegativeInteger(input.classes) || !isNonNegativeInteger(input.spriteSheets)) {
    throw new Error('Manifest class and spritesheet counts must be non-negative integers');
  }
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
  return {
    schemaVersion: 1,
    source: {
      id: source.id,
      game: source.game,
      kind: source.kind,
      title: source.title,
      patch: source.patch,
      repository: source.repository,
      tag: source.tag,
      commit: source.commit,
      originUrl: `${source.repository}.git`,
      localUseOnly: false,
      publicRedistribution: true,
      publicDisplay: true,
    },
    permissions: { ...OFFICIAL_TREE_PERMISSIONS },
    categories: {
      present: presentCategories,
      absent: absentCategories,
    },
    inventory: {
      dataFiles,
      assetFiles: files.length - dataFiles,
      totalFiles: files.length,
      totalBytes,
      nodes: input.nodes,
      groups: input.groups,
      classes: input.classes,
      spriteSheets: input.spriteSheets,
    },
    files,
  };
}

/** Serialize with a fixed key order and sorted files so runs are byte-identical. */
export function serializeOfficialTreeManifest(manifest: OfficialTreeManifest): string {
  const normalized = normalizeManifest(manifest);
  const document = {
    schemaVersion: 1,
    source: {
      id: normalized.source.id,
      game: normalized.source.game,
      kind: normalized.source.kind,
      title: normalized.source.title,
      patch: normalized.source.patch,
      repository: normalized.source.repository,
      tag: normalized.source.tag,
      commit: normalized.source.commit,
      originUrl: normalized.source.originUrl,
      localUseOnly: false,
      publicRedistribution: true,
      publicDisplay: true,
    },
    permissions: {
      scope: normalized.permissions.scope,
      localCache: normalized.permissions.localCache,
      localDevDisplay: normalized.permissions.localDevDisplay,
      publicHosting: normalized.permissions.publicHosting,
      publicDisplay: normalized.permissions.publicDisplay,
      redistribution: normalized.permissions.redistribution,
      commercialUse: normalized.permissions.commercialUse,
      conversion: normalized.permissions.conversion,
    },
    categories: {
      present: [...normalized.categories.present],
      absent: [...normalized.categories.absent],
    },
    inventory: {
      dataFiles: normalized.inventory.dataFiles,
      assetFiles: normalized.inventory.assetFiles,
      totalFiles: normalized.inventory.totalFiles,
      totalBytes: normalized.inventory.totalBytes,
      nodes: normalized.inventory.nodes,
      groups: normalized.inventory.groups,
      classes: normalized.inventory.classes,
      spriteSheets: normalized.inventory.spriteSheets,
    },
    files: normalized.files.map((file) => ({
      path: file.path,
      bytes: file.bytes,
      sha256: file.sha256,
    })),
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}

export function parseOfficialTreeManifest(
  text: string,
  expectedSource?: OfficialTreeSource,
): OfficialTreeManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Manifest is not valid JSON');
  }
  return normalizeManifest(parsed, expectedSource);
}

function normalizeManifest(
  value: unknown,
  expectedSource?: OfficialTreeSource,
): OfficialTreeManifest {
  if (!isPlainObject(value) || value.schemaVersion !== 1) {
    throw new Error('Manifest schemaVersion must be 1');
  }
  const source = value.source;
  if (!isPlainObject(source)) throw new Error('Manifest source must be an object');
  assertString(source.id, 'Manifest source.id');
  assertString(source.game, 'Manifest source.game');
  assertString(source.kind, 'Manifest source.kind');
  assertString(source.title, 'Manifest source.title');
  assertString(source.patch, 'Manifest source.patch');
  assertString(source.repository, 'Manifest source.repository');
  assertString(source.tag, 'Manifest source.tag');
  assertString(source.commit, 'Manifest source.commit');
  assertString(source.originUrl, 'Manifest source.originUrl');
  if (source.localUseOnly !== false || source.publicRedistribution !== true
    || source.publicDisplay !== true) {
    throw new Error('Manifest source must record the approved public fan-content rights');
  }
  if (source.game !== 'poe1' && source.game !== 'poe2') {
    throw new Error('Manifest source.game must be poe1 or poe2');
  }
  if (source.kind !== 'passive' && source.kind !== 'atlas') {
    throw new Error('Manifest source.kind must be passive or atlas');
  }
  if (source.tag !== source.patch) {
    throw new Error('Manifest source tag and patch must match');
  }
  const permissions = value.permissions;
  if (!isPlainObject(permissions)) throw new Error('Manifest permissions must be an object');
  for (const [key, expected] of Object.entries(OFFICIAL_TREE_PERMISSIONS)) {
    if (permissions[key] !== expected) {
      throw new Error(`Manifest permission ${key} does not match the local-only policy`);
    }
  }
  const categories = value.categories;
  if (!isPlainObject(categories)) throw new Error('Manifest categories must be an object');
  const present: unknown = categories.present;
  const absent: unknown = categories.absent;
  assertStringArray(present, 'Manifest categories.present');
  assertStringArray(absent, 'Manifest categories.absent');
  if (present.length === 0) throw new Error('Manifest categories.present cannot be empty');
  const overlap = present.filter((category) => absent.includes(category));
  if (overlap.length > 0) {
    throw new Error(`Manifest categories overlap: ${overlap.join(', ')}`);
  }
  const inventory = value.inventory;
  if (!isPlainObject(inventory)) throw new Error('Manifest inventory must be an object');
  const readCount = (field: string): number => {
    const count = inventory[field];
    if (!isNonNegativeInteger(count)) {
      throw new Error(`Manifest inventory.${field} must be a non-negative integer`);
    }
    return count;
  };
  const dataFiles = readCount('dataFiles');
  const assetFiles = readCount('assetFiles');
  const totalFiles = readCount('totalFiles');
  const manifestTotalBytes = readCount('totalBytes');
  const nodes = readCount('nodes');
  const groups = readCount('groups');
  const classes = readCount('classes');
  const spriteSheets = readCount('spriteSheets');
  if (nodes === 0 || groups === 0) {
    throw new Error('Manifest inventory must contain nodes and groups');
  }
  if (!Array.isArray(value.files) || value.files.length === 0) {
    throw new Error('Manifest files must be a non-empty array');
  }
  const files = normalizeFiles(value.files.map((file) => {
    if (!isPlainObject(file)) throw new Error('Manifest file entry must be an object');
    return {
      path: file.path as string,
      bytes: file.bytes as number,
      sha256: file.sha256 as string,
    };
  }));
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
  if (totalFiles !== files.length) {
    throw new Error('Manifest inventory.totalFiles does not match its file list');
  }
  if (manifestTotalBytes !== totalBytes) {
    throw new Error('Manifest inventory.totalBytes does not match its file list');
  }
  if (dataFiles + assetFiles !== totalFiles) {
    throw new Error('Manifest inventory data/asset counts do not sum to totalFiles');
  }
  if (dataFiles === 0) throw new Error('Manifest must include pinned data files');
  if (expectedSource) {
    const mismatches: string[] = [];
    if (source.id !== expectedSource.id) mismatches.push('id');
    if (source.game !== expectedSource.game) mismatches.push('game');
    if (source.kind !== expectedSource.kind) mismatches.push('kind');
    if (source.patch !== expectedSource.patch) mismatches.push('patch');
    if (source.repository !== expectedSource.repository) mismatches.push('repository');
    if (source.tag !== expectedSource.tag) mismatches.push('tag');
    if (source.commit !== expectedSource.commit) mismatches.push('commit');
    if (source.originUrl !== `${expectedSource.repository}.git`) mismatches.push('originUrl');
    if (mismatches.length > 0) {
      throw new Error(`Manifest does not match pinned source ${expectedSource.id}: ${mismatches.join(', ')}`);
    }
    if (dataFiles !== expectedSource.sourceFiles.length) {
      throw new Error('Manifest data file count does not match the pinned source');
    }
    const byPath = new Map(files.map((file) => [file.path, file]));
    for (const pinned of expectedSource.sourceFiles) {
      if (byPath.get(pinned.path)?.sha256 !== pinned.sha256) {
        throw new Error(`Manifest does not bind pinned source file ${pinned.path}`);
      }
    }
  }
  return {
    schemaVersion: 1,
    source: {
      id: source.id,
      game: source.game,
      kind: source.kind,
      title: source.title,
      patch: source.patch,
      repository: source.repository,
      tag: source.tag,
      commit: source.commit,
      originUrl: source.originUrl,
      localUseOnly: false,
      publicRedistribution: true,
      publicDisplay: true,
    },
    permissions: {
      scope: OFFICIAL_TREE_PERMISSIONS.scope,
      localCache: OFFICIAL_TREE_PERMISSIONS.localCache,
      localDevDisplay: OFFICIAL_TREE_PERMISSIONS.localDevDisplay,
      publicHosting: OFFICIAL_TREE_PERMISSIONS.publicHosting,
      publicDisplay: OFFICIAL_TREE_PERMISSIONS.publicDisplay,
      redistribution: OFFICIAL_TREE_PERMISSIONS.redistribution,
      commercialUse: OFFICIAL_TREE_PERMISSIONS.commercialUse,
      conversion: OFFICIAL_TREE_PERMISSIONS.conversion,
    },
    categories: {
      present: [...present],
      absent: [...absent],
    },
    inventory: {
      dataFiles,
      assetFiles,
      totalFiles,
      totalBytes: manifestTotalBytes,
      nodes,
      groups,
      classes,
      spriteSheets,
    },
    files,
  };
}

export interface OfficialTreeDataStats {
  readonly nodes: number;
  readonly groups: number;
  readonly classes: number;
}

/**
 * Validate the export's tree data shape against its pinned game and export
 * kind. This is the game/patch pairing guard: a PoE 2 tree cannot be imported
 * as a PoE 1 source, and an Atlas export cannot be imported as a passive tree.
 */
export function validateTreeData(source: OfficialTreeSource, data: unknown): OfficialTreeDataStats {
  if (!isPlainObject(data)) throw new Error('Export data.json must be a JSON object');
  const expectedTree = source.kind === 'atlas' ? 'Atlas' : 'Default';
  if (data.tree !== expectedTree) {
    throw new Error(`Export tree ${JSON.stringify(data.tree)} does not match ${source.kind} source`);
  }
  const nodes = isPlainObject(data.nodes) ? Object.keys(data.nodes).length : 0;
  const groups = isPlainObject(data.groups) ? Object.keys(data.groups).length : 0;
  if (nodes === 0) throw new Error('Export data.json has no nodes');
  if (groups === 0) throw new Error('Export data.json has no groups');
  const classes = Array.isArray(data.classes) ? data.classes.length : 0;
  if (source.game === 'poe1') {
    if (!isPlainObject(data.sprites) || Object.keys(data.sprites).length === 0) {
      throw new Error('PoE 1 export must contain a non-empty sprites object');
    }
    if (source.kind === 'passive' && classes === 0) {
      throw new Error('PoE 1 passive export must contain classes');
    }
    if (source.kind === 'atlas' && 'classes' in data) {
      throw new Error('PoE 1 Atlas export must not contain passive classes');
    }
  } else {
    const hasEdgeSource = Array.isArray(data.edges)
      || (isPlainObject(data.nodes) && Object.values(data.nodes).some((node) =>
        isPlainObject(node) && (Array.isArray(node.out) || Array.isArray(node.connections))));
    if (!hasEdgeSource) {
      throw new Error('PoE 2 export must contain an edges array or per-node connections');
    }
    if (classes === 0) throw new Error('PoE 2 export must contain classes');
    if ('sprites' in data) {
      throw new Error('PoE 2 export must not use the PoE 1 sprites object');
    }
  }
  return { nodes, groups, classes };
}

function fileNameFromSpriteReference(reference: string): string {
  const withoutQuery = reference.split(/[?#]/, 1)[0];
  const segment = withoutQuery.slice(withoutQuery.lastIndexOf('/') + 1);
  if (!isSafeFileName(segment)) {
    throw new Error(`Sprite reference does not end in a safe file name: ${reference}`);
  }
  return segment;
}

/**
 * Collect the local file names referenced by a PoE 1 `sprites` object.
 *
 * Export JSON embeds absolute CDN URLs. This function uses only the final path
 * segment to locate the matching local file; it never resolves or requests the
 * URL.
 */
export function collectSpriteReferenceNames(sprites: unknown): string[] {
  const names = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const child of value) visit(child);
      return;
    }
    if (!isPlainObject(value)) return;
    for (const [key, child] of Object.entries(value)) {
      if (key === 'filename' && typeof child === 'string') {
        names.add(fileNameFromSpriteReference(child));
      } else {
        visit(child);
      }
    }
  };
  visit(sprites);
  return [...names].sort(comparePaths);
}

/** Require a one-to-one match between referenced sprites and local files. */
export function validateIndividualAssetReferences(
  sprites: unknown,
  assetNames: readonly string[],
): number {
  const referenced = collectSpriteReferenceNames(sprites);
  if (referenced.length === 0) throw new Error('Export sprites reference no local files');
  for (const name of assetNames) {
    if (!isSafeFileName(name)) throw new Error(`Asset directory contains an unsafe name: ${name}`);
  }
  const local = [...new Set(assetNames)].sort(comparePaths);
  const missing = referenced.filter((name) => !local.includes(name));
  const unreferenced = local.filter((name) => !referenced.includes(name));
  if (missing.length > 0) {
    throw new Error(`Export references missing local assets: ${missing.join(', ')}`);
  }
  if (unreferenced.length > 0) {
    throw new Error(`Export contains unreferenced local assets: ${unreferenced.join(', ')}`);
  }
  return referenced.length;
}

/**
 * Validate PoE 2 spritesheet pairs. Each `<name>.json` must declare
 * `meta.image` as `<name>.webp`, and every webp must have a JSON manifest.
 * Files remain untouched; tile coordinates stay in the external JSON.
 */
export function validateSpritesheetPairs(
  jsonManifests: ReadonlyMap<string, unknown>,
  webpNames: readonly string[],
): number {
  if (jsonManifests.size === 0) throw new Error('Export has no spritesheet manifests');
  const expectedWebp = [...jsonManifests.keys()].map((name) => `${name}.webp`).sort(comparePaths);
  const localWebp = [...new Set(webpNames)].sort(comparePaths);
  const missing = expectedWebp.filter((name) => !localWebp.includes(name));
  const unreferenced = localWebp.filter((name) => !expectedWebp.includes(name));
  if (missing.length > 0) throw new Error(`Spritesheet manifests miss graphics: ${missing.join(', ')}`);
  if (unreferenced.length > 0) throw new Error(`Spritesheets have no manifest: ${unreferenced.join(', ')}`);
  for (const [name, manifest] of jsonManifests) {
    if (!isPlainObject(manifest)) throw new Error(`Spritesheet ${name}.json must be an object`);
    const meta = manifest.meta;
    if (!isPlainObject(meta)) throw new Error(`Spritesheet ${name}.json has no meta object`);
    const image = meta.image;
    if (typeof image !== 'string' || !isSafeFileName(image)) {
      throw new Error(`Spritesheet ${name}.json has an unsafe meta.image`);
    }
    if (image !== `${name}.webp`) {
      throw new Error(`Spritesheet ${name}.json points at ${image} instead of ${name}.webp`);
    }
    const frames = manifest.frames;
    if (!isPlainObject(frames) || Object.keys(frames).length === 0) {
      throw new Error(`Spritesheet ${name}.json has no frames`);
    }
    for (const [frameName, entry] of Object.entries(frames)) {
      if (!isPlainObject(entry) || !isPlainObject(entry.frame)) {
        throw new Error(`Spritesheet ${name}.json frame ${frameName} is malformed`);
      }
      const { x, y, w, h } = entry.frame;
      if (![x, y, w, h].every((value) => typeof value === 'number' && Number.isFinite(value))
        || (w as number) <= 0 || (h as number) <= 0) {
        throw new Error(`Spritesheet ${name}.json frame ${frameName} has an invalid rectangle`);
      }
    }
  }
  return jsonManifests.size;
}
