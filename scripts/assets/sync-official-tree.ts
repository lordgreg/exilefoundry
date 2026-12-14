import { mkdir } from 'node:fs/promises';
import { officialAssetsCacheRoot } from '../../src/core/assets/official-tree/cache.ts';
import { SYNC_USAGE, syncOfficialTreeSources } from './official-tree/sync.ts';

function parseArguments(argv: readonly string[]): {
  cacheRoot: string | null;
  checkOnly: boolean;
  ensureOnly: boolean;
  help: boolean;
  sourceId: string | undefined;
} {
  let cacheRoot: string | null = null;
  let checkOnly = false;
  let ensureOnly = false;
  let help = false;
  let sourceId: string | undefined;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]!;
    if (argument === '--help' || argument === '-h') {
      help = true;
    } else if (argument === '--check') {
      checkOnly = true;
    } else if (argument === '--ensure') {
      ensureOnly = true;
    } else if (argument === '--source') {
      sourceId = argv[++index];
      if (!sourceId) throw new Error('--source requires a source id');
    } else if (argument === '--cache-root') {
      cacheRoot = argv[index + 1] ?? null;
      if (!cacheRoot) throw new Error('--cache-root requires a value');
      index += 1;
    } else if (argument.startsWith('--cache-root=')) {
      cacheRoot = argument.slice('--cache-root='.length);
    } else {
      throw new Error(`Unknown argument ${argument}`);
    }
  }
  if (checkOnly && ensureOnly) throw new Error('--check and --ensure are mutually exclusive');
  return { cacheRoot, checkOnly, ensureOnly, help, sourceId };
}

async function main(): Promise<void> {
  const args = parseArguments(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(`${SYNC_USAGE}\n`);
    return;
  }
  const cacheRoot = args.cacheRoot ?? officialAssetsCacheRoot();
  await mkdir(cacheRoot, { recursive: true });
  const report = await syncOfficialTreeSources({
    cacheRoot,
    checkOnly: args.checkOnly,
    ensureOnly: args.ensureOnly,
    ...(args.sourceId ? { sourceId: args.sourceId } : {}),
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`official tree sync failed: ${message}\n`);
  process.exitCode = 1;
});
