import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { OfficialTreeManifest } from '../../../src/core/assets/official-tree/manifest.ts';
import { splitSafeRelativePath } from '../../../src/core/assets/official-tree/manifest.ts';
import { officialAssetsSourceDir } from '../../../src/core/assets/official-tree/cache.ts';
import type { OfficialTreeSource } from '../../../src/core/assets/official-tree/sources.ts';

export interface OfficialAssetFileStat {
  isFile(): boolean;
  isDirectory(): boolean;
  isSymbolicLink(): boolean;
  size: number;
}

export interface OfficialAssetFileSystem {
  lstat(path: string): Promise<OfficialAssetFileStat>;
  readFile(path: string): Promise<Buffer>;
}

export const nodeOfficialAssetFileSystem: OfficialAssetFileSystem = { lstat, readFile };

export interface OfficialAssetServeInput {
  readonly cacheRoot: string;
  readonly source: OfficialTreeSource;
  readonly manifest: OfficialTreeManifest;
  readonly relativePath: string;
}

export type OfficialAssetServeResult =
  | {
    readonly status: 200;
    readonly body: Buffer;
    readonly contentType: string;
    readonly sourceId: string;
    readonly relativePath: string;
  }
  | {
    readonly status: 400 | 403 | 404 | 409;
    readonly reason: string;
  };

const CONTENT_TYPES: Readonly<Record<string, string>> = Object.freeze({
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
});

function contentTypeFor(relativePath: string): string {
  const match = /\.[^.]+$/.exec(relativePath);
  return (match && CONTENT_TYPES[match[0].toLowerCase()]) || 'application/octet-stream';
}

function manifestMatchesSource(manifest: OfficialTreeManifest, source: OfficialTreeSource): boolean {
  return manifest.source.id === source.id
    && manifest.source.game === source.game
    && manifest.source.kind === source.kind
    && manifest.source.patch === source.patch
    && manifest.source.repository === source.repository
    && manifest.source.tag === source.tag
    && manifest.source.commit === source.commit;
}

/**
 * Serve one validated cache file. The file must be listed in the manifest by
 * exact relative path, be a regular file with no symlink in its path, match the
 * manifest byte count, and hash to the manifest SHA-256. No network access.
 */
export async function serveOfficialAssetRequest(
  input: OfficialAssetServeInput,
  fileSystem: OfficialAssetFileSystem = nodeOfficialAssetFileSystem,
): Promise<OfficialAssetServeResult> {
  if (!manifestMatchesSource(input.manifest, input.source)) {
    return { status: 404, reason: 'manifest does not match the pinned source' };
  }
  const segments = splitSafeRelativePath(input.relativePath);
  if (!segments) return { status: 400, reason: 'unsafe relative path' };
  const entry = input.manifest.files.find((file) => file.path === input.relativePath);
  if (!entry) return { status: 404, reason: 'file is not in the import manifest' };

  const sourceDir = officialAssetsSourceDir(input.cacheRoot, input.source.id);
  let sourceDirStats: OfficialAssetFileStat;
  try {
    sourceDirStats = await fileSystem.lstat(sourceDir);
  } catch {
    return { status: 404, reason: 'imported source is not available' };
  }
  if (sourceDirStats.isSymbolicLink()) return { status: 403, reason: 'source directory is a symlink' };
  if (!sourceDirStats.isDirectory()) return { status: 404, reason: 'imported source is not a directory' };

  let current = sourceDir;
  for (const segment of segments) {
    current = join(current, segment);
    let stats: OfficialAssetFileStat;
    try {
      stats = await fileSystem.lstat(current);
    } catch {
      return { status: 404, reason: 'file is missing from the cache' };
    }
    if (stats.isSymbolicLink()) return { status: 403, reason: 'symlinks are not served' };
  }
  let stats: OfficialAssetFileStat;
  try {
    stats = await fileSystem.lstat(current);
  } catch {
    return { status: 404, reason: 'file is missing from the cache' };
  }
  if (!stats.isFile()) return { status: 404, reason: 'cache entry is not a regular file' };
  if (stats.size !== entry.bytes) return { status: 409, reason: 'cache file size does not match the manifest' };
  let body: Buffer;
  try {
    body = await fileSystem.readFile(current);
  } catch {
    return { status: 404, reason: 'cache file could not be read' };
  }
  if (body.byteLength !== entry.bytes) {
    return { status: 409, reason: 'cache file size does not match the manifest' };
  }
  const sha256 = createHash('sha256').update(body).digest('hex');
  if (sha256 !== entry.sha256) {
    return { status: 409, reason: 'cache file hash does not match the manifest' };
  }
  return {
    status: 200,
    body,
    contentType: contentTypeFor(input.relativePath),
    sourceId: input.source.id,
    relativePath: input.relativePath,
  };
}
