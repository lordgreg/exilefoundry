#!/usr/bin/env node
/**
 * Shared item artwork pipeline for PoE 1 and PoE 2.
 * `refresh` resolves guide equipment against pinned RePoE metadata and writes
 * the manifest + gitignored cache. `import` verifies every selected asset at
 * build time. `check` reports the official-to-fallback resolution coverage.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parsePoe1IconManifest,
  poe1IconKey,
  poe1IconUrl,
  POE1_ICON_CACHE_DIR,
  POE1_ICON_CDN_ROOT,
  type Poe1IconEntry,
  type Poe1IconManifest,
} from '../../../src/core/assets/poe1-icons.ts';
import {
  buildRepoeIconIndex,
  resolveRef,
  type ResolvedPoe1Icon,
} from '../../../src/core/assets/poe1-icons-resolve.ts';
import { collectPoe1IconRefs, collectPoe2IconRefs } from './collect.ts';
import { POE2_ICON_CACHE_DIR, POE2_ICON_CDN_ROOT, POE2_ICON_COMMIT, parsePoe2IconManifest, poe2IconSourceUrl, filterPoe2EquipmentMetadata, normalizePoe2IconArtPath, resolvePoe2GemArtPaths } from '../../../src/core/assets/poe2-icons.ts';
import { pngPixelSha256 } from './png.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const GAME = process.argv[2] === 'poe2' ? 'poe2' : 'poe1';
const IS_POE2 = GAME === 'poe2';
const BUILDS_DIR = resolve(ROOT, IS_POE2 ? 'src/builds-poe2' : 'src/builds-poe1');
const MANIFEST_PATH = resolve(ROOT, `src/generated/${GAME}/icons.json`);
const CDN_ROOT = IS_POE2 ? POE2_ICON_CDN_ROOT : POE1_ICON_CDN_ROOT;
const collectRefs = IS_POE2 ? collectPoe2IconRefs : collectPoe1IconRefs;
const parseManifest = IS_POE2 ? parsePoe2IconManifest : parsePoe1IconManifest;
const BASE_TYPES_PATH = resolve(ROOT, 'src/core/data/base-types.json');
const DEFAULT_CACHE_ROOT = resolve(ROOT, IS_POE2 ? POE2_ICON_CACHE_DIR : POE1_ICON_CACHE_DIR);
const CONCURRENCY = 6;
const ATTEMPTS = 3;

type Command = 'refresh' | 'import' | 'check';

interface Options {
  readonly command: Command;
  readonly cacheRoot: string;
}

function parseArguments(argv: readonly string[]): Options {
  const [command, ...rest] = argv;
  if (command !== 'refresh' && command !== 'import' && command !== 'check') {
    throw new Error(`Usage: ${GAME}-icons <refresh|import|check> [--cache-root <dir>]`);
  }
  let cacheRoot = DEFAULT_CACHE_ROOT;
  for (let index = 0; index < rest.length; index += 1) {
    const argument = rest[index]!;
    if (argument.startsWith('--cache-root=')) cacheRoot = resolve(argument.slice('--cache-root='.length));
    else if (argument === '--cache-root') {
      const value = rest[index + 1];
      if (!value) throw new Error('--cache-root requires a value');
      cacheRoot = resolve(value);
      index += 1;
    } else throw new Error(`Unknown argument ${argument}`);
  }
  return { command, cacheRoot };
}

async function main(): Promise<void> {
  const options = parseArguments(process.argv.slice(IS_POE2 ? 3 : 2));
  const report = options.command === 'refresh'
    ? await refresh(options)
    : options.command === 'import'
      ? await importIcons(options)
      : await check(options);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

async function refresh(options: Options): Promise<Record<string, unknown>> {
  const refs = await collectRefs(BUILDS_DIR);
  const [baseItems, uniques] = await loadSourceMetadata();
  const skillGems = IS_POE2 ? await loadPoe2SkillMetadata() : null;
  const index = buildRepoeIconIndex(
    IS_POE2 ? filterPoe2EquipmentMetadata(baseItems) : baseItems,
    IS_POE2 ? filterPoe2EquipmentMetadata(uniques) : uniques,
  );
  const resolved: ResolvedPoe1Icon[] = [];
  const fallback: string[] = [];
  for (const ref of refs) {
    const normalized = IS_POE2 && ref.kind === 'base' ? { ...ref, name: ref.name.replace(/^Rare /, '') } : ref;
    const gemArt = IS_POE2 && ref.kind === 'gem'
      ? resolvePoe2GemArtPaths(baseItems, skillGems, ref.name)
      : null;
    const hit = IS_POE2 && ref.kind === 'gem'
      ? (gemArt ? { ...ref, ...gemArt } : null)
      : resolveRef(normalized, index);
    if (hit) resolved.push({ ...hit, name: ref.name, artPath: IS_POE2 ? normalizePoe2IconArtPath(hit.artPath) : hit.artPath });
    else fallback.push(poe1IconKey(ref.kind, ref.name));
  }

  const byArtPath = new Map<string, ResolvedPoe1Icon[]>();
  for (const icon of resolved) {
    const list = byArtPath.get(icon.artPath) ?? [];
    list.push(icon);
    byArtPath.set(icon.artPath, list);
  }

  // Only the immutable PoE 2 pin permits reusing a previously verified
  // image during refresh. PoE 1's mutable CDN is queried on every refresh.
  const previous = new Map<string, Poe1IconEntry>();
  if (IS_POE2 && existsSync(MANIFEST_PATH)) {
    const manifest = parsePoe1IconManifest(JSON.parse(await readFile(MANIFEST_PATH, 'utf8')));
    // An older immutable pin is legitimate during candidate adoption. Never
    // reuse its pixel hashes as evidence for the newly pinned commit.
    if (manifest.source === CDN_ROOT) {
      for (const entry of Object.values(manifest.icons)) previous.set(entry.artPath, entry);
    }
  }
  const files = assignFileNames([...byArtPath.keys()].sort(), previous);
  const downloads = await mapLimit([...byArtPath.keys()].sort(), CONCURRENCY, async (artPath) => {
    try {
      const existing = previous.get(artPath);
      if (existing) {
        try {
          const body = await readFile(join(options.cacheRoot, existing.file));
          if (pngPixelSha256(body) === existing.pixelSha256) {
            if (existing.file !== files.get(artPath)) await writeAtomic(join(options.cacheRoot, files.get(artPath)!), body);
            return { artPath, pixelSha256: existing.pixelSha256, bytes: body.byteLength };
          }
        } catch { /* Missing or corrupt cache is fetched and verified below. */ }
      }
      const { body, pixelSha256 } = await downloadIcon(artPath);
      if (existing && pixelSha256 !== existing.pixelSha256) throw new Error(`Immutable PoE 2 artwork changed upstream (${artPath})`);
      await writeAtomic(join(options.cacheRoot, files.get(artPath)!), body);
      return { artPath, pixelSha256, bytes: body.byteLength };
    } catch (error) {
      if (!(error instanceof MissingArtworkError)) throw error;
      for (const ref of byArtPath.get(artPath) ?? []) fallback.push(poe1IconKey(ref.kind, ref.name));
      return null;
    }
  });
  const successful = downloads.filter((entry) => entry !== null);
  const downloaded = new Map(successful.map((entry) => [entry.artPath, entry]));

  const icons: Record<string, Poe1IconEntry> = {};
  for (const icon of resolved) {
    const file = files.get(icon.artPath)!;
    const bytes = downloaded.get(icon.artPath);
    if (!bytes) continue;
    icons[poe1IconKey(icon.kind, icon.name)] = Object.freeze({
      kind: icon.kind,
      name: icon.name,
      file,
      artPath: icon.artPath,
      pixelSha256: bytes.pixelSha256,
      bytes: bytes.bytes,
      artVia: icon.artVia,
    });
  }
  const manifest: Poe1IconManifest = {
    schemaVersion: 1,
    source: CDN_ROOT,
    retrievedAt: new Date().toISOString(),
    icons: sortKeys(icons),
  };
  await writeAtomic(MANIFEST_PATH, Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`));

  return {
    command: 'refresh',
    manifest: MANIFEST_PATH,
    cacheRoot: options.cacheRoot,
    references: refs.length,
    files: successful.length,
    bytes: successful.reduce((total, entry) => total + entry.bytes, 0),
    fallback: fallback.sort(),
    reused: resolved.filter((icon) => icon.artVia === 'base-gem').map((icon) => `${icon.kind}:${icon.name}`),
  };
}

async function importIcons(options: Options): Promise<Record<string, unknown>> {
  const manifest = parseManifest(JSON.parse(await readFile(MANIFEST_PATH, 'utf8')));
  const files = new Map<string, Poe1IconEntry>();
  for (const entry of Object.values(manifest.icons)) {
    if (!files.has(entry.file)) files.set(entry.file, entry);
  }

  const results = await mapLimit([...files.entries()].sort(([a], [b]) => a.localeCompare(b)), CONCURRENCY,
    async ([file, entry]) => {
      const target = join(options.cacheRoot, file);
      if (existsSync(target)) {
        const existing = await readFile(target);
        try {
          if (pngPixelSha256(existing) === entry.pixelSha256) return { file, state: 'cached' as const };
        } catch { /* Corrupt cached images are replaced by a verified download. */ }
      }
      try {
        const { body, pixelSha256: actual } = await downloadIcon(entry.artPath);
        if (actual !== entry.pixelSha256) {
          throw new Error(`artwork changed upstream (${entry.artPath}); run \`npm run icons:refresh:${GAME}\``);
        }
        await writeAtomic(target, body);
        return { file, state: 'imported' as const };
      } catch (error) {
        // Missing official artwork is covered by the UI fallback, but do not
        // silently tolerate authorization, transport or integrity failures.
        if (error instanceof MissingArtworkError) {
          await unlink(target).catch((unlinkError: NodeJS.ErrnoException) => {
            if (unlinkError.code !== 'ENOENT') throw unlinkError;
          });
          return { file, state: 'unavailable' as const, reason: message(error) };
        }
        return { file, state: 'failed' as const, reason: message(error) };
      }
    });

  const failed = results.filter((result) => result.state === 'failed');
  if (failed.length > 0) {
    throw new Error(`Failed to import ${failed.length} icon${failed.length === 1 ? '' : 's'}:\n`
      + failed.map((result) => `  - ${result.file}: ${result.reason}`).join('\n'));
  }
  return {
    command: 'import',
    cacheRoot: options.cacheRoot,
    files: results.length,
    imported: results.filter((result) => result.state === 'imported').length,
    cached: results.filter((result) => result.state === 'cached').length,
    unavailable: results.filter((result) => result.state === 'unavailable').map((result) => result.file),
  };
}

