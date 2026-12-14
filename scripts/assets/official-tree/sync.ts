import { execFile } from 'node:child_process';
import { access, mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import {
  importOfficialTreeSources,
  readInstalledManifest,
  type OfficialTreeImportReport,
} from './import.ts';
import { officialAssetsManifestPath } from '../../../src/core/assets/official-tree/cache.ts';
import { officialTreeSources } from '../../../src/core/assets/official-tree/sources.ts';

const execFileAsync = promisify(execFile);

export const SYNC_USAGE = [
  'Usage: node scripts/assets/sync-official-tree.mjs [--cache-root <dir>] [--check | --ensure]',
  '',
  'Clones the pinned official tree exports and imports them into the cache.',
  '  --ensure  import only when a complete validated cache is missing',
  '  --check   validate the cloned sources without importing',
  'Default cache: .cache/official-assets',
].join('\n');

export interface SyncOptions {
  readonly cacheRoot: string;
  readonly checkOnly: boolean;
  /** Skip the network and clones when every pinned manifest is installed. */
  readonly ensureOnly?: boolean;
  readonly sourceId?: string;
}

async function git(args: readonly string[]): Promise<void> {
  await execFileAsync('git', [...args], { maxBuffer: 16 * 1024 * 1024 });
}

async function clonePinned(source: (typeof officialTreeSources)[number], target: string): Promise<void> {
  await rm(target, { recursive: true, force: true });
  await mkdir(join(target, '..'), { recursive: true });
  try {
    await git(['clone', '--quiet', '--depth', '1', '--branch', source.tag, source.repository, target]);
  } catch {
    // The tag may have moved since the pin; fetch the exact commit instead.
    await git(['clone', '--quiet', '--no-checkout', source.repository, target]);
    await git(['-C', target, 'fetch', '--quiet', '--depth', '1', 'origin', source.commit]);
    await git(['-C', target, 'checkout', '--quiet', source.commit]);
  }
  const { stdout } = await execFileAsync('git', ['-C', target, 'rev-parse', 'HEAD']);
  if (stdout.trim() !== source.commit) {
    throw new Error(`${source.id} checked out ${stdout.trim()}, expected ${source.commit}`);
  }
}

/**
 * Fetch the pinned exports from GitHub and validate them into the local cache.
 * The import itself re-checks origin, tag, commit and a clean worktree.
 */
export async function syncOfficialTreeSources(options: SyncOptions): Promise<OfficialTreeImportReport> {
  const selected = officialTreeSources.filter(source => !options.sourceId || source.id === options.sourceId);
  if (!selected.length) throw new Error('Unknown official source');
  if (options.ensureOnly) {
    const installed = await installedReport(options.cacheRoot, selected);
    if (installed) return installed;
  }
  const sourcePaths: Record<string, string> = {};
  const clones = resolve(options.cacheRoot, '..', 'official-sources');
  for (const source of selected) {
    const target = join(clones, source.id);
    try {
      await access(target);
    } catch {
      await clonePinned(source, target);
    }
    const { stdout } = await execFileAsync('git', ['-C', target, 'rev-parse', 'HEAD']);
    if (stdout.trim() !== source.commit) await clonePinned(source, target);
    sourcePaths[source.id] = target;
  }
  return importOfficialTreeSources({
    sources: selected,
    sourcePaths,
    cacheRoot: options.cacheRoot,
    checkOnly: options.checkOnly,
  });
}

/** A report for an already complete and validated import, or null. */
async function installedReport(
  cacheRoot: string,
  selected: typeof officialTreeSources,
): Promise<OfficialTreeImportReport | null> {
  const sources = [];
  for (const source of selected) {
    try {
      const manifest = await readInstalledManifest(cacheRoot, source);
      sources.push({
        id: source.id,
        game: source.game,
        kind: source.kind,
        patch: source.patch,
        commit: source.commit,
        status: 'installed' as const,
        manifestPath: officialAssetsManifestPath(cacheRoot, source.id),
        files: manifest.files.length,
        bytes: manifest.files.reduce((sum, file) => sum + file.bytes, 0),
      });
    } catch {
      return null;
    }
  }
  return { schemaVersion: 1, checkOnly: false, cacheRoot, sources };
}
