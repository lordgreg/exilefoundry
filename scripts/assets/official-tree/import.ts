import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import type { OfficialTreeSource } from '../../../src/core/assets/official-tree/sources.ts';
import {
  buildOfficialTreeManifest,
  parseOfficialTreeManifest,
  serializeOfficialTreeManifest,
  splitSafeRelativePath,
  validateIndividualAssetReferences,
  validateSpritesheetPairs,
  validateTreeData,
  type OfficialTreeManifest,
  type OfficialTreeManifestFile,
} from '../../../src/core/assets/official-tree/manifest.ts';
const execFileAsync = promisify(execFile);
const OBJECT_ID_HEX = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const SOURCE_ID = /^[a-z0-9][a-z0-9-]*$/;

function sourceDirectory(cacheRoot: string, sourceId: string): string {
  if (!SOURCE_ID.test(sourceId)) throw new Error(`Invalid source id ${JSON.stringify(sourceId)}`);
  return join(cacheRoot, 'sources', sourceId);
}

function manifestPath(cacheRoot: string, sourceId: string): string {
  return join(sourceDirectory(cacheRoot, sourceId), 'manifest.json');
}

export interface GitCommandResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

export interface GitRunner {
  run(cwd: string, args: readonly string[]): Promise<GitCommandResult>;
}

export const systemGitRunner: GitRunner = {
  async run(cwd, args) {
    try {
      const { stdout, stderr } = await execFileAsync('git', [...args], {
        cwd,
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
      });
      return { code: 0, stdout, stderr };
    } catch (error) {
      const failure = error as { code?: number; stdout?: string; stderr?: string };
      return {
        code: typeof failure.code === 'number' ? failure.code : 1,
        stdout: failure.stdout ?? '',
        stderr: failure.stderr ?? (error instanceof Error ? error.message : String(error)),
      };
    }
  },
};

async function gitOutput(
  git: GitRunner,
  cwd: string,
  args: readonly string[],
  label: string,
): Promise<string> {
  const result = await git.run(cwd, args);
  if (result.code !== 0) {
    const detail = result.stderr.trim() || result.stdout.trim();
    throw new Error(`${label} failed${detail ? `: ${detail}` : ''}`);
  }
  return result.stdout.trim();
}

export function canonicalGithubRepository(url: string): string | null {
  let value = url.trim();
  if (value.startsWith('git@github.com:')) {
    value = `https://github.com/${value.slice('git@github.com:'.length)}`;
  } else if (value.startsWith('ssh://git@github.com/')) {
    value = `https://github.com/${value.slice('ssh://git@github.com/'.length)}`;
  }
  const match = /^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(value);
  if (!match) return null;
  return `github.com/${match[1].toLowerCase()}/${match[2].toLowerCase()}`;
}

function requiredCanonicalRepository(repository: string): string {
  const canonical = canonicalGithubRepository(repository);
  if (!canonical) throw new Error(`Pinned source repository is not a GitHub URL: ${repository}`);
  return canonical;
}

/**
 * Validate immutable provenance before reading export files:
 * repository root, origin identity, exact commit, exact tag commit, clean tree.
 */
export async function validatePinnedGitSource(
  source: OfficialTreeSource,
  sourceDir: string,
  git: GitRunner = systemGitRunner,
): Promise<void> {
  if (!OBJECT_ID_HEX.test(source.commit)) {
    throw new Error(`Pinned commit for ${source.id} is not a full SHA-1/SHA-256 hex object ID`);
  }
  if (source.tag !== source.patch) {
    throw new Error(`Pinned tag ${source.tag} does not match patch ${source.patch} for ${source.id}`);
  }
  let requestedReal: string;
  try {
    requestedReal = await realpath(sourceDir);
  } catch {
    throw new Error(`Source directory does not exist: ${sourceDir}`);
  }
  const toplevel = await gitOutput(git, sourceDir, ['rev-parse', '--show-toplevel'], 'git rev-parse --show-toplevel');
  const toplevelReal = await realpath(toplevel);
  if (toplevelReal !== requestedReal) {
    throw new Error('Source path must be the repository root, not a subdirectory');
  }
  const origin = await gitOutput(git, sourceDir, ['remote', 'get-url', 'origin'], 'git remote get-url origin');
  const actualRepository = canonicalGithubRepository(origin);
  const expectedRepository = requiredCanonicalRepository(source.repository);
  if (actualRepository !== expectedRepository) {
    throw new Error(`Origin ${origin} is not the pinned repository ${source.repository}`);
  }
  const head = await gitOutput(git, sourceDir, ['rev-parse', 'HEAD'], 'git rev-parse HEAD');
  if (head !== source.commit) {
    throw new Error(`HEAD ${head} does not match pinned commit ${source.commit}`);
  }
  const tagType = await gitOutput(
    git,
    sourceDir,
    ['cat-file', '-t', `refs/tags/${source.tag}`],
    `git cat-file -t refs/tags/${source.tag}`,
  );
  if (tagType !== 'tag' && tagType !== 'commit') {
    throw new Error(`refs/tags/${source.tag} is not a tag`);
  }
  const tagCommit = await gitOutput(
    git,
    sourceDir,
    ['rev-parse', '--verify', `refs/tags/${source.tag}^{commit}`],
    `git rev-parse refs/tags/${source.tag}^{commit}`,
  );
  if (tagCommit !== source.commit) {
    throw new Error(`Tag ${source.tag} points at ${tagCommit}, not pinned commit ${source.commit}`);
  }
  const status = await gitOutput(
    git,
    sourceDir,
    ['status', '--porcelain', '--untracked-files=all'],
    'git status --porcelain',
  );
  if (status !== '') {
    throw new Error('Source repository has uncommitted or untracked files; refusing to mix them into the import');
  }
}

function hashBytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function filePath(root: string, relativePath: string): string {
  const segments = splitSafeRelativePath(relativePath);
  if (!segments) throw new Error(`Unsafe relative path: ${JSON.stringify(relativePath)}`);
  return join(root, ...segments);
}

async function readRegularFile(path: string, label: string): Promise<Buffer> {
  const stats = await lstat(path);
  if (stats.isSymbolicLink()) throw new Error(`${label} must not be a symbolic link`);
  if (!stats.isFile()) throw new Error(`${label} must be a regular file`);
  return readFile(path);
}

async function assertSourceLayout(source: OfficialTreeSource, sourceDir: string): Promise<void> {
  const expectedRoot = new Set(source.sourceFiles.map((file) => file.path));
  const entries = await readdir(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '.git') continue;
    if (entry.name === 'README.md' && entry.isFile()) continue;
    if (entry.name === 'assets' && entry.isDirectory()) continue;
    if (expectedRoot.has(entry.name) && entry.isFile()) continue;
    throw new Error(`Unexpected source entry ${entry.name}; the pinned export layout must be exact`);
  }
  const assetsStats = await lstat(join(sourceDir, 'assets'));
  if (assetsStats.isSymbolicLink() || !assetsStats.isDirectory()) {
    throw new Error('Source assets must be a real directory, not a symlink');
  }
  for (const pinned of source.sourceFiles) {
    await readRegularFile(filePath(sourceDir, pinned.path), `Pinned source file ${pinned.path}`);
  }
}

interface IndividualAssetFiles {
  readonly mode: 'individual-files';
  readonly names: readonly string[];
}

interface SpritesheetAssetFiles {
  readonly mode: 'spritesheet-pairs';
  readonly json: ReadonlyMap<string, unknown>;
  readonly webpNames: readonly string[];
}

type AssetFiles = IndividualAssetFiles | SpritesheetAssetFiles;

async function readAssetFiles(
  source: OfficialTreeSource,
  sourceDir: string,
): Promise<AssetFiles> {
  const assetsDir = join(sourceDir, 'assets');
  const entries = await readdir(assetsDir, { withFileTypes: true });
  if (entries.length === 0) throw new Error('Source assets directory is empty');
  for (const entry of entries) {
    if (!entry.isFile()) {
      throw new Error(`Source assets may not contain directories, links or special files: ${entry.name}`);
    }
    const stats = await lstat(join(assetsDir, entry.name));
    if (stats.isSymbolicLink() || !stats.isFile()) {
      throw new Error(`Source asset is not a regular file: ${entry.name}`);
    }
  }
  if (source.assetMode === 'individual-files') {
    const names = entries.map((entry) => entry.name);
    for (const name of names) {
      if (!/\.(png|jpe?g|webp)$/i.test(name)) {
        throw new Error(`Unexpected individual asset file ${name}`);
      }
    }
    const lowerCaseNames = names.map((name) => name.toLowerCase());
    if (new Set(lowerCaseNames).size !== lowerCaseNames.length) {
      throw new Error('Source assets contain case-insensitive duplicate file names');
    }
    return { mode: 'individual-files', names: Object.freeze([...names].sort()) };
  }

  const json = new Map<string, unknown>();
  const webpNames: string[] = [];
  for (const entry of entries) {
    const match = /^(.+)\.(json|webp)$/i.exec(entry.name);
    if (!match) throw new Error(`Unexpected spritesheet asset file ${entry.name}`);
    const baseName = match[1];
    if (match[2].toLowerCase() === 'json') {
      const bytes = await readRegularFile(join(assetsDir, entry.name), `Spritesheet manifest ${entry.name}`);
      try {
        json.set(baseName, JSON.parse(bytes.toString('utf8')));
      } catch {
        throw new Error(`Spritesheet manifest ${entry.name} is not valid JSON`);
      }
    } else {
      webpNames.push(entry.name);
    }
  }
  return {
    mode: 'spritesheet-pairs',
    json,
    webpNames: Object.freeze([...webpNames].sort()),
  };
}