async function check(options: Options): Promise<Record<string, unknown>> {
  const manifest = parseManifest(JSON.parse(await readFile(MANIFEST_PATH, 'utf8')));
  const refs = await collectRefs(BUILDS_DIR);
  const missing = refs
    .filter((ref) => !manifest.icons[poe1IconKey(ref.kind, ref.name)])
    .map((ref) => `${ref.kind}:${ref.name}`)
    .sort();
  const cachePresent = Object.values(manifest.icons)
    .some((entry) => existsSync(join(options.cacheRoot, entry.file)));
  return {
    command: 'check',
    references: refs.length,
    entries: Object.keys(manifest.icons).length,
    fallback: missing,
    cachePresent,
  };
}

function assignFileNames(artPaths: readonly string[], previous: ReadonlyMap<string, Poe1IconEntry>): Map<string, string> {
  const used = new Set<string>();
  const files = new Map<string, string>();
  // Preserve filenames from an immutable manifest before assigning new paths,
  // so a new art sheet cannot steal a cache filename during parallel refresh.
  for (const artPath of artPaths) {
    const file = previous.get(artPath)?.file;
    if (!file) continue;
    if (used.has(file)) throw new Error(`Conflicting prior artwork filename: ${file}`);
    used.add(file);
    files.set(artPath, file);
  }
  for (const artPath of artPaths) {
    if (files.has(artPath)) continue;
    const stem = slug(basename(artPath, '.dds'));
    let file = `${stem}.png`;
    if (used.has(file)) file = `${stem}-${sha256(Buffer.from(artPath))}.png`;
    if (used.has(file)) throw new Error(`Conflicting artwork filename: ${file}`);
    used.add(file);
    files.set(artPath, file);
  }
  return files;
}

async function downloadIcon(artPath: string): Promise<{ body: Buffer; pixelSha256: string }> {
  const response = await fetchWithRetry(IS_POE2 ? poe2IconSourceUrl(artPath) : poe1IconUrl(artPath));
  const type = response.headers.get('content-type') ?? '';
  if (!type.startsWith('image/png')) throw new Error(`${artPath}: unexpected content-type ${type}`);
  const body = Buffer.from(await response.arrayBuffer());
  return { body, pixelSha256: pngPixelSha256(body) };
}

async function fetchWithRetry(url: string): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(20_000),
        headers: { 'User-Agent': 'exilefoundry-icons/1.0 (contact: https://github.com/lordgreg/exilefoundry)' },
      });
      if (response.ok) return response;
      lastError = response.status === 404 ? new MissingArtworkError(`${url}: HTTP 404`) : new Error(`${url}: HTTP ${response.status}`);
      if (response.status < 500 && response.status !== 429) break;
    } catch (error) {
      lastError = error;
    }
    await sleep(400 * attempt);
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

class MissingArtworkError extends Error {}

async function loadSourceMetadata(): Promise<[unknown, unknown]> {
  if (IS_POE2) {
    const items = JSON.parse(await readFile(resolve(ROOT, 'src/generated/poe2/items.json'), 'utf8')) as {
      source: { commit: string; files: Record<'bases' | 'uniques', { path: string; sha256: string }> };
    };
    if (items.source.commit !== POE2_ICON_COMMIT) throw new Error('PoE 2 item fact and artwork pins differ');
    const load = async (kind: 'bases' | 'uniques', path: string): Promise<unknown> => {
      const file = items.source.files[kind];
      if (file.path !== `data/${path}`) throw new Error(`Invalid PoE 2 pinned metadata path: ${file.path}`);
      const local = kind === 'bases' ? process.env.UPSTREAM_POE2_BASE_ITEMS : process.env.UPSTREAM_POE2_UNIQUES;
      const body = local ? await readFile(local) : Buffer.from(await (await fetchWithRetry(`${CDN_ROOT}${path}`)).arrayBuffer());
      if (sha256(body) !== file.sha256) throw new Error(`PoE 2 metadata checksum mismatch for ${path}`);
      return JSON.parse(body.toString('utf8'));
    };
    return Promise.all([load('bases', 'base_items.json'), load('uniques', 'uniques.json')]);
  }
  const baseTypes = JSON.parse(await readFile(BASE_TYPES_PATH, 'utf8')) as { meta?: { source?: unknown } };
  const source = baseTypes.meta?.source;
  if (typeof source !== 'string' || !source.endsWith('/base_items.json')) {
    throw new Error('base-types.json meta.source must point at the pinned RePoE base_items.json');
  }
  return Promise.all([fetchJson(source), fetchJson(source.replace(/base_items\.json$/, 'uniques.json'))]);
}