export interface PreparedOfficialTreeSource {
  readonly source: OfficialTreeSource;
  readonly sourceDir: string;
  readonly manifest: OfficialTreeManifest;
  readonly manifestText: string;
  readonly files: readonly OfficialTreeManifestFile[];
}

async function hashFile(root: string, relativePath: string): Promise<OfficialTreeManifestFile> {
  const bytes = await readRegularFile(filePath(root, relativePath), `Source file ${relativePath}`);
  return { path: relativePath, bytes: bytes.byteLength, sha256: hashBytes(bytes) };
}

/**
 * Read and validate one pinned export without writing anything. All failure
 * modes surface before staging so a previous good cache is untouched.
 */
export async function prepareOfficialTreeSource(
  source: OfficialTreeSource,
  sourceDir: string,
  git: GitRunner = systemGitRunner,
): Promise<PreparedOfficialTreeSource> {
  await validatePinnedGitSource(source, sourceDir, git);
  await assertSourceLayout(source, sourceDir);

  const files: OfficialTreeManifestFile[] = [];
  for (const pinned of source.sourceFiles) {
    const bytes = await readRegularFile(filePath(sourceDir, pinned.path), `Pinned source file ${pinned.path}`);
    const sha256 = hashBytes(bytes);
    if (sha256 !== pinned.sha256) {
      throw new Error(`Source file ${pinned.path} hash ${sha256} does not match pinned ${pinned.sha256}`);
    }
    files.push({ path: pinned.path, bytes: bytes.byteLength, sha256 });
  }

  const dataText = await readRegularFile(
    filePath(sourceDir, source.dataFile),
    `Export data file ${source.dataFile}`,
  );
  let data: unknown;
  try {
    data = JSON.parse(dataText.toString('utf8'));
  } catch {
    throw new Error(`Export data file ${source.dataFile} is not valid JSON`);
  }
  const stats = validateTreeData(source, data);
  const assets = await readAssetFiles(source, sourceDir);
  let spriteSheets: number;
  if (assets.mode === 'individual-files') {
    const sprites = data !== null && typeof data === 'object' && !Array.isArray(data)
      ? (data as { sprites?: unknown }).sprites
      : undefined;
    spriteSheets = validateIndividualAssetReferences(sprites, assets.names);
  } else {
    spriteSheets = validateSpritesheetPairs(assets.json, assets.webpNames);
  }

  const assetNames = assets.mode === 'individual-files'
    ? assets.names
    : [...assets.json.keys()].flatMap((name) => [`${name}.json`, `${name}.webp`]);
  for (const name of assetNames) {
    const relativePath = `assets/${name}`;
    files.push(await hashFile(sourceDir, relativePath));
  }

  const manifest = buildOfficialTreeManifest(source, {
    files,
    nodes: stats.nodes,
    groups: stats.groups,
    classes: stats.classes,
    spriteSheets,
  });
  return {
    source,
    sourceDir,
    manifest,
    manifestText: serializeOfficialTreeManifest(manifest),
    files: manifest.files,
  };
}