async function loadPoe2SkillMetadata(): Promise<unknown> {
  const gems = JSON.parse(await readFile(resolve(ROOT, 'src/generated/poe2/gems.json'), 'utf8')) as {
    source: { commit: string; path: string; sha256: string };
  };
  if (gems.source.commit !== POE2_ICON_COMMIT) throw new Error('PoE 2 gem fact and artwork pins differ');
  if (gems.source.path !== 'data/skill_gems.json') {
    throw new Error(`Invalid PoE 2 pinned gem metadata path: ${gems.source.path}`);
  }
  const local = process.env.UPSTREAM_POE2_SKILL_GEMS;
  const body = local
    ? await readFile(local)
    : Buffer.from(await (await fetchWithRetry(`${CDN_ROOT}skill_gems.json`)).arrayBuffer());
  if (sha256(body) !== gems.source.sha256) throw new Error('PoE 2 gem metadata checksum mismatch for data/skill_gems.json');
  return JSON.parse(body.toString('utf8'));
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetchWithRetry(url);
  return response.json();
}

async function mapLimit<T, R>(
  values: readonly T[],
  limit: number,
  task: (value: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, values.length) }, async () => {
    while (next < values.length) {
      const index = next;
      next += 1;
      results[index] = await task(values[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

async function writeAtomic(target: string, body: Buffer): Promise<void> {
  await mkdir(dirname(target), { recursive: true });
  const temporary = `${target}.tmp-${process.pid}`;
  await writeFile(temporary, body);
  try {
    await rename(temporary, target);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    throw error;
  }
}

function sha256(body: Buffer): string {
  return createHash('sha256').update(body).digest('hex');
}

function slug(value: string): string {
  const slugged = value
    .normalize('NFKD')
    .replaceAll(/['\u2019]/g, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');
  return slugged.length > 0 ? slugged : 'icon';
}

function sortKeys(icons: Record<string, Poe1IconEntry>): Record<string, Poe1IconEntry> {
  return Object.fromEntries(Object.entries(icons).sort(([a], [b]) => a.localeCompare(b)));
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

main().catch((error: unknown) => {
  process.stderr.write(`${message(error)}\n`);
  process.exitCode = 1;
});