async function listStagedTree(root: string): Promise<string[]> {
  const found: string[] = [];
  const walk = async (directory: string, prefix: string): Promise<void> => {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
      const absolutePath = join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Staged output contains a symlink: ${relativePath}`);
      if (entry.isDirectory()) {
        await walk(absolutePath, relativePath);
      } else if (entry.isFile()) {
        if (relativePath !== 'manifest.json') found.push(relativePath);
      } else {
        throw new Error(`Staged output contains a special file: ${relativePath}`);
      }
    }
  };
  await walk(root, '');
  return found.sort();
}

async function verifyStagedSource(
  target: string,
  manifest: OfficialTreeManifest,
  manifestText: string,
): Promise<void> {
  const manifestBytes = await readRegularFile(join(target, 'manifest.json'), 'Staged manifest');
  if (manifestBytes.toString('utf8') !== manifestText) {
    throw new Error('Staged manifest does not match the prepared manifest');
  }
  const expected = manifest.files.map((file) => file.path).sort();
  const actual = await listStagedTree(target);
  if (actual.length !== expected.length || actual.some((path, index) => path !== expected[index])) {
    throw new Error('Staged output file list does not match the manifest');
  }
  for (const file of manifest.files) {
    const bytes = await readRegularFile(filePath(target, file.path), `Staged file ${file.path}`);
    if (bytes.byteLength !== file.bytes || hashBytes(bytes) !== file.sha256) {
      throw new Error(`Staged file ${file.path} does not match its manifest hash`);
    }
  }
}

async function stagePreparedSource(prepared: PreparedOfficialTreeSource, target: string): Promise<void> {
  await mkdir(target, { recursive: true });
  for (const file of prepared.files) {
    const destination = filePath(target, file.path);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(filePath(prepared.sourceDir, file.path), destination);
  }
  await writeFile(join(target, 'manifest.json'), prepared.manifestText, { flag: 'wx' });
  await verifyStagedSource(target, prepared.manifest, prepared.manifestText);
}

interface PublishedSource {
  readonly id: string;
  readonly target: string;
  readonly backup: string | null;
}

async function rollbackPublished(published: readonly PublishedSource[]): Promise<void> {
  for (const entry of [...published].reverse()) {
    await rm(entry.target, { recursive: true, force: true });
    if (entry.backup) await rename(entry.backup, entry.target);
  }
}

async function publishPreparedSources(
  prepared: readonly PreparedOfficialTreeSource[],
  cacheRoot: string,
): Promise<void> {
  const sourcesDir = join(cacheRoot, 'sources');
  await mkdir(sourcesDir, { recursive: true });
  const runId = `${process.pid}-${Date.now()}-${publishSequence++}`;
  const stagingRoot = join(cacheRoot, '.staging', runId);
  const backupRoot = join(cacheRoot, '.backup', runId);
  const published: PublishedSource[] = [];
  let backupSafeToRemove = false;
  try {
    for (const source of prepared) {
      const stageTarget = join(stagingRoot, source.source.id);
      await stagePreparedSource(source, stageTarget);
    }
    for (const source of prepared) {
      const target = sourceDirectory(cacheRoot, source.source.id);
      let backup: string | null = null;
      const exists = await lstat(target).then(() => true, (error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return false;
        throw error;
      });
      if (exists) {
        backup = join(backupRoot, source.source.id);
        await mkdir(dirname(backup), { recursive: true });
        await rename(target, backup);
      }
      try {
        await rename(join(stagingRoot, source.source.id), target);
      } catch (error) {
        if (backup) await rename(backup, target);
        throw error;
      }
      published.push({ id: source.source.id, target, backup });
    }
    backupSafeToRemove = true;
  } catch (error) {
    try {
      await rollbackPublished(published);
      backupSafeToRemove = true;
    } catch (rollbackError) {
      // Keep the backup directory for manual recovery rather than deleting it.
      backupSafeToRemove = false;
      throw new Error(
        `Import failed and rollback also failed: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`,
        { cause: error },
      );
    }
    throw error;
  } finally {
    await rm(stagingRoot, { recursive: true, force: true }).catch(() => undefined);
    if (backupSafeToRemove) {
      await rm(backupRoot, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

let publishSequence = 0;

export interface OfficialTreeImportRequest {
  readonly sources: readonly OfficialTreeSource[];
  readonly sourcePaths: Readonly<Record<string, string>>;
  readonly cacheRoot: string;
  readonly checkOnly?: boolean;
  readonly git?: GitRunner;
}

export interface OfficialTreeImportSourceReport {
  readonly id: string;
  readonly game: 'poe1' | 'poe2';
  readonly kind: 'passive' | 'atlas';
  readonly patch: string;
  readonly commit: string;
  readonly status: 'installed' | 'validated';
  readonly manifestPath: string | null;
  readonly files: number;
  readonly bytes: number;
}

export interface OfficialTreeImportReport {
  readonly schemaVersion: 1;
  readonly checkOnly: boolean;
  readonly cacheRoot: string;
  readonly sources: readonly OfficialTreeImportSourceReport[];
}

/**
 * Validate every requested source first, then stage and publish all of them as
 * one transaction. A failure leaves every previous `sources/<id>` intact.
 */
export async function importOfficialTreeSources(
  request: OfficialTreeImportRequest,
): Promise<OfficialTreeImportReport> {
  if (request.sources.length === 0) throw new Error('At least one pinned source is required');
  if (!request.cacheRoot) throw new Error('A cache root is required');
  const seen = new Set<string>();
  for (const source of request.sources) {
    if (seen.has(source.id)) throw new Error(`Duplicate source ${source.id}`);
    seen.add(source.id);
    const path = request.sourcePaths[source.id];
    if (!path || path.trim() === '') {
      throw new Error(`Missing local source path for ${source.id}`);
    }
  }
  for (const key of Object.keys(request.sourcePaths)) {
    if (!seen.has(key)) throw new Error(`Source path supplied for unselected source ${key}`);
  }

  const prepared: PreparedOfficialTreeSource[] = [];
  for (const source of request.sources) {
    prepared.push(await prepareOfficialTreeSource(
      source,
      resolve(request.sourcePaths[source.id]),
      request.git ?? systemGitRunner,
    ));
  }

  if (request.checkOnly) {
    return {
      schemaVersion: 1,
      checkOnly: true,
      cacheRoot: request.cacheRoot,
      sources: prepared.map((entry) => ({
        id: entry.source.id,
        game: entry.source.game,
        kind: entry.source.kind,
        patch: entry.source.patch,
        commit: entry.source.commit,
        status: 'validated',
        manifestPath: null,
        files: entry.files.length,
        bytes: entry.files.reduce((sum, file) => sum + file.bytes, 0),
      })),
    };
  }

  await publishPreparedSources(prepared, request.cacheRoot);
  return {
    schemaVersion: 1,
    checkOnly: false,
    cacheRoot: request.cacheRoot,
    sources: prepared.map((entry) => ({
      id: entry.source.id,
      game: entry.source.game,
      kind: entry.source.kind,
      patch: entry.source.patch,
      commit: entry.source.commit,
      status: 'installed',
      manifestPath: manifestPath(request.cacheRoot, entry.source.id),
      files: entry.files.length,
      bytes: entry.files.reduce((sum, file) => sum + file.bytes, 0),
    })),
  };
}

/** Ensure the imported manifest is exactly the one the catalog pins. */
export async function readInstalledManifest(
  cacheRoot: string,
  source: OfficialTreeSource,
): Promise<OfficialTreeManifest> {
  const text = await readFile(manifestPath(cacheRoot, source.id), 'utf8');
  return parseOfficialTreeManifest(text, source);
}

export interface ImportArguments {
  readonly sourcePaths: Readonly<Record<string, string>>;
  readonly cacheRoot: string | null;
  readonly checkOnly: boolean;
  readonly help: boolean;
}

export const IMPORT_USAGE = [
  'Usage: node scripts/assets/import-official-tree.mjs --source <id>=<path> [--source ...] [--cache-root <dir>] [--check]',
  '',
  'Sources: poe1-passive, poe1-atlas, poe2-passive',
  'Default cache: ${XDG_CACHE_HOME:-$HOME/.cache}/opencode/exilefoundry/official-assets',
].join('\n');

export function parseImportArguments(argv: readonly string[]): ImportArguments {
  const sourcePaths: Record<string, string> = {};
  let cacheRoot: string | null = null;
  let checkOnly = false;
  let help = false;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const takeValue = (): string => {
      const equals = argument.indexOf('=');
      if (equals !== -1) return argument.slice(equals + 1);
      const next = argv[index + 1];
      if (next === undefined) throw new Error(`${argument} requires a value`);
      index += 1;
      return next;
    };
    if (argument === '--help' || argument === '-h') {
      help = true;
    } else if (argument === '--check') {
      checkOnly = true;
    } else if (argument === '--cache-root' || argument.startsWith('--cache-root=')) {
      cacheRoot = takeValue();
    } else if (argument === '--source' || argument.startsWith('--source=')) {
      const value = takeValue();
      const equals = value.indexOf('=');
      if (equals <= 0 || equals === value.length - 1) {
        throw new Error('--source must be <id>=<path>');
      }
      const id = value.slice(0, equals);
      const path = value.slice(equals + 1);
      if (sourcePaths[id]) throw new Error(`Duplicate --source ${id}`);
      sourcePaths[id] = path;
    } else {
      throw new Error(`Unknown argument ${argument}`);
    }
  }
  return { sourcePaths, cacheRoot, checkOnly, help };
}
